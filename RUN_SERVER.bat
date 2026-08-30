@echo off
echo ===================================================
echo   Starting RootX Autonomous Agronomy Platform...
echo ===================================================
echo.
echo Opening server at http://localhost:3000
echo.

where node >nul 2>nul
if %ERRORLEVEL% equ 0 (
    node server.js
    goto end
)

where python >nul 2>nul
if %ERRORLEVEL% equ 0 (
    python server.py
    goto end
)

echo [ERROR] Neither Node.js nor Python was found in your PATH.
echo Please install Node.js or Python to run RootX.
pause

:end
