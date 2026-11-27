# Publicar a API na internet com ngrok (Windows, sem cartão)

Resultado: a API roda no seu PC e fica acessível de qualquer rede por um endereço HTTPS fixo e gratuito.

```
App / celular ──HTTPS──▶ ngrok (nuvem) ──túnel──▶ seu PC: API (porta 3000) ──▶ MySQL (local)
ESP32 ──HTTP──▶ ngrok (endpoint http://) ──┘   (ou, na mesma rede, IP do PC:3000)
```

> Os planos e limites do ngrok mudam. Confira as condições atuais no site dele.
> O computador precisa ficar **ligado e conectado** para a API ficar no ar.

## 1. Conta e instalação do ngrok
1. Crie a conta gratuita em **https://ngrok.com** (não pede cartão).
2. Instale o programa. No PowerShell:
   ```powershell
   winget install ngrok.ngrok
   ```
   (ou baixe o instalador no site).
3. No painel do ngrok, copie o seu **authtoken** e rode:
   ```powershell
   ngrok config add-authtoken SEU_TOKEN
   ```

## 2. Domínio fixo gratuito
No painel do ngrok, abra **Domains** (ou *Universal Gateway → Domains*) e crie o domínio gratuito.
Ele tem a forma `algo-aleatorio.ngrok-free.app` (ou `.ngrok-free.dev`). **Anote-o**: é o endereço do seu app.

## 3. Proteger e compilar a API
1. Gere uma chave de acesso longa e aleatória:
   ```powershell
   node -e "console.log(require('crypto').randomBytes(32).toString('hex'))"
   ```
2. Em `api\.env`, preencha:
   ```
   API_KEY=COLE_A_CHAVE_AQUI
   ```
   Sem a chave a API fica **aberta para quem descobrir o endereço**. Não pule este passo.
3. Instale as dependências da API (uma vez, e de novo quando o `package.json` mudar):
   ```powershell
   cd api
   pnpm install
   ```
   Não precisa compilar: o `.bat` roda `pnpm build` toda vez que inicia, então sempre sobe a versão atual do código.
4. Garanta que o MySQL está rodando e que todas as migrações de `api\sql` foram aplicadas (de `init` até a mais recente, na ordem do README).

## 4. Subir tudo
1. Troque o domínio pelo seu em `deploy\ngrok\endpoints.yml` (nas duas linhas `url:`) e em `deploy\ngrok\iniciar-composteira.bat`.
2. Dê dois cliques no arquivo. Ele fecha o que ficou de uma execução anterior, compila o código e, numa janela só, abre o túnel com **dois endpoints** no mesmo domínio (`https://` para o app e `http://` para o ESP32) e inicia a API. A janela mostra cada requisição com o código da resposta (`201 Created  POST /api/leituras`, `401 Unauthorized`...) e os avisos e erros do túnel. A tela do próprio ngrok fica desligada em `endpoints.yml`, porque ela exibe anúncios; o tráfego detalhado continua em `http://127.0.0.1:4040`. Fechar a janela desliga a API e o túnel. Depois de atualizar o código, basta fechar a janela e rodar o arquivo de novo.
3. Teste de **outra rede** (o celular no 4G, por exemplo):
   ```bash
   curl https://SEU-DOMINIO.ngrok-free.app/health
   # {"ok":true}
   curl https://SEU-DOMINIO.ngrok-free.app/api/composteiras
   # 401  (sem a chave)
   curl -H "x-api-key: SUA_CHAVE" https://SEU-DOMINIO.ngrok-free.app/api/composteiras
   # lista de composteiras
   ```
   No navegador, o plano gratuito mostra uma página de aviso do ngrok antes do conteúdo. Isso é esperado e não afeta o app.

## 5. Configurar o app
Na aba **Ajustes**:
- **Endereço da API:** `SEU-DOMINIO.ngrok-free.app` (o app usa HTTPS sozinho).
- **Chave de acesso:** a mesma `API_KEY`.

Salve. Funciona no Wi-Fi da granja e no 4G.

> O APK precisa ser o `preview` (ou `production`), que é independente do computador. O *development build* depende do Metro (`pnpm start`) do PC.

## 6. ESP32
O firmware (projeto PlatformIO `TCC_COMPOSTEIRA`) lê o endereço e a chave de `include/secrets.h`
(modelo em `secrets.example.h`). Escolha conforme onde a API roda:

- **ESP32 na mesma rede do PC:** `#define API_HOST "IP_DO_PC"` (usa `http://IP:3000`). Libere a porta
  **3000** no Firewall do Windows para a rede privada. Continua funcionando se a internet cair.
- **ESP32 em outra internet (granja):** `#define API_BASE_URL "http://SEU-DOMINIO.ngrok-free.app"`.
  Usa o endpoint `http://` do túnel porque o handshake TLS da placa com o ngrok falha
  (`SSL - The connection indicated an EOF`, -29312). **Atenção:** no HTTP a `x-api-key` viaja sem
  criptografia; quem estiver no caminho pode lê-la. O app segue em HTTPS. Se conseguir fazer o
  HTTPS funcionar na placa, use `https://` e, em campo, `TLS_VALIDAR_CERTIFICADO = true` em
  `config.h` com `API_CA_CERT` em `secrets.h`.
- Nos dois casos, `#define API_KEY "SUA_CHAVE"` (a mesma `API_KEY` da API).

Se a internet cair, o ESP32 **guarda as leituras na flash e reenvia depois**, com o horário real de
cada uma (veja "Reenvio de leituras guardadas" no README). Para isso o ESP32 sincroniza o relógio por NTP.

**Ordem de atualização:** atualize e reinicie a API (e rode a migração `07`) **antes** de gravar o
firmware novo, pois ele usa o endpoint `/api/leituras/lote`.

## 7. Deixar subir sozinho com o Windows
Para a API voltar depois de uma queda de energia, o computador precisa reiniciar e entrar na sua conta.

1. Crie a tarefa que roda o script ao entrar no Windows (PowerShell, ajuste o caminho se preciso):
   ```powershell
   schtasks /Create /SC ONLOGON /TN "Composteira API" /TR "\"C:\Composter\deploy\ngrok\iniciar-composteira.bat\"" /RL LIMITED
   ```
2. Evite que o PC entre em suspensão na tomada:
   ```powershell
   powercfg /change standby-timeout-ac 0
   ```
3. Em *Configurações → Windows Update*, defina o **horário ativo** para o Windows não reiniciar sozinho no meio do dia.
4. Se possível, entre na BIOS e ative "restaurar ao voltar a energia" (*AC Power Recovery*).

## 8. Backup do banco
O banco guarda todo o histórico. Faça backup com frequência, por exemplo:
```powershell
mysqldump -u root -p --single-transaction --routines --triggers --databases db_composteira > backup-composteira.sql
```
Guarde o arquivo **fora** do computador (nuvem ou pendrive).

## Problemas comuns
| Sintoma | Causa provável |
|---|---|
| App mostra "Sem conexão com a API" | PC desligado, túnel fechado, ou endereço digitado errado nos Ajustes. |
| App mostra "Chave de acesso inválida" | A chave nos Ajustes é diferente da `API_KEY` do `.env`. Reinicie a API depois de mudar o `.env`. |
| ESP32 mostra `HTTP -1` / `-29312` ou `Servidor redirecionou` | A URL é `https://` (o TLS da placa falha) ou o túnel subiu só com `ngrok http`, sem o endpoint `http://`. Use o `.bat` (ele usa `endpoints.yml`). Teste: `curl -I http://SEU-DOMINIO/api/composteiras` deve dar 401, não 307. |
| `ERR_NGROK_...` no túnel | Authtoken não configurado, ou domínio diferente do criado no painel. |
| API não sobe, "API_KEY muito curta" | A chave precisa ter pelo menos 16 caracteres. |
| Botão "?" ou ciclos com erro 500 | Falta aplicar alguma migração SQL (`05` ou `06`). |
| Funciona no Wi-Fi e não no 4G | O app ainda aponta para o IP local. Troque o endereço nos Ajustes pelo domínio do ngrok. |

## Limites a conhecer
- **Computador ligado = sistema no ar.** Sem ele, o app não acessa os dados (as leituras do ESP32 também não são salvas, a menos que o firmware guarde e reenvie).
- O plano gratuito do ngrok tem limite de transferência mensal. O volume deste projeto é pequeno, mas confira o limite atual.
- A chave de acesso protege contra acesso casual e não substitui login por usuário. Se um celular for perdido, troque a `API_KEY` e atualize os aparelhos.
