@echo off
REM Sobe a API da composteira e o tunel ngrok. Veja deploy\NGROK_WINDOWS.md.
REM O dominio fica em endpoints.yml (nesta pasta); a linha abaixo so aparece nas mensagens.
set DOMINIO=schnapps-unmolded-duckling.ngrok-free.dev

set RAIZ=%~dp0..\..
set API=%RAIZ%\api

if not exist "%API%\dist\index.js" (
  echo A API ainda nao foi compilada. Rode: cd api ^&^& pnpm build
  pause
  exit /b 1
)

echo Iniciando a API na porta 3000...
start "API Composteira" /min cmd /c "cd /d %API% && node dist\index.js"

REM Pequena espera para a API abrir a porta antes do tunel.
timeout /t 5 /nobreak >nul

REM Dois endpoints no mesmo dominio: https:// para o app e http:// para o ESP32.
REM A primeira config tem o authtoken; a segunda, os endpoints.
echo Abrindo o tunel em https://%DOMINIO% (app) e http://%DOMINIO% (ESP32) ...
ngrok start --all --config "%LOCALAPPDATA%\ngrok\ngrok.yml" --config "%~dp0endpoints.yml"
