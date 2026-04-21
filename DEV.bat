@echo off
title Iduara Flow - Dev Mode
color 0E
echo.
echo  [DEV MODE] Starting frontend + backend together
echo.

REM Start backend
start "Backend (port 3001)" cmd /k "cd /d "%~dp0backend" && node server.js"

REM Wait for backend
timeout /t 2 /nobreak >nul

REM Start frontend dev server
start "Frontend (port 5173)" cmd /k "cd /d "%~dp0" && npm run dev"

timeout /t 3 /nobreak >nul
start http://localhost:5173

echo.
echo  Backend:  http://localhost:3001
echo  Frontend: http://localhost:5173 (hot-reload)
echo.
echo  Close both terminal windows to stop.
