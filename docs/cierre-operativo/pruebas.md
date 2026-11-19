# Pruebas y evidencias

Fecha: 18/11/2026, America/Montevideo. Algunos archivos expresan UTC del 19/11; son instantes del mismo día local. Todo dato creado en esta revisión es ficticio y está en bases nuevas. Evidencia privada: `datos-locales/cierre-integral-20261118/`; capturas: `output/playwright/cierre-integral-20261118/`. Ambas carpetas están ignoradas por Git.

## Corredores

| Comprobación | Comando / entrada real | Resultado |
|---|---|---|
| Backend inicial | `backend/.venv/Scripts/python.exe datos-locales/cierre-integral-20261118/suite.py` | 170/170 |
| Backend final | Mismo corredor con `PYTHONPATH` apuntando a `datos-locales/cierre-integral-20261118/dependencias` | 174/174; `backend-cierre-final.log` |
| Migraciones | El corredor ejecuta `call_command('makemigrations', check=True, dry_run=True)` después de tests | Sin cambios |
| Verificador temporal 4C | `python -m unittest discover -s docs/validacion-operativa/herramientas -p test_verificar_semilla.py` con el intérprete del proyecto | 8/8; sin conexión a UAT |
| Formularios | `npm.cmd run test:formularios --prefix frontend` | 27/27 |
| Calendario | `npm.cmd run test:calendario --prefix frontend` | 1/1 |
| TypeScript + Vite | `npm.cmd run build --prefix frontend -- --outDir ../datos-locales/cierre-integral-20261118/dist-inicial` | Aprobado; aviso de bundle mayor de 500 kB conservado |
| Navegador | `npx.cmd --offline --yes --package @playwright/cli playwright-cli -s=cierre18 run-code --filename <corredor privado>` | 24 escenarios / 724 comprobaciones, sin sumar repeticiones |
| Catálogos API | `catalogos-api.py` | 18/18: creación, persistencia, recarga, concurrencia, rechazo sin permisos |
| Matriz HTTP | `matriz-seguridad.py` | 810 peticiones / 15 perfiles; sin 500 |
| Producción artificial | `produccion-check.py` → `check --deploy` con DEBUG=False | W005 y W021 deliberados; no se habilitaron subdominios/preload sin dominio |
| Dependencias | `npm audit --json`; OSV querybatch para 11 paquetes Python fijados | Sin avisos devueltos para la selección final; no garantiza ausencia de vulnerabilidades futuras o desconocidas |
| Compatibilidad ARM64 | `pip download --only-binary=:all:` con plataformas aarch64, CPython 3.12 y `backend/requirements-production.txt`, incluyendo transitivas | Descarga aprobada, incluido psycopg-binary; no ejecución ARM |
| Restauración | `recuperacion.py`, continuación segura `continuar-restauracion.py` | 33 tablas coincidentes, checksum válido |

Los corredores privados tienen guardas de nombre de base, rol y propietario. La suite usa exclusivamente `test_cartelera_cierre_20261118`, `keepdb=True`; sus pruebas aíslan/limpian sus propios registros. **No cambiar el destino hacia una base de negocio ni ejecutar `runtime.py preparar` otra vez.**

Recomprobación del 19/11: matriz HTTP de 810 peticiones aprobada; el cambio real de día movió la autorización telefónica a la salida del 19. Fuera del día, las anteriores quedaron denegadas. La matriz del 18 se conservó por separado. `pip check`: sin requisitos rotos en el intérprete con overlay técnico.

También el 19/11: `publica-completa.js` completó copia independiente, cuatro actividades con responsables, audio, borrador, reapertura, vista previa, publicación, corrección y cancelación conservando el registro (14 comprobaciones). `frontend/tests/catalogos-movil.js` recorrió lectura, edición y cancelación de las 18 tareas en 390 y 320 px, sin escrituras ni desbordamiento medido (111 comprobaciones). Estas 125 se agregan a las 599 del 18/11. Los primeros intentos del corredor móvil se corrigieron para localizar el menú cerrado y esperar metadatos/carga, sin cambios de producto.

## Vida y Ministerio: recorrido completo ejecutado

Guía compatible local: `mwb_S_202611.pdf`, SHA-256 `900859a7801085f21ce4aab6941ee9291e8aff86462a6a2dcc83ad7b9ebfed89`. El PDF se mantuvo fuera de Git. El importador reconoció nueve semanas. Se utilizó la semana 9–15 de noviembre, reunión excepcional del martes 10/11/2026; hora habitual 19:30.

El escenario `vida-completa.js` importó 16 actividades, guardó tipos/secciones/orden/duración, clasificó los 15 puestos como necesarios **solo para este ensayo**, comprobó el rechazo de publicación mientras estaban vacíos y asignó participantes ficticios. Completó siete funciones de apoyo, guardó, salió, reabrió y comparó el documento completo. Revisó vista previa, publicó, modificó un tema, rechazó una confirmación y finalmente confirmó la corrección. La consulta pública conservó su versión hasta esa confirmación.

Duración de las partes importadas: 85 minutos; se conserva como valor de ese ejemplo, no como regla obligatoria. No se verificó correspondencia editorial de todas las semanas de la Guía ni compatibilidad universal con otros PDFs/OCR.

El recorrido produjo 17 intentos de guardado/publicación, incluido un rechazo esperado. Doce guardados correspondieron a renglones con puestos. Este costo debe evaluarse presencialmente; no se ha medido tiempo humano.

## Regresión transversal

- Lectura y edición administrativa por renglón; cancelación sin escritura, mensajes por campo y persistencia tras recargar.
- Vida y Ministerio y Pública: cancelar tema, duración inválida 400, conservación de roles/tipos/puestos, vista previa y retorno con foco.
- Predicación: crear semana vacía, salida presencial, conductor, lugar, territorios, guardar y publicar; cancelar fila nueva; corregir período completo sin sustituir anticipadamente la consulta pública.
- Reutilización en los dos tipos de reunión: estructura/horarios/duración conservados; temas, referencias, notas, participantes, acceso privado y apoyo limpios; original intacto. Programa vacío y plantilla flexible sin actividades inventadas.
- Historial, búsqueda extensa, selección por teclado, Escape y foco. No se equipara historial de asignaciones con trabajo territorial realizado.
- HTTP 400/403/409 reales y errores de red, HTML 502/403 y JSON malformado simulados: se conservan edición y valores; no aparecen fragmentos técnicos como mensaje al usuario.
- Doble clic: una escritura. Pérdida de respuesta **después** del commit: el servidor conserva el cambio, el navegador conserva la edición, reintento obsoleto 409; reabrir permite comprobar el resultado. No hay garantía de recuperación de cambios no guardados al cerrar el navegador.
- Consulta pública anónima y páginas principales sin controles administrativos; direcciones presenciales públicas, marcadores privados ausentes.
- Mapa con teselas simuladas: región, códigos, selección, error 403 y reintento; sin descarga masiva del proveedor.
- Ocho estados de edición/lectura en 1440, 1280, 768, 390 y 320 px, sin desbordamiento horizontal en las vistas medidas; 40 capturas. Mapa adicional en escritorio/móvil. Inspección visual de ejemplo móvil y de las dos páginas del PDF corregido.

## Incidencias del corredor, separadas del producto

- El primer perfil de suite no permitía Host `localhost`; se corrigió solo el corredor y se repitieron las 170 pruebas.
- Se adaptaron fechas fijas de noviembre a la semana de fixtures y un código territorial ficticio al territorio público 1. Se conservaron hashes de las fuentes originales en `pruebas-adaptadas.json`.
- Una comprobación de dirección encontró el render anterior durante una consulta; se esperó su respuesta antes de comprobar la dirección.
- La primera prueba de selector/historial agotó una espera de foco. El 19/11 se reprodujo con otra persona y se corrigió el corredor: tras Enter, debe esperar el retorno de foco del campo contextual antes de llenar el siguiente selector. El guion versionado `frontend/tests/programas-integrados.js` pasó 20 comprobaciones con esa sincronización, sin cambiar el producto. No se suma la repetición a las 599 comprobaciones base.
- El primer intento de `pg_restore` no resolvió el ejecutable Windows. El destino recién creado se comprobó vacío y se continuó usando ruta absoluta; no se sobrescribió una base poblada.
- Un corredor imprimió claves ficticias: las 14 se rotaron exclusivamente en la base nueva, se renovaron sesiones mediante HTTP sin secretos literales y se sanearon los artefactos propios. Las claves anteriores quedaron revocadas.

## Límites de la evidencia

No hubo responsables externos, lector de pantalla, teléfono físico, impresión física, pruebas ARM ejecutadas, renovación TLS, servicios systemd ni proveedor externo de respaldos. No se simuló caída de PostgreSQL/SO durante COMMIT; las pruebas de transacción/conflictos no equivalen a un ensayo de desastre del servidor. No se midió rendimiento bajo carga de producción. No se reclamará conformidad WCAG completa a partir de estas comprobaciones básicas.
