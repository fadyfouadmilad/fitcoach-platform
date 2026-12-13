@echo off
REM ============================================================
REM  NGROK MOBILE ACCESS - STABLE STARTUP SCRIPT
REM  This script runs backend server and ngrok tunnel together
REM ============================================================

setlocal enabledelayedexpansion

echo.
echo ============================================================
echo          NGROK MOBILE ACCESS - STABLE STARTUP
echo ============================================================
echo.

REM Kill any previous node processes to ensure clean start
echo Cleaning up previous processes...
taskkill /F /IM node.exe 2>nul
timeout /t 2 /nobreak >nul

echo.
echo ============================================================
echo  STEP 1: STARTING BACKEND SERVER ON PORT %PORT% (default 3000)
echo ============================================================
echo.
echo Server will run in this window.
echo Keep this window OPEN while testing.
echo.

REM Change to project directory
cd /d "C:\Users\CoreX\OneDrive\Desktop\project college\ahmed hashim project\fitness-coaching-platform"

REM Start the server (PORT can be overridden via environment variable)
node backend/server.js

REM If we get here, server crashed
echo.
echo ❌ SERVER CRASHED!
echo.
echo Troubleshooting:
echo 1. Check if port 5000 is in use: netstat -ano ^| findstr :5000
echo 2. Kill process: taskkill /F /PID [PID]
echo 3. Check error messages above
echo.
pause
