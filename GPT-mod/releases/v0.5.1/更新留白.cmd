@echo off
setlocal
"%SystemRoot%\System32\WindowsPowerShell\v1.0\powershell.exe" -NoLogo -NoProfile -File "%~dpn0.ps1"
set "code=%errorlevel%"
if "%code%"=="0" (echo Update verified.) else (echo Update stopped. Please read the message above.)
pause
exit /b %code%
