@echo off
setlocal
REM Sobe a API da composteira e o tunel ngrok numa janela so. Veja deploy\NGROK_WINDOWS.md.
REM Sempre compila a API antes de iniciar, para rodar a versao atual do codigo.
REM A janela mostra cada requisicao com o codigo (200, 401...) e os avisos e erros do tunel.
REM O dominio fica em endpoints.yml (nesta pasta); a linha abaixo so aparece nas mensagens.
set DOMINIO=schnapps-unmolded-duckling.ngrok-free.dev
set PORTA=3000
set TITULO=Composteira - API e tunel

set RAIZ=%~dp0..\..
set API=%RAIZ%\api
REM Caminho completo: o Git para Windows pode colocar no PATH outro "timeout", que nao aceita /t.
set ESPERAR="%SystemRoot%\System32\timeout.exe"

REM 1) Fecha o que ficou de uma execucao anterior: a janela deste .bat (com a API e o tunel) ou,
REM    de versoes antigas, a janela "API Composteira". Esta janela troca de titulo antes, para
REM    nao fechar a si mesma.
title Iniciando a composteira...
taskkill /FI "WINDOWTITLE eq %TITULO%*" /T /F >nul 2>&1
taskkill /FI "WINDOWTITLE eq API Composteira*" /T /F >nul 2>&1
%ESPERAR% /t 2 /nobreak >nul

REM    Outro programa na porta (ex.: "pnpm dev" num terminal): avisa em vez de fechar.
for /f "tokens=5" %%p in ('netstat -ano ^| findstr /R /C:":%PORTA% .*LISTENING"') do (
  echo A porta %PORTA% esta em uso pelo processo %%p. Feche-o e rode este arquivo de novo.
  echo Para ver qual e: tasklist /FI "PID eq %%p"
  pause
  exit /b 1
)

REM 2) Compila o codigo atual (src -> dist).
echo Compilando a API...
pushd "%API%"
call pnpm build
if errorlevel 1 (
  popd
  echo.
  echo Falha ao compilar a API. Veja o erro acima. Se faltar dependencia, rode: cd api ^&^& pnpm install
  pause
  exit /b 1
)
popd
title %TITULO%

REM 3) Tunel em segundo plano, nesta mesma janela. Dois endpoints no mesmo dominio: https:// para
REM    o app e http:// para o ESP32. A tela do ngrok (com anuncios) fica desligada em
REM    endpoints.yml, entao dele so aparecem avisos e erros. A primeira config tem o authtoken.
echo Abrindo o tunel em https://%DOMINIO% (app) e http://%DOMINIO% (ESP32) ...
start "" /b ngrok start --all --config "%LOCALAPPDATA%\ngrok\ngrok.yml" --config "%~dp0endpoints.yml"

REM 4) API em primeiro plano: cada requisicao aparece aqui, com o codigo da resposta.
echo Iniciando a API na porta %PORTA%. Cada requisicao aparece abaixo com o codigo (200, 401...).
echo Detalhes do trafego do tunel: http://127.0.0.1:4040
echo Para desligar a API e o tunel, feche esta janela.
echo.
pushd "%API%"
node dist\index.js
popd

REM A API so para sozinha por erro: mostra antes de fechar. Fechar a janela encerra o tunel.
echo.
echo A API parou. Se houver uma mensagem de erro acima, ela diz o motivo.
pause
