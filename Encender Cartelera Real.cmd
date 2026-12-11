@echo off
cd /d "%~dp0"
powershell.exe -NoProfile -ExecutionPolicy Bypass -File "%~dp0scripts\Cartelera-Local.ps1" Iniciar -Operativa
if errorlevel 1 pause
