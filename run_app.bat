@echo off
echo ===============================================================
echo     Starting GapFinder AI - AI-Powered Diagnostic Study Assistant
echo ===============================================================
echo.
cd /d "%~dp0"

echo Activating Python virtual environment and starting server...
backend\.venv\Scripts\python.exe -m uvicorn backend.main:app --host 127.0.0.1 --port 8000
pause
