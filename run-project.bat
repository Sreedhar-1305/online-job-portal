@echo off
setlocal

call "%~dp0build-project.bat"
if errorlevel 1 (
    echo Build failed. No services were started.
    exit /b 1
)

set "portal_java=java.exe"
if defined JAVA_HOME set "portal_java=%JAVA_HOME%\bin\java.exe"
set "AUTH_COOKIE_SECURE=false"
if not defined AUTH_SERVICE_URL set "AUTH_SERVICE_URL=http://127.0.0.1:8081"
if not defined JOBS_SERVICE_TOKEN (
    for /f "delims=" %%I in ('powershell.exe -NoProfile -Command "[guid]::NewGuid().ToString('N') + [guid]::NewGuid().ToString('N')"') do set "JOBS_SERVICE_TOKEN=%%I"
)
if not defined JOBS_SERVICE_TOKEN (
    echo Could not generate the Jobs service token.
    exit /b 1
)

call :start_service Authentication authentication-service
if errorlevel 1 exit /b 1
set "PORTAL_ADMIN_EMAIL="
set "PORTAL_ADMIN_PASSWORD="
call :start_service Profiles profile-service
if errorlevel 1 exit /b 1
call :start_service Jobs job-service
if errorlevel 1 exit /b 1
call :start_service Applications application-service
if errorlevel 1 exit /b 1
start "Job Portal - React" /d "%~dp0frontend" "%ComSpec%" /d /k npm.cmd run preview -- --host localhost --port 5173 --strictPort
if errorlevel 1 exit /b 1

echo Services are starting. Open http://localhost:5173/login once startup completes.
echo To stop the project, press Ctrl+C in each service and frontend window.
exit /b 0

:start_service
start "Job Portal - %~1" /d "%~dp0backend" "%portal_java%" -jar "%~dp0backend\%~2\target\%~2-0.1.0-SNAPSHOT.jar" --server.address=127.0.0.1
exit /b %errorlevel%
