@echo off
setlocal

if defined JAVA_HOME (
    if not exist "%JAVA_HOME%\bin\javac.exe" (
        echo JAVA_HOME must point to a JDK 21 installation.
        exit /b 1
    )
    set "PATH=%JAVA_HOME%\bin;%PATH%"
)
where javac.exe >nul 2>&1 || (
    echo JDK 21 is required. Set JAVA_HOME or add its bin directory to PATH.
    exit /b 1
)
where npm.cmd >nul 2>&1 || (
    echo Node.js 22.12 or later is required. Install Node.js and reopen your terminal.
    exit /b 1
)

echo Building the Spring Boot services...
pushd "%~dp0backend" || exit /b 1
call mvnw.cmd -B -ntp package
set "build_status=%errorlevel%"
popd
if not "%build_status%"=="0" exit /b %build_status%

echo Installing frontend dependencies and building React...
pushd "%~dp0frontend" || exit /b 1
call npm.cmd ci --no-audit --no-fund
if errorlevel 1 (
    popd
    exit /b 1
)
call npm.cmd run build
set "build_status=%errorlevel%"
popd
exit /b %build_status%
