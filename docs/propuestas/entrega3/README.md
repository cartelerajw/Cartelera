# Maqueta visual independiente

Esta carpeta no se importa desde React/Django y no cambia la aplicación. Contiene solo programas/personas ficticios. No es una plantilla oficial, ni un editor nuevo, ni autenticación real. La demostración de sesión solo alterna la visibilidad de controles; no guarda, publica ni consulta datos.

Revisión preparada:

- Propuesta: http://127.0.0.1:18003/
- Capturas antes/después: http://127.0.0.1:18004/
- [Diagnóstico, decisiones y plan](../../entrega3-propuesta-visual.md).

Los servidores sirven únicamente archivos locales y escuchan solo en127.0.0.1. No son despliegues. Para volver a iniciar la propuesta desde la raíz del proyecto:

```powershell
backend/.venv/Scripts/python.exe -m http.server 18003 --bind 127.0.0.1 --directory docs/propuestas/entrega3
```

La comparación utiliza imágenes ficticias ignoradas por Git en `output/playwright/entrega3/revision`. Si se conservan, se puede iniciar con el mismo comando, puerto18004 y ese directorio. No necesita la base ficticia ni credenciales. Detener cada servidor con Ctrl+C cuando termine la revisión.

HTML/JS/CSS son estáticos y no dependen de paquetes nuevos. También se pueden abrir manualmente como archivos; el navegador de automatización bloquea el protocolo `file:`, por lo que las verificaciones ejecutadas se hicieron mediante HTTP local. El informe no presenta esa apertura automatizada como aprobada.

No trasladar directamente estos archivos a `frontend/src`: son una demostración para decidir el diseño. Al aprobarlo, implementar de forma incremental en los componentes existentes y repetir las regresiones del producto.
