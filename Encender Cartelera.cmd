@echo off
cd /d "%~dp0"
powershell.exe -NoProfile -ExecutionPolicy Bypass -File "%~dp0scripts\Cartelera-Local.ps1" Iniciar
if errorlevel 1 pause
