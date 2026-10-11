@echo off
REM Sobe a API da composteira e o tunel ngrok. Veja deploy\NGROK_WINDOWS.md.
REM Edite a linha abaixo com o seu dominio gratuito do ngrok (sem https://).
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

echo Abrindo o tunel em https://%DOMINIO% ...
ngrok http --url=%DOMINIO% 3000
