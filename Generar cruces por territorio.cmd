@echo off
setlocal
cd /d "%~dp0"
chcp 65001 >nul
set "UV_CACHE_DIR=%CD%\datos-locales\uv-cruces"
uv run --no-project --with pyshp --with pyproj python scripts\generar_cruces_territorios.py "datos-locales\territorios-publicos-20261102\territorios.geojson" "datos-locales\cruces-montevideo.zip" "datos-locales\cruces-exportados" --elegir --margen-metros 10
if errorlevel 1 echo Revisa el mensaje anterior antes de volver a intentar.
pause
