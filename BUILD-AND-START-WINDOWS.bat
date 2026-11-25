@echo off
setlocal
cd /d "%~dp0"
call "%~dp0BUILD-WINDOWS.bat"
if errorlevel 1 exit /b 1
call "%~dp0START-WINDOWS.bat"
endlocal
