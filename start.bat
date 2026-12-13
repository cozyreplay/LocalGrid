@echo off
cd /d "%~dp0"
where node >nul 2>nul || (echo Node.js 16+ is required: https://nodejs.org & pause & exit /b 1)
echo Starting LocalGrid at http://127.0.0.1:3000
start "" http://127.0.0.1:3000
node server.js
pause
