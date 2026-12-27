@echo off
cd /d "%~dp0"
set PORT=4413
start "" /min cmd /c "timeout /t 2 /nobreak >nul & start http://127.0.0.1:4413"
node server.mjs
pause
