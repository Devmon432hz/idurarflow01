@echo off
title Iduara Flow ERP
color 0A
echo.
echo  ============================================
echo    Iduara Flow ERP - Starting...
echo  ============================================
echo.

REM Check if backend node_modules exists
if not exist "%~dp0backend\node_modules" (
    echo  [!] Backend dependencies not installed.
    echo  [*] Running: npm install in backend...
    cd /d "%~dp0backend"
    call npm install
    if errorlevel 1 (
        echo  [ERROR] Failed to install backend dependencies!
        pause
        exit /b 1
    )
    cd /d "%~dp0"
)

echo  [*] Starting backend server on port 3001...
start "Iduara Flow Backend" /MIN cmd /c "cd /d "%~dp0backend" && node server.js"

REM Wait 2 seconds for server to start
timeout /t 2 /nobreak >nul

echo  [*] Opening Iduara Flow in your browser...
start http://localhost:3001

echo.
echo  ============================================
echo    Server running at http://localhost:3001
echo    Close this window to STOP the server.
echo  ============================================
echo.

REM Keep the window open to show the backend is running
cd /d "%~dp0backend"
node server.js
