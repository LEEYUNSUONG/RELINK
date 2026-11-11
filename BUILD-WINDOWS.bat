@echo off
cd /d "%~dp0frontend"
call npm ci
if errorlevel 1 goto error
call npm run build
if errorlevel 1 goto error
xcopy /E /I /Y dist ..\backend\src\main\resources\static
if errorlevel 1 goto error
cd ..\backend
call mvn clean package
if errorlevel 1 goto error
if not exist ..\release mkdir ..\release
copy /Y target\campus-link-0.0.1-SNAPSHOT.jar ..\release\relink.jar
if errorlevel 1 goto error
pause
exit /b 0
:error
echo Build failed. Check the error above.
pause
exit /b 1
