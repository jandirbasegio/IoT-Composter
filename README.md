# IoT Composter

Monitoramento de uma composteira IoT (compostagem de carcaças de suínos com serragem/maravalha).

- **`api/`**: API REST (Node.js, Express, TypeScript, MySQL). Recebe a telemetria do ESP32, controla o ciclo da composteira e envia alertas push.
- **`app/`**: aplicativo mobile (React Native, Expo, TypeScript). Mostra o painel, o histórico e controla o ciclo.

```
ESP32 ──HTTP POST──▶ API (Node + MySQL) ──push (Expo/FCM)──▶ App no celular
                          ▲                                       │
                          └────────── GET/POST (axios) ───────────┘
```

## 1. O que instalar

| Ferramenta | Versão | Para quê |
|---|---|---|
| [Node.js](https://nodejs.org) | 20 ou superior | Rodar API e app |
| [pnpm](https://pnpm.io/installation) | 9 ou superior | Gerenciador de pacotes (`npm i -g pnpm`) |
| [MySQL](https://dev.mysql.com/downloads/) | 8 | Banco de dados |
| [Git](https://git-scm.com) | qualquer | Clonar o projeto |
| Celular Android | | Para testar o app e as notificações |
| [Expo Go](https://expo.dev/go) **ou** development build | | Ver o app no celular (veja a seção 5) |

Para gerar o development build (necessário para receber push no Android): conta gratuita em [expo.dev](https://expo.dev) e `eas-cli` (usado via `pnpm dlx eas-cli`, sem instalar).

## 2. Instalar as dependências

Na raiz do projeto:

```bash
pnpm install
```

O projeto é um workspace do pnpm (`api` e `app`), então esse comando instala os dois.

## 3. Banco de dados

1. Suba o MySQL.
2. Execute os scripts, nesta ordem:

```bash
mysql -u root -p < api/sql/init.sql
mysql -u root -p < api/sql/02_ciclos.sql
mysql -u root -p < api/sql/03_quantidade_animais.sql
mysql -u root -p < api/sql/04_multi_composteiras.sql
mysql -u root -p < api/sql/05_maturacao_concluido.sql
mysql -u root -p < api/sql/06_encerramento_antecipado.sql
mysql -u root -p < api/sql/07_leituras_idempotentes.sql
mysql -u root -p < api/sql/08_wifi_rssi.sql
mysql -u root -p < api/sql/09_compostagem_em_andamento.sql
mysql -u root -p < api/sql/10_sensor_sem_leitura.sql
```

Isso cria o banco `db_composteira` e as tabelas `leituras_sensores`, `dispositivos_alertas`, `ciclos_compostagem`, `eventos_animais` e `composteiras`. Os scripts `03` e `04` são migrações de uma execução só: se o banco já tinha os anteriores, rode apenas os que faltam. O `04` exige **MySQL 8** e cria a "Composteira 1" (id 1), que recebe os ciclos e leituras já existentes. O `05` adiciona o estado `CONCLUIDO` e os campos da maturação; se você usa o MySQL Workbench, rode as instruções uma a uma. O `06` adiciona `encerrado_antes_do_prazo`, que registra para auditoria se o ciclo foi concluído com `force`. O `07` remove leituras duplicadas (mesma composteira e mesmo segundo) e cria a chave única que torna o reenvio do ESP32 seguro. O `08` adiciona `wifi_rssi` (sinal Wi-Fi em dBm, opcional) a `leituras_sensores`. O `09` adiciona `dias_em_andamento_ao_fechar`, que registra quantos dias a compostagem já tinha quando a célula foi fechada no app (compostagem em andamento). O `10` permite gravar um sensor sem leitura (`NULL`) em `leituras_sensores`.

## 4. Rodar a API

```bash
cd api
cp .env.example .env     # no Windows: copy .env.example .env
```

Edite o `.env` com os dados do seu MySQL (`DB_USER`, `DB_PASSWORD`...). Depois:

```bash
pnpm dev
```

A API sobe em `http://localhost:3000`. Teste rápido: `http://localhost:3000/api/leituras` deve responder `[]`.

> No Windows, libere a porta **3000** no firewall para que o celular e o ESP32 consigam acessar o PC.

### Rotas

| Método | Rota | Descrição |
|---|---|---|
| POST | `/api/leituras` | Recebe a telemetria do ESP32 (valida faixas e descarta leituras de falha do sensor). Aceita `lido_em` (horário real da leitura). Leitura repetida responde **200** `{"duplicada": true}` |
| POST | `/api/leituras/lote` | Várias leituras de uma vez (o ESP32 esvaziando a fila após uma queda de internet): `{"composteira_id": 1, "leituras": [{...,"lido_em": 1760000000}]}`. Até 200 por envio; responde `{recebidas, salvas, duplicadas, rejeitadas:[{indice, erros}]}` |
| GET | `/api/leituras?limite=N&composteira_id=ID&de=...&ate=...` | Leituras da mais recente para a mais antiga (padrão 20, máximo 200), opcionalmente de uma composteira. `de` (inclusive) e `ate` (exclusivo) filtram o período: segundos desde 1970 ou ISO 8601 com fuso. Para a próxima página, envie `antes` (data_hora da última leitura recebida) e `antes_id` (id dela) |
| POST | `/api/tokens` | Cadastra o token de push do celular |
| GET | `/api/composteiras` | Lista as composteiras |
| POST | `/api/composteiras` | Cadastra uma composteira: `{"nome": "Composteira 2"}` |
| GET | `/api/composteiras/:id` | Dados de uma composteira |
| GET | `/api/composteiras/:id/ciclos/atual` | Ciclo em andamento da composteira, com animais, peso e selo sanitário (404 se não houver) |
| GET | `/api/composteiras/:id/ciclos` | Histórico de ciclos da composteira |
| POST | `/api/composteiras/:id/ciclos` | Inicia um ciclo (ENCHIMENTO) |
| POST | `/api/composteiras/:id/ciclos/animais` | Adiciona animais: `{"peso_estimado_kg": 150, "quantidade": 20}` (`quantidade` opcional, padrão 1) |
| POST | `/api/composteiras/:id/ciclos/fechar` | Fecha a célula (ENCHIMENTO → ATIVA). Para uma compostagem que já estava em andamento, envie `{"dias_em_andamento": 14}` (inteiro de 1 a 365): o fechamento é registrado esses dias atrás |
| POST | `/api/composteiras/:id/ciclos/maturacao` | Encerra a fase ativa (ATIVA → MATURACAO). Antes do prazo responde **403**; `{"force": true}` assume o risco. Aceita `{"dias_estimados_maturacao": 45}` (inteiro de 1 a 365, opcional; sem ele, 30 dias) |
| POST | `/api/composteiras/:id/ciclos/esvaziar` | Esvazia a célula (MATURACAO → CONCLUIDO) e libera a composteira. Antes de 30 dias de maturação responde **403**; `{"force": true}` conclui com aviso |
| GET | `/api/ciclos/:id/animais` | Lançamentos de animais de um ciclo |

As rotas antigas `/api/ciclos`, `/api/ciclos/atual`, `/api/ciclos/animais`, `/api/ciclos/fechar`, `/api/ciclos/maturacao` e `/api/ciclos/esvaziar` continuam funcionando e apontam para a **composteira 1** (é o que o app usa hoje).

Corpo esperado do ESP32 em `POST /api/leituras`:

```json
{"composteira_id": 1, "temperatura_ambiente": 26.5, "umidade_ambiente": 60.1, "temperatura_composteira": 35.2, "gas_amonia_raw": 1240}
```

`composteira_id` é opcional: sem ele a leitura vai para a composteira 1 (firmwares antigos).

**Sensor com problema ou desconectado:** o ESP32 envia o campo daquele sensor vazio: `null`, `""` ou sem o campo. A API grava `NULL` só nesse sensor e salva os outros normalmente. Exemplo com o DS18B20 desconectado:

```json
{"composteira_id": 1, "temperatura_ambiente": 26.5, "umidade_ambiente": 60.1, "temperatura_composteira": null, "gas_amonia_raw": 1240}
```

- Use `null` (o ArduinoJson já grava assim um `NaN` do DHT22). `"temperatura_composteira": ,` sem valor não é JSON válido e a API responde 400.
- `0` continua sendo um valor medido, não "vazio".
- Os códigos de falha do DS18B20 (85.00 e -127.00) também viram sensor sem leitura.
- Um sensor sem leitura não gera alerta e não conta para o selo sanitário: o tempo sem a temperatura da leira conta como buraco na janela de 72 h. Na maturação, o alerta de reativação precisa da temperatura do ar.
- Se todos os sensores vierem vazios, a leitura é recusada com 400 (não haveria nada a salvar).
- No app, o sensor aparece como "Sem leitura" (valor "—") no painel e no histórico.

`wifi_rssi` também é opcional: o ESP32 envia `WiFi.RSSI()` (inteiro em dBm, ex.: `-67`). Valores ausentes ou implausíveis (fora de -120 a -1, como o `0` sem conexão) são ignorados e a leitura é salva normalmente. `GET /api/leituras` devolve, além de `wifi_rssi`, os campos derivados `wifi_qualidade` (`EXCELENTE` ≥ -50, `BOA` ≥ -60, `REGULAR` ≥ -70, `FRACA` ≥ -80, `MUITO_FRACA`) e `wifi_percentual` (0 a 100); todos `null` quando o ESP32 não informou o sinal.

### Reenvio de leituras guardadas (store-and-forward)

Quando a internet cai, o ESP32 guarda as leituras na flash e as reenvia depois. Para o histórico, os gráficos e o selo sanitário continuarem corretos, cada leitura leva o horário em que foi feita:

- **`lido_em`:** segundos desde 1970 (UTC) ou texto ISO 8601 com fuso. Opcional; sem ele vale o horário de chegada (firmwares antigos continuam funcionando).
- **Validação:** não pode estar no futuro (tolerância de 5 minutos de relógio) nem ter mais de **7 dias**. Um relógio zerado (1970) é recusado.
- **Idempotente:** a mesma composteira só pode ter uma leitura por segundo. Reenviar algo que já foi salvo não duplica nem dá erro: responde `duplicada`.
- **Push só para leitura recente:** leituras com mais de **15 minutos** não geram alerta (descrevem o passado). O selo sanitário usa o horário real de cada leitura.
- **Lote:** o app do ESP32 envia a fila em lotes e só a apaga depois do `200`. Itens inválidos voltam em `rejeitadas` e não travam o lote.

As constantes (15 min, 7 dias, 5 min, 200 por lote) ficam em `api/src/config/regras.ts`.

Faixas aceitas (fora delas, a API responde 400): temperatura da composteira -10 a 125 °C, umidade 0 a 100, temperatura ambiente -10 a 60, gás 0 a 4095 (inteiro). O DS18B20 devolve 85.00 °C quando reinicia por queda de energia e -127.00 °C quando está desconectado; esses dois valores viram "sem leitura" só na temperatura da composteira, e o resto da leitura é salvo.

### Acesso pela internet e chave de acesso

- Defina `API_KEY` no `api/.env` (mínimo de 16 caracteres). Com ela, **todas** as rotas `/api/...` exigem o cabeçalho `x-api-key: <chave>`; sem ou com chave errada, a API responde **401**. Com `API_KEY` vazia a autenticação fica desligada (só para desenvolvimento local).
- `GET /health` não exige chave e serve para monitoramento.
- No app, a chave e o endereço (IP local ou domínio HTTPS) ficam na aba **Ajustes**.
- Roteiro para publicar gratuitamente em uma VM da Oracle Cloud, com HTTPS e backup: [`deploy/DEPLOY_ORACLE.md`](deploy/DEPLOY_ORACLE.md).
- Roteiro para publicar com túnel gratuito (ngrok, sem cartão), com a API no seu PC com Windows: [`deploy/NGROK_WINDOWS.md`](deploy/NGROK_WINDOWS.md).

## 5. Rodar o app

1. Descubra o IP do PC na rede Wi-Fi (`ipconfig` no Windows, campo "Endereço IPv4" do adaptador Wi-Fi).
2. Em `app/src/config.ts`, ajuste `API_IP` para esse IP (ou, depois, mude o endereço e a chave pela aba **Ajustes** do app, sem rebuild). Celular e PC precisam estar na **mesma rede**.
3. Inicie o app:

```bash
cd app
pnpm start
```

### Opção A: Expo Go (rápido, sem notificações push)

Rode `pnpm exec expo start --go` (ou aperte `s` no terminal para alternar o modo) e leia o QR code com o Expo Go.
O painel, o histórico e o controle do ciclo funcionam. **Push remoto não funciona no Expo Go em Android** (removido desde o SDK 53).

### Opção B: development build (com notificações push)

Siga os passos **na ordem**. Os passos 1 a 3 são configurações que só você pode fazer (contas e chaves pessoais não ficam no git).

#### Passo 1: conta e projeto no Expo (`app.json`)

O `app/app.json` já vem apontando para o projeto do dono original:

```json
"owner": "composters-team",
"extra": { "eas": { "projectId": "00fcf232-13f4-4ccf-b6a0-181be5725f0e" } }
```

Você só consegue gerar o build nesse projeto se for membro da organização `composters-team` no Expo. Escolha **uma** das opções:

- **Opção 1: usar o projeto original.** Peça ao dono para convidar o seu usuário do expo.dev para a organização `composters-team` e não altere nada no `app.json`.
- **Opção 2: usar a sua própria conta (recomendado para testar por conta própria).**
  1. Crie uma conta gratuita em [expo.dev](https://expo.dev).
  2. No `app/app.json`, **apague** a linha `"owner": "composters-team"` e o bloco `"extra": { "eas": { ... } }`.
  3. Faça login e crie o seu projeto, que grava o `owner` e o `projectId` novos no `app.json`:

     ```bash
     cd app
     pnpm dlx eas-cli login
     pnpm dlx eas-cli init
     ```

  Não suba essas alterações do `app.json` para o repositório principal sem combinar com o dono, para não trocar o projeto dele.

#### Passo 2: Firebase e `google-services.json`

O Android só recebe push através do Firebase Cloud Messaging (FCM).

1. Em [console.firebase.google.com](https://console.firebase.google.com), crie um projeto.
2. Dentro dele, adicione um app **Android** com o nome de pacote exatamente `com.iotcomposter.app` (é o `android.package` do `app.json`; se quiser outro, altere nos dois lugares).
3. Baixe o `google-services.json` e coloque-o em **`app/google-services.json`**. O `app.json` já aponta para esse caminho (`googleServicesFile`). O arquivo não vai para o git (está no `.gitignore`).

#### Passo 3: credencial de envio de push (FCM v1)

1. No Firebase: Configurações do projeto → **Contas de serviço** → **Gerar nova chave privada**. Isso baixa um arquivo `.json`; guarde-o fora do projeto e nunca o suba para o git.
2. Envie essa chave para o Expo:

   ```bash
   cd app
   pnpm dlx eas-cli credentials
   ```

   Escolha **Android**, depois o perfil de build (`development`), e a opção **Google Service Account Key for Push Notifications (FCM V1)**. Selecione o `.json` baixado.

#### Passo 4: `eas.json` (perfis de build)

O `app/eas.json` já está pronto, e você normalmente não precisa alterá-lo. Se ele não existir, crie com `pnpm dlx eas-cli build:configure`. Perfis:

| Perfil | Uso |
|---|---|
| `development` | Development build com o dev client. Precisa do `pnpm start` rodando. É o que se usa para testar. |
| `preview` | APK interno independente do PC, para distribuir a testadores. |
| `production` | Build de loja (Play Store). |

#### Passo 5: gerar e instalar o build

```bash
cd app
pnpm dlx eas-cli build --profile development --platform android
```

Na primeira vez o EAS pergunta se pode gerar e guardar a keystore do Android: responda que sim. Ao terminar, abra o link (ou o QR code) no celular e instale o APK. O Android pode pedir para liberar "instalar apps de fontes desconhecidas".

#### Passo 6: abrir o app e receber o push

1. Confirme o `API_IP` em `app/src/config.ts` e rode `pnpm start` dentro de `app/`.
2. Abra o app instalado no celular e **aceite a permissão de notificações**. O token é enviado automaticamente à API.
3. Confira no MySQL: `SELECT * FROM dispositivos_alertas;` deve ter uma linha.

#### Resumo do que é pessoal de cada pessoa

| Item | Onde | Vai no git? |
|---|---|---|
| Conta Expo / `owner` / `projectId` | `app/app.json` | Sim (cuidado ao alterar) |
| `google-services.json` (Firebase) | `app/` | Não |
| Chave de conta de serviço FCM | Enviada ao Expo via `eas credentials` | Não |
| IP da API | `app/src/config.ts` | Sim (cada um edita localmente) |
| Credenciais do MySQL | `api/.env` | Não |

Alterações apenas de código (telas, componentes) aparecem na hora, sem novo build. Mexer em `app.json`, plugins ou bibliotecas nativas exige um novo build.

## 6. Testar o fluxo completo

Sem o ESP32, simule-o com `curl`:

1. **Iniciar ciclo:** `curl -X POST http://localhost:3000/api/ciclos`
2. **Adicionar animal:** `curl -X POST http://localhost:3000/api/ciclos/animais -H "Content-Type: application/json" -d "{\"peso_estimado_kg\": 120}"`
3. **Fechar a célula:** `curl -X POST http://localhost:3000/api/ciclos/fechar` (ou pelo app)
4. **Enviar uma leitura crítica** (com o app fechado, para ver o push):

```bash
curl -X POST http://localhost:3000/api/leituras -H "Content-Type: application/json" \
  -d "{\"temperatura_ambiente\": 26.5, \"umidade_ambiente\": 60, \"temperatura_composteira\": 72, \"gas_amonia_raw\": 1900}"
```

Se tudo estiver certo, o celular recebe dois alertas (superaquecimento e decomposição anaeróbica) e o app mostra os cards em vermelho.

### Regras de alerta (só com a célula ATIVA)

| Medida | Faixa | Nível |
|---|---|---|
| Temperatura da composteira | < 40 °C, **só depois de 5 dias do fechamento** | Baixo |
| | > 65 a 70 °C | Médio |
| | > 70 °C | Crítico |
| | > 80 °C ("Risco de Combustão Espontânea") | Crítico, **ignora o anti-spam** |
| Amônia (MQ-135, valor bruto) | < 40 | Desprezível (sem gás): salvo, sem alerta |
| | 40 a 79 | Baixo: sem alerta |
| | 80 a 129 | Médio ("Fuga de amônia") |
| | 130 ou mais | Crítico ("Decomposição anaeróbica") |

- **Faixas do gás:** calibradas na leira (com bastante gás o sensor marca em média 140). Ficam em `GAS_NIVEIS`, em `api/src/config/regras.ts`. `GET /api/leituras` devolve o nível pronto em `gas_nivel` (`CRITICO`, `MEDIO`, `BAIXO`, `DESPREZIVEL`; `null` com o sensor sem leitura), e o app só o exibe. Para recalibrar, mude os números e reinicie a API: não precisa gerar o app de novo.
- **Anti-spam de 4 horas**, controlado no banco por ciclo (`ultimo_alerta_temperatura` e `ultimo_alerta_amonia`): sobrevive a reinício da API e vale por ciclo. Entre 40 e 65 °C não há alerta.
- **Janela de aquecimento:** nos 5 primeiros dias depois de fechar a célula a leira ainda está esquentando, então "temperatura baixa" não é avaliada.
- **Combustão (> 80 °C):** substitui o alerta de superaquecimento e é reenviado a cada leitura enquanto durar.

### Máquina de estados do ciclo

```
ENCHIMENTO ──fechar──▶ ATIVA ──maturacao──▶ MATURACAO ──esvaziar──▶ CONCLUIDO
 (animais)      (célula     (alertas da      (30 dias, alerta de      (composteira
                 fechada)    fase ativa)      reativação)              livre)
```

A composteira fica **ocupada** em `ENCHIMENTO`, `ATIVA` e `MATURACAO`. Só volta a ficar livre para um novo ciclo quando o ciclo vira `CONCLUIDO`. Isso é garantido pelo banco (índice único) e aparece em `GET /api/composteiras` (`ocupada`, `ciclo_aberto_id`, `ciclo_aberto_status`).

### Selo sanitário e travas de prazo

- **Selo `patogenos_eliminados`:** vira `true` quando a leira ficou **72 horas seguidas acima de 55 °C**. A janela precisa estar toda coberta por leituras, sem nenhuma abaixo de 55 °C e sem buracos de telemetria maiores que 60 minutos (ESP32 offline não prova que a temperatura se manteve). Depois de concedido, não é revertido. Só é avaliado na fase ATIVA.
- **ATIVA → MATURACAO:** só libera com `dias_decorridos >= dias_estimados_compostagem`. Antes disso a API responde **403** com "O tempo de eliminação de patógenos não foi atingido. Risco de contaminação."; o app oferece "Encerrar mesmo assim", que reenvia com `{"force": true}`. Ao entrar em maturação grava `data_inicio_maturacao` e o prazo da cura (`dias_estimados_maturacao`), que o produtor informa nesse momento (padrão 30).
- **MATURACAO → CONCLUIDO (esvaziar):** só libera com `dias na maturação >= dias_estimados_maturacao` (o prazo informado ao iniciar a maturação, 30 por padrão). Antes disso responde **403**; `{"force": true}` conclui e devolve `encerrado_antes_do_prazo: true` com um aviso. Grava `data_conclusao` e `encerrado_antes_do_prazo` (`true` se foi forçado, `false` se cumpriu o prazo, `null` em ciclos anteriores ao registro). O app usa esse campo para avisar, no ciclo concluído, que o composto pode não ser seguro.
- **Compostagem já em andamento:** ao fechar a célula, o app pergunta se a compostagem é nova ou já estava em andamento e, nesse caso, há quantos dias. A API grava `data_fechamento` esses dias atrás (a previsão de término, a trava ATIVA → MATURACAO e a janela de aquecimento passam a contá-los) e guarda o número em `dias_em_andamento_ao_fechar`, para ficar registrado que foram informados e não medidos. O selo sanitário não muda: continua exigindo 72 h de leituras reais acima de 55 °C.
- Os dias estimados da fase ativa continuam pela fórmula da Embrapa: `7,42 × √(peso do maior animal)`.

### Alertas na fase MATURACAO

- As regras de **temperatura da fase ATIVA** (baixa, elevada, crítica) **não valem**.
- **Combustão (> 80 °C) é global:** vale também na maturação, sobrescreve a regra de reativação e ignora o anti-spam.
- Nova regra: se `temperatura_composteira` estiver **15 °C ou mais** acima de `temperatura_ambiente` (DHT22), envia "Atenção: Composto Reativado" — "A leira em maturação voltou a aquecer. O processo de decomposição ainda não terminou." Sujeito ao anti-spam de 4 horas.
- As regras de **amônia** continuam valendo (leira compactada ou encharcada pode gerar gases).

As constantes (4 h, 5 dias, 80 °C, 55 °C, 72 h, 60 min, 15 °C, 30 dias) ficam em `api/src/config/regras.ts`.

## 7. Problemas comuns

- **App mostra "⚠ Sem conexão com a API" no topo:** o app continua exibindo as últimas leituras e o ciclo salvos no celular, mas eles não estão sendo atualizados. Confira o endereço na aba Ajustes, se a API está rodando, se estão na mesma rede e se o firewall libera a porta 3000. O aviso some sozinho quando a API volta (o painel tenta de novo a cada 15 s).
- **Erro de conexão com o MySQL na API:** revise o `api/.env` e se os scripts SQL foram executados.
- **Push não chega:** confira se está usando o development build (não o Expo Go), se o `google-services.json` e a credencial FCM foram configurados, e se há uma linha na tabela `dispositivos_alertas`.
- **Encerrar a fase ativa ou esvaziar a célula retorna 403:** o prazo (patógenos ou 30 dias de maturação) ainda não foi atingido. No app, escolha "Encerrar mesmo assim" se quiser assumir o risco.
- **Iniciar ciclo retorna 409:** a composteira ainda está ocupada (ENCHIMENTO, ATIVA ou MATURACAO). Esvazie a célula primeiro.
- **Temperatura da composteira "Sem leitura" no app:** o DS18B20 está desconectado (o ESP32 enviou vazio ou -127.00) ou reiniciou por queda de energia (85.00). Verifique a fiação e a alimentação do sensor.
- **Adicionar animal retorna 409:** só é permitido com a célula em ENCHIMENTO. Com a célula ATIVA, adicionar zeraria a quarentena sanitária.
