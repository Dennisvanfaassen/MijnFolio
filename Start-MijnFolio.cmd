@echo off
setlocal
cd /d "%~dp0"
where node >nul 2>nul
if errorlevel 1 (
  echo Installeer Node.js 24 LTS en open dit bestand opnieuw.
  pause
  exit /b 1
)
set "FOLIO_MODE=local"
set "PORT=4178"
set "SITE_ORIGIN=http://127.0.0.1:4178"
set "APP_ORIGIN=http://127.0.0.1:4178"
echo Open http://127.0.0.1:4178 in je browser. Houd dit venster open.
node server.mjs
pause
