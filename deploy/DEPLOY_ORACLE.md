# Publicar a API na internet, de graça (Oracle Cloud Always Free)

Resultado: a API e o MySQL rodando em uma VM gratuita, com HTTPS e um endereço fixo, sem depender do seu PC.

```
ESP32 / App ──HTTPS──▶ Caddy (443) ──▶ API Node (127.0.0.1:3000) ──▶ MySQL 8 (127.0.0.1)
```

> Os planos e limites dos serviços mudam. Confira as condições atuais da Oracle antes de criar a conta.
> Nada neste roteiro foi executado por quem o escreveu: siga os passos e confira cada resultado.

## O que você vai precisar
- Um cartão para a verificação da conta Oracle (não é cobrado dentro do Always Free).
- Um e-mail e um celular para a verificação.
- Cerca de 1 a 2 horas na primeira vez.

## 1. Criar a conta e a VM
1. Crie a conta em **cloud.oracle.com**. Escolha como *home region* a mais próxima de você (Brasil: *Vinhedo* ou *São Paulo*). **Ela não pode ser trocada depois.**
2. Em *Compute → Instances → Create instance*:
   - **Image:** Ubuntu 22.04 ou 24.04 (versão **aarch64**/ARM).
   - **Shape:** `VM.Standard.A1.Flex` com **1 OCPU e 6 GB** de memória (marcada como *Always Free eligible*).
   - **SSH keys:** gere o par de chaves e **guarde o arquivo da chave privada**. Sem ele você não entra na VM.
   - Se aparecer *Out of capacity*, tente outro horário ou outra *availability domain*.
3. Anote o **IP público** da instância.
4. Em *Billing → Budgets*, crie um orçamento com alerta de **US$ 1**, por segurança.

## 2. Liberar as portas 80 e 443
Em *Networking → Virtual Cloud Networks → sua VCN → Security Lists → Default → Add Ingress Rules*:

| Source CIDR | Protocolo | Porta de destino |
|---|---|---|
| `0.0.0.0/0` | TCP | `80` |
| `0.0.0.0/0` | TCP | `443` |

**Não abra a 3000 nem a 3306.** A API e o MySQL ficam só dentro da VM.

## 3. Entrar na VM
```bash
ssh -i caminho/da/chave.key ubuntu@IP_PUBLICO
```
(No Windows, use o PowerShell ou o Git Bash. Se reclamar de permissão da chave, restrinja o arquivo ao seu usuário.)

## 4. Firewall do próprio Ubuntu
As imagens da Oracle trazem regras de `iptables` que bloqueiam 80/443 mesmo com a rede liberada:
```bash
sudo iptables -I INPUT 6 -m state --state NEW -p tcp --dport 80 -j ACCEPT
sudo iptables -I INPUT 6 -m state --state NEW -p tcp --dport 443 -j ACCEPT
sudo netfilter-persistent save
```

## 5. Fuso horário (antes de restaurar o banco)
```bash
sudo timedatectl set-timezone America/Sao_Paulo
```
Os campos `DATETIME` (início da maturação, conclusão, último alerta) usam o relógio do servidor. Manter o mesmo fuso do seu PC evita deslocar essas datas.

## 6. Instalar Node, MySQL e ferramentas
```bash
sudo apt update
curl -fsSL https://deb.nodesource.com/setup_20.x | sudo -E bash -
sudo apt install -y nodejs mysql-server git
sudo npm install -g pnpm@9
```
Confirme que o MySQL escuta só localmente:
```bash
ss -ltnp | grep 3306        # deve mostrar 127.0.0.1:3306
```

## 7. Banco de dados

Crie o usuário da aplicação (troque a senha):
```bash
sudo mysql -e "CREATE USER 'composteira'@'localhost' IDENTIFIED BY 'TROQUE_ESTA_SENHA'; \
               GRANT ALL PRIVILEGES ON db_composteira.* TO 'composteira'@'localhost'; \
               FLUSH PRIVILEGES;"
```

Escolha **uma** das formas de carregar os dados:

**A) Levar o histórico do seu PC** (recomendado se já tem ciclos e leituras)
```bash
# No PC (ajuste o caminho do mysqldump se necessário):
mysqldump -u root -p --single-transaction --routines --triggers --databases db_composteira > composteira.sql
scp -i caminho/da/chave.key composteira.sql ubuntu@IP_PUBLICO:~

# Na VM:
sudo mysql < ~/composteira.sql
```
O dump já inclui a estrutura com todas as migrações que o seu banco tem.

**B) Começar do zero**, depois de clonar o código (passo 8):
```bash
cd /opt/iot-composter/api/sql
for f in init.sql 02_ciclos.sql 03_quantidade_animais.sql 04_multi_composteiras.sql \
         05_maturacao_concluido.sql 06_encerramento_antecipado.sql; do
  echo "== $f"; sudo mysql < "$f" || break
done
```

## 8. Colocar o código na VM
```bash
sudo mkdir -p /opt/iot-composter && sudo chown ubuntu:ubuntu /opt/iot-composter
git clone URL_DO_SEU_REPOSITORIO /opt/iot-composter
```
Sem repositório remoto? Copie do PC (sem `node_modules`) com `scp -r` ou um `.zip` e extraia em `/opt/iot-composter`.

Instale só o que a API precisa e compile:
```bash
cd /opt/iot-composter
pnpm install --frozen-lockfile --filter iot-composter-api...
cd api && pnpm build
```

Crie o `.env` (`nano .env`):
```
PORT=3000
DB_HOST=127.0.0.1
DB_PORT=3306
DB_USER=composteira
DB_PASSWORD=TROQUE_ESTA_SENHA
DB_NAME=db_composteira
API_KEY=COLE_AQUI_A_CHAVE_GERADA
```
Gere a chave (guarde-a: o app e o ESP32 vão precisar dela):
```bash
node -e "console.log(require('crypto').randomBytes(32).toString('hex'))"
```
Proteja o arquivo e teste:
```bash
chmod 600 .env
node dist/index.js &        # deve imprimir "API da composteira rodando na porta 3000"
curl http://127.0.0.1:3000/health     # {"ok":true}
kill %1
```

## 9. Deixar a API sempre rodando (systemd)
```bash
sudo cp /opt/iot-composter/deploy/composteira-api.service /etc/systemd/system/
sudo systemctl daemon-reload
sudo systemctl enable --now composteira-api
sudo systemctl status composteira-api          # deve estar "active (running)"
journalctl -u composteira-api -f               # logs ao vivo (Ctrl+C sai)
```
Ela volta sozinha se travar ou se a VM reiniciar.

## 10. Endereço gratuito (DuckDNS)
1. Entre em **duckdns.org** (login com Google/GitHub), crie um subdomínio, por exemplo `minhagranja`.
2. No campo de IP, coloque o **IP público da VM**. Seu endereço será `minhagranja.duckdns.org`.

## 11. HTTPS com Caddy
```bash
sudo apt install -y debian-keyring debian-archive-keyring apt-transport-https curl
curl -1sLf 'https://dl.cloudsmith.io/public/caddy/stable/gpg.key' | sudo gpg --dearmor -o /usr/share/keyrings/caddy-stable-archive-keyring.gpg
curl -1sLf 'https://dl.cloudsmith.io/public/caddy/stable/debian.deb.txt' | sudo tee /etc/apt/sources.list.d/caddy-stable.list
sudo apt update && sudo apt install -y caddy
```
(Confira a instalação atual na documentação do Caddy se algum comando mudar.)

Edite `deploy/Caddyfile` trocando o subdomínio e aplique:
```bash
sudo cp /opt/iot-composter/deploy/Caddyfile /etc/caddy/Caddyfile
sudo systemctl reload caddy
```
Teste de fora da VM:
```bash
curl https://minhagranja.duckdns.org/health                                    # {"ok":true}
curl https://minhagranja.duckdns.org/api/composteiras                          # 401 (sem chave)
curl -H "x-api-key: SUA_CHAVE" https://minhagranja.duckdns.org/api/composteiras  # lista
```

## 12. Configurar o app
1. Aba **Ajustes**: endereço `minhagranja.duckdns.org` (o app usa HTTPS sozinho) e a **chave de acesso**. Salve.
2. Para usar de qualquer rede, gere o **APK independente** (`preview`):
   ```bash
   cd app
   pnpm dlx eas-cli env:create --environment preview --name GOOGLE_SERVICES_JSON --type file --value ./google-services.json --visibility sensitive
   pnpm dlx eas-cli build --profile preview --platform android
   ```
   O development build só funciona com o Metro (`pnpm start`) do seu PC ligado.

## 13. Configurar o ESP32
- URL: `https://minhagranja.duckdns.org/api/leituras`
- Cabeçalho em toda requisição: `x-api-key: SUA_CHAVE`
- HTTPS no ESP32 exige o certificado raiz da Let's Encrypt (ISRG Root X1) no `WiFiClientSecure`. Evite `setInsecure()` em produção.
- Se a granja pode ficar sem internet, mantenha o ESP32 enviando para um servidor local e espelhe para a nuvem, ou faça o firmware guardar as leituras e reenviar.

## 14. Backup diário
```bash
sudo cp /opt/iot-composter/deploy/backup-mysql.sh /usr/local/bin/backup-composteira.sh
sudo chmod +x /usr/local/bin/backup-composteira.sh
sudo crontab -e      # adicione a linha:  0 3 * * * /usr/local/bin/backup-composteira.sh >> /var/log/backup-composteira.log 2>&1
sudo /usr/local/bin/backup-composteira.sh        # teste uma vez
```
Os backups ficam na própria VM em `/var/backups/composteira`. **Copie-os para fora de vez em quando**, por exemplo com `scp` para o seu PC. Se a VM for perdida, backups só dentro dela se perdem juntos.

## 15. Atualizar a API depois
```bash
cd /opt/iot-composter
git pull
pnpm install --frozen-lockfile --filter iot-composter-api...
cd api && pnpm build
# rode no MySQL as migrações novas (api/sql/0N_*.sql) que ainda não aplicou
sudo systemctl restart composteira-api
```
**Aplique as migrações antes de reiniciar**, pois a API passa a ler colunas novas.

## Cuidados
- **Nunca abra a porta 3306 nem a 3000** na rede da Oracle.
- **Guarde a chave SSH e a `API_KEY`** em um lugar seguro. Se perder a chave SSH, perde o acesso à VM.
- A Oracle pode **recolher instâncias gratuitas ociosas**. A API recebendo leituras gera atividade, mas confira a política atual.
- Mantenha o sistema atualizado de vez em quando: `sudo apt update && sudo apt upgrade`.
- A chave de acesso fica gravada no celular. Ela protege contra acesso casual, mas **não substitui login por usuário**: se um celular for perdido, troque a `API_KEY` no servidor e atualize os aparelhos.
