@echo off
rem Dois cliques aqui. Nao precisa ser administrador.
powershell -NoProfile -ExecutionPolicy Bypass -File "%~dp0desinstalar-atualizacao-automatica.ps1" %*
echo.
pause
