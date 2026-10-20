# Entrega 2: robustez, compatibilidad y rendimiento

19/10/2026. Alcance autorizado: API-01, COMP-01, PROD-01 y PERF-01. SEC-01 y DAT-01 tienen cierre técnico aceptado para los escenarios de la Entrega 1. La validación operativa con responsables y la preparación para producción siguen pendientes.

## Resultados por hallazgo

| ID | Causa raíz y reproducción anterior | Corrección mínima y evidencia posterior | Estado |
|---|---|---|---|
| API-01 | POST al editor de Predicación con periodo válido, sesión/If-Match válidos y `filas:[null]`:500. `dict(data)` se ejecutaba antes de validar el tipo. IDs no escalares también podían fallar antes del serializer. | Se exige un objeto por documento/fila e IDs enteros en las operaciones;400 contextual. La sonda ficticia reproduce500 antes y400 después. No se capturan excepciones generales ni se silencian inconsistencias de base. | Corregido y probado localmente. |
| COMP-01 | GET `/territorios/mapa.html`:404 en Django; React ya interpreta ese prefijo. | Un alias GET al mismo shell, sin redirección, API ni mapa nuevos.200 en Django; consulta `territorio` y fragmento conservados. Chromium1280×900 y390×844: selección correcta, sin desbordamiento horizontal. | Corregido y probado localmente. |
| PROD-01 | Archivo anunciado/validado hasta10MiB, pero Nginx rechazaba cualquier cuerpo de más de2MiB. Ese proxy habría sido el límite efectivo en producción. | Se conserva **un máximo de archivo de10MiB (10.485.760 bytes)**. Solo la ruta exacta de Guía admite cuerpo de12MiB para el envoltorio multipart; los demás cuerpos siguen limitados a2MiB. Django y lector comparten constante; validan tamaño, firma PDF y lectura estructural. Navegador anticipa el exceso y entiende413 JSON/HTML. Nginx preparado devuelve413 JSON para exceso de cuerpo en esa ruta. | Configuración y aplicación corregidas; integración Nginx real pendiente. |
| PERF-01 | `model_to_dict` evaluaba territorios M2M y se volvían a consultar por PK en cada salida. Dos consultas extra por fila. | `Prefetch` estándar ordenado por PK y construcción de IDs desde esa carga; se excluye esa relación de `model_to_dict`. El documento sigue usando las mismas claves, orden, datos privados y HMAC. | Corregido y medido localmente. |

`null` como fila completa es una solicitud inválida, no una salida pendiente. `lugar`, `conductor` y `auxiliar` nulos **siguen siendo válidos en borradores**. Territorios debe ser una lista; ni `territorios:null` ni `[null]` representan una relación válida. Publicación conserva sus reglas existentes. Validaciones previas a guardar evitan escrituras parciales; la transacción se mantiene.

Los12MiB del proxy no son un segundo tamaño permitido para el PDF: incluyen archivo, separadores y campos del formulario. Un archivo de más de10MiB se rechaza en Django aunque quepa en el cuerpo de12MiB. No se aumentó el límite global ni se cambió configuración de un servidor externo. El MIME o la extensión no se consideran prueba de que el contenido sea PDF; el lector comprueba firma y estructura. Se mantienen32 páginas y límites de extracción anteriores.

## Medición antes y después

Endpoint: `GET /api/editores/predicacion/?desde=2027-02-01&hasta=...`, superusuario ficticio autenticado por sesión. Base separada `cartelera_auditoria_20261019`. Dos registros en el primer día y otros20 en el último de la misma semana, todos ficticios con territorio. **Mismos registros, IDs y contenido antes/después**, sin recrear el conjunto entre mediciones.

Una petición de calentamiento y nueve muestras por tamaño mediante Django Client, `CaptureQueriesContext` y `perf_counter`. Se cuenta el endpoint completo, incluidas autenticación y consultas de catálogos. No son mediciones de red, Nginx ni capacidad de una VM ARM.

| Salidas | SQL antes → después | Mediana antes → después | Reducción SQL |
|---|---|---|---|
|2|10 →7|13,657 →6,739ms|30%|
|22|50 →7|66,834 →7,751ms|86%|

Las nueve muestras de cada escenario mantuvieron su número de consultas. Los tiempos son orientativos del equipo local y varían con su carga; la evidencia principal de eliminación del N+1 es el número constante de consultas. Una regresión adicional comprueba7 consultas para2/22/100 salidas y dos para construir directamente el documento. Se compara contra el DTO/hash anterior con varios territorios cuyo orden por código difiere del orden por PK. Las capturas reales antes/después también son idénticas en DTO, catálogos y versión. Sin caché ni infraestructura adicional.

## Archivos de esta entrega

Los cambios previos de la Entrega 1 estaban sin confirmar al comenzar y se conservaron. No se mezclan aquí como trabajo nuevo:

- `backend/config/editor_predicacion.py`: tipos de entrada y carga M2M acotada.
- `backend/config/urls.py`: alias del mapa.
- `backend/config/importar_guia.py`, `backend/reuniones/guia.py`: límite compartido y mensajes de tamaño/tipo.
- `deploy/nginx.conf`: margen multipart exclusivo y413 JSON.
- `frontend/src/components/ImportadorGuia.tsx`, `frontend/src/lib/guia.ts`: comprobación de tamaño y lectura segura de errores del importador.
- `backend/config/test_editor_predicacion.py`, `test_importar_guia.py`, `test_produccion.py`: ocho pruebas nuevas.
- `frontend/tests/formularios.mjs`: dos pruebas nuevas.
- `docs/auditoria/medir_entrega2.py`, `verificar_entrega2.py`: reproducción de medición/comprobaciones. `sonda_aislada.py` admite `servir` para recargar código sin recrear fixtures.
- Este informe, continuidad, informe de auditoría inicial y documentación de importación/despliegue: estado y límites actualizados.

## Pruebas y resultados completos

| Comprobación | Resultado |
|---|---|
| Suite completa `cd backend; .venv/Scripts/python.exe manage.py test --noinput` | **164/164**,48,029s. PostgreSQL de pruebas creado y destruido por Django; system checks sin incidencias. Incluye los17 tests de la Entrega 1. |
| API-01: fila nula/lista/número/texto, documento no objeto e IDs no escalares |400, sin salidas creadas parcialmente. Relaciones opcionales nulas siguen guardando borradores; relaciones inválidas400. |
| PERF-01 | Presupuesto SQL2/22/100, mismo DTO/HMAC, privados omitidos al usuario sin autorización. Medición real antes/después adjunta localmente. |
| COMP-01 | Alias/otros accesos sirven el mismo compilado; POST405; parámetro `next` externo no redirige. Chromium escritorio/móvil, consulta y fragmento seleccionan territorio. |
| PDF backend |3MiB y10MiB llegan completos al lector simulado;10MiB+1 se rechaza antes de invocarlo. Se comprueba el límite también en el lector. Archivo HTML con nombre/MIME PDF rechazado; PDF dañado rechazado. No se confunde el test simulado de frontera con un PDF oficial válido de10MiB. |
| PDF navegador | Archivo10MiB+1 muestra error sin petición. Respuestas413 HTML/JSON simuladas producen mensaje comprensible. Guía adjunta real analizada contra Django/PostgreSQL aislados:200 y nueve semanas; no se guardó ningún programa. |
| Regresiones funcionales y seguridad | Suite completa aprobada: SEC-01, DAT-01/dos conexiones PostgreSQL, C01, A02, publicaciones/correcciones, teléfonos, panel y PDF. No se cambiaron permisos. |
| Frontend | Calendario1/1; formularios6/6; TypeScript y Vite aprobados. JS465,10kB /140,24kB gzip; CSS sin cambios. |
| Migraciones | `makemigrations --check --dry-run`: sin diferencias; `migrate --check`: sin pendientes, exclusivamente en base ficticia. No hay esquema ni migración nuevos. |
| Producción simulada | `check --deploy` sin errores; avisosW005/W021 por HSTS subdominios/preload desactivados intencionalmente mientras el dominio no está decidido. Plantilla Nginx generada con hostname ficticio y comprobaciones estáticas aprobadas; **no se ejecutó Nginx**. |
| Git/privados | `diff --check` sin errores. Solo `.env.example` entre archivos de entorno versionados; credencial ficticia/evidencias/dist ignorados. Sin commits, push ni publicación. |

Evidencias temporales fuera de Git: `output/playwright/entrega2/`, con logs Django, JSON de las18 mediciones, reproducción500/400, configuración generada y capturas. Las sondas contienen solo fixtures ficticios. El PDF adjunto no se copió al repositorio. La base ficticia, cuentas y credencial temporal se retiran al terminar; no constituyen cuentas operativas.

Reproducción: iniciar `docs/auditoria/sonda_aislada.py`, ejecutar `medir_entrega2.py antes` **sobre el código anterior a la optimización**, aplicar la corrección y ejecutar `medir_entrega2.py despues` sin recrear datos; `verificar_entrega2.py` compara documentos y revisa migraciones/configuración. El modo `servir` recarga el servidor ficticio; `limpiar` elimina exclusivamente esa base. El medidor rechaza una segunda preparación sobre el mismo periodo para no acumular registros inadvertidamente. La reproducción de antes requiere recuperar esa revisión del código en una copia aislada; ejecutarlo sobre el código corregido mide ya el resultado optimizado.

## Riesgos y pendientes

1. **PROD-01:** verificar `nginx -t` y cargas multipart reales a través de Nginx en Linux aislado antes de dar por probada la integración:3MiB, máximo10MiB,10MiB+1 (rechazo Django) y cuerpo>12MiB (413 JSON del proxy). Confirmar cabeceras, sesiones y CSRF en ese recorrido. Este trabajo no autoriza instalar servidores ni desplegar.
2. La anticipación de tamaño en el navegador es comodidad; el backend sigue siendo la autoridad. Un proxy externo distinto podría aplicar otro límite; el413 tiene mensaje de respaldo, pero no puede reconfigurarlo.
3. No se validaron rendimiento/concurrencia bajo carga de producción ni ejecución ARM. El calendario de validación con responsables sigue pendiente y no se atribuyen resultados a usuarios reales.
4. Se conservan las limitaciones ya documentadas de HSTS, actualización conservadora de formularios Admin, formato de Guía y campos de texto público. Esta entrega no cambia la política de `Salida.notas` ni clasifica información real.
5. El repositorio contiene cambios locales de ambas entregas pendientes de consolidación. No incluir datos privados ni evidencias temporales al preparar commits.

**No se modificaron datos, personas, permisos o programas operativos; no se aplicaron conciliaciones ni se publicó ningún programa real.** Sin dependencias, estilos, Oracle ni despliegue. API-01, COMP-01 y PERF-01 quedan corregidos para los escenarios verificados; PROD-01 queda corregido en el proyecto con verificación Linux pendiente. Esperar revisión del usuario antes de mejoras estéticas o ampliación de alcance. No supone aprobación de uso operativo ni de producción.
