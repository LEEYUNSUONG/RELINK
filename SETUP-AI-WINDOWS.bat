@echo off
cd /d "%~dp0"
python -m venv .venv
if errorlevel 1 goto error
.venv\Scripts\python.exe -m pip install torch==2.7.0 --index-url https://download.pytorch.org/whl/cpu
if errorlevel 1 goto error
.venv\Scripts\python.exe -m pip install -r ai\requirements.txt
if errorlevel 1 goto error
echo Setup finished. Run START-WINDOWS.bat.
pause
exit /b 0
:error
echo Setup failed. Check Python 3.12 and the error above.
pause
exit /b 1
