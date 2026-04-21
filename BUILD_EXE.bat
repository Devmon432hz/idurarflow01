@echo off
title Iduara Flow ERP - Build Executable
color 0B
echo.
echo  ============================================
echo    Iduara Flow ERP - Building .exe
echo  ============================================
echo.

REM Step 1: Install frontend deps if needed
if not exist "%~dp0node_modules" (
    echo  [1/4] Installing frontend dependencies...
    cd /d "%~dp0"
    call npm install
    if errorlevel 1 ( echo  [ERROR] Frontend npm install failed! & pause & exit /b 1 )
)

REM Step 2: Build frontend (Vite)
echo  [2/4] Building frontend (Vite)...
cd /d "%~dp0"
call npm run build
if errorlevel 1 ( echo  [ERROR] Frontend build failed! & pause & exit /b 1 )
echo  [OK] Frontend built to dist/

REM Step 3: Install backend deps if needed
if not exist "%~dp0backend\node_modules" (
    echo  [3/4] Installing backend dependencies...
    cd /d "%~dp0backend"
    call npm install
    if errorlevel 1 ( echo  [ERROR] Backend npm install failed! & pause & exit /b 1 )
)

REM Step 4: Install pkg globally if missing, then build
echo  [4/4] Packaging into Windows executable...
cd /d "%~dp0backend"
call npx pkg server.js --targets node20-win-x64 --output "..\dist\IduaraFlow.exe" --compress GZip

if errorlevel 1 (
    echo.
    echo  [ERROR] pkg build failed!
    echo  Try: npm install -g pkg
    pause
    exit /b 1
)

echo.
echo  ============================================
echo    BUILD COMPLETE!
echo    Executable: dist\IduaraFlow.exe
echo  ============================================
echo.
echo  To run: Double-click dist\IduaraFlow.exe
echo  The app will open at http://localhost:3001
echo.
pause
