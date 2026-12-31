@echo off
chcp 65001 >nul
cd /d "%~dp0"
rem Jesli aplikacja juz dziala, tylko ja otworz.
netstat -an | findstr ":8083 " | findstr LISTENING >nul && (start "" http://localhost:8083 & exit /b)
if not exist node_modules call npm ci
call npx expo start --web --port 8083
pause
