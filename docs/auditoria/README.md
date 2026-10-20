# Reproducir la auditoría, sin tocar datos operativos

Fecha de referencia19/10/2026. Leer primero el [informe integral](informe-integral-2026-10-19.md). Las sondas no son módulos de la aplicación ni nuevas funcionalidades; solo fixtures/probes de auditoría. No añaden dependencias y no se importan desde URLs o settings. Ejecutar desde la raíz del repositorio con el entorno Python existente.

## Evidencia técnica

1. `backend/.venv/Scripts/python.exe docs/auditoria/sonda_aislada.py` crea la base fija **cartelera_auditoria_20261019**. Se niega a reutilizar una base ya existente (CREATE DATABASE debe fallar); no copia datos. Aplica migraciones solo allí, crea usuarios/personas ficticios, realiza la matriz y sirve Django18001. Requiere que el usuario PostgreSQL local pueda crear bases. No editar NAME para apuntar a la operativa.
2. En otra terminal, ejecutar `backend/.venv/Scripts/python.exe docs/auditoria/sondas_validas.py`, después `concurrencia_rendimiento.py` y `robustez.py` en la misma carpeta. Cada una selecciona y verifica explícitamente el nombre de base aislada. **Estas sondas modifican solo fixtures**: sirven para probar guardados y pérdida de actualización; no son diagnósticos de solo lectura para ejecutar contra datos reales. Repetir concurrencia añade20 salidas por ejecución; usar una base nueva para repetir la medición2→22.
3. La matriz inicial guarda657 peticiones sobre9 perfiles y170 patrones del resolvedor en `output/playwright/auditoria/`. Las pruebas adicionales no están incluidas en ese657. Respuestas400/403/409/405 esperadas están identificadas. El500 de robustez es un hallazgo real en una solicitud adicional; no guardar ni publicar la página de depuración.
4. Suite existente desde backend: `.venv/Scripts/python.exe manage.py test --noinput`. Django crea su base de tests independiente. Comprobaciones de migraciones usadas por sondas_validas se conectan a la base ficticia; no ejecutar migrate sobre la operativa para «auditar».
5. Frontend: `npm run build`, `npm run test:calendario`, `npm run test:formularios`, `npm audit --json`; Python `pip check`. No ejecutar fix/update/install para reproducir resultados. npm audit consulta el registro de avisos: sus resultados pueden cambiar con la fecha.

`sondas_validas.py` usa pypdfium2 ya incluido para extraer texto del PDF. El primer ensayo usó también un extractor ya disponible en el equipo, sin instalarlo; la versión archivada se verificó con la dependencia del proyecto. El chequeo de producción usa override_settings con una clave artificial: no escribe archivos de entorno ni configura servicios.

## Navegador

Usar Playwright CLI existente: `npx --offline --yes --package @playwright/cli playwright-cli`. No instalar una dependencia del producto. Iniciar Vite15174 con `DJANGO_PROXY_TARGET=http://127.0.0.1:18001`. Las evidencias van a output/playwright/auditoria, ignorado por Git.

`capturas_original.js` y `capturas_nueva.js` capturan nueve páginas en1280×900 y390×844. Ejecutar con `playwright-cli run-code --filename docs/auditoria/<archivo>.js` tras abrir el navegador. `verificar_carga_visual.js` distingue esperas y fotografías lazy; requiere estar conectado con un usuario ficticio para cerrar sesión al regresar a la nueva portada. No atribuir capturas tempranas de carga a un defecto de la referencia.

Para recorridos, iniciar sesión **manualmente con cuentas ficticias de esa base**, usando la contraseña generada en `datos-locales/auditoria-credencial.json`; nunca pegarla en el chat ni incluirla en un run-code cuyo contenido se imprima. Usuario editor: ficticio_editor_reuniones; superusuario ficticio: ficticio_superusuario (la clave temporal es común solo en estos fixtures). El archivo es privado y se retira al terminar.

`recorrido_reuniones.js` presupone que sondas_validas cambió el título del borrador1 a INTENTO_FICTICIO_editor_reuniones y que el borrador3 sigue PRUEBA publica borrador. Recorre guardar/reabrir/previa de ambas reuniones y captura formularios. `recorrido_catalogos.js` necesita superusuario ficticio y prueba guardar catálogos/personas. `recorrido_predicacion.js` documenta el tramo final probado después de abrir Preparar semana, elegir02/11/2026 y agregar una salida sin hora: completa hora10:00, guarda y previsualiza. Son guiones de una sesión con precondiciones explícitas, **no una suite autónoma de extremo a extremo ni una prueba humana**.

Las capturas originales pueden contener datos personales y de acceso de la web de referencia. Mantenerlas locales, fuera de Git; no incorporarlas al informe distribuible. Los logs distribuidos en Markdown solo contienen rutas/códigos/categorías, no respuestas privadas.

## Retirada

Cerrar navegador y detener únicamente los procesos identificados del Django de auditoría18001 y Vite15174. Después ejecutar `backend/.venv/Scripts/python.exe docs/auditoria/sonda_aislada.py limpiar`: DROP exclusivo de cartelera_auditoria_20261019. Retirar únicamente datos-locales/auditoria-credencial.json y cualquier JS temporal de login generado. No eliminar evidencias/planes/backups por glob ni detener Django8000/Vite5173. No se crea ninguna cuenta definitiva ni recurso externo.

## Integridad de la entrega

`git diff --name-only` debe seguir sin modificaciones a archivos de producto; esta entrega se añade bajo docs/auditoria. Revisar `git status` y `check-ignore` para evidencias/credenciales. No hacer add global, commit, push ni publicación de estos materiales por reproducir una auditoría.
