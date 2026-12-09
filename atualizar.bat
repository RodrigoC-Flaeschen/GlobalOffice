@echo off
rem Atualiza a homologacao local: git pull + docker compose up -d --build.
rem Dois cliques aqui (ou rode .\atualizar.bat no PowerShell).
powershell -NoProfile -ExecutionPolicy Bypass -File "%~dp0scripts\homologacao\atualizar.ps1"
echo.
pause
