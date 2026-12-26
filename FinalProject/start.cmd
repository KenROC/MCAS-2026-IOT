@echo off
cd /d "%~dp0"
python -c "import fastapi,uvicorn" 2>nul || python -m pip install -r requirements.txt
if errorlevel 1 goto end
python main.py --open
:end
pause
