@echo off
echo ===================================================
echo   RootX - Exporting Project to Desktop as ZIP
echo ===================================================
echo.

set "SOURCE_DIR=%~dp0"
set "DEST_ZIP=%USERPROFILE%\Desktop\rootx-ai-rover.zip"

powershell -NoProfile -ExecutionPolicy Bypass -Command "Compress-Archive -Path '%SOURCE_DIR%*' -DestinationPath '%DEST_ZIP%' -Force"

if exist "%DEST_ZIP%" (
    echo.
    echo [SUCCESS] Project zipped successfully!
    echo Location: %DEST_ZIP%
    echo.
) else (
    echo.
    echo [NOTICE] Please check Windows PowerShell compression permissions.
    echo.
)

pause
