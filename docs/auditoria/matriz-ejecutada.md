# Resultados de la matriz aislada

657 peticiones sobre fixtures de auditoría; nueve perfiles. No es una prueba exhaustiva de todas las cargas posibles.

| Ruta GET de prueba | anonimo | sin_permisos | lectura | editor_reuniones | editor_predicacion | privado | admin_lectura | superusuario | conductor |
|---|---|---|---|---|---|---|---|---|---|
| `/` | 200 | 200 | 200 | 200 | 200 | 200 | 200 | 200 | 200 |
| `/panel/` | 200 | 200 | 200 | 200 | 200 | 200 | 200 | 200 | 200 |
| `/api/estado/` | 200 | 200 | 200 | 200 | 200 | 200 | 200 | 200 | 200 |
| `/api/sesion/` | 200 | 200 | 200 | 200 | 200 | 200 | 200 | 200 | 200 |
| `/api/comprobacion/` | 403 | 403 | 403 | 403 | 403 | 403 | 200 | 200 | 403 |
| `/api/permisos/` | 403 | 200 | 200 | 200 | 200 | 200 | 200 | 200 | 200 |
| `/api/mi-ficha/` | 403 | 404 | 404 | 404 | 404 | 404 | 404 | 404 | 200 |
| `/cuenta/ingresar/` | 200 | 200 | 200 | 200 | 200 | 200 | 200 | 200 | 200 |
| `/cuenta/salir/` | 405 | 405 | 405 | 405 | 405 | 405 | 405 | 405 | 405 |
| `/admin/` | 302 | 302 | 302 | 302 | 302 | 302 | 200 | 200 | 302 |
| `/admin/autocomplete/` | 302 | 302 | 302 | 302 | 302 | 302 | 403 | 403 | 302 |
| `/api/panel/` | 403 | 200 | 200 | 200 | 200 | 200 | 200 | 200 | 200 |
| `/api/editores/reuniones/` | 403 | 403 | 200 | 200 | 403 | 403 | 200 | 200 | 403 |
| `/api/editores/reuniones/guia/` | 403 | 405 | 405 | 405 | 405 | 405 | 405 | 405 | 405 |
| `/api/editores/reuniones/previsualizar/` | 403 | 405 | 405 | 405 | 405 | 405 | 405 | 405 | 405 |
| `/api/editores/reuniones/1/` | 403 | 403 | 200 | 200 | 403 | 403 | 200 | 200 | 403 |
| `/api/editores/reuniones/2/` | 403 | 403 | 200 | 200 | 403 | 403 | 200 | 200 | 403 |
| `/api/personas/1/asignaciones/?desde=2026-10-18&hasta=2026-10-25` | 403 | 403 | 403 | 200 | 200 | 403 | 403 | 200 | 403 |
| `/api/editores/predicacion/?desde=2026-10-19&hasta=2026-10-25` | 403 | 403 | 200 | 403 | 200 | 403 | 200 | 200 | 403 |
| `/api/salidas/?desde=2026-10-18&hasta=2026-10-25` | 200 | 200 | 200 | 200 | 200 | 200 | 200 | 200 | 200 |
| `/api/salidas/pdf/?desde=2026-10-18&hasta=2026-10-25` | 200 | 200 | 200 | 200 | 200 | 200 | 200 | 200 | 200 |
| `/api/borradores/?desde=2026-10-18&hasta=2026-10-25` | 403 | 403 | 200 | 403 | 200 | 403 | 200 | 200 | 403 |
| `/api/exhibidores/?desde=2026-10-18&hasta=2026-10-25` | 200 | 200 | 200 | 200 | 200 | 200 | 200 | 200 | 200 |
| `/api/reuniones/?desde=2026-10-18&hasta=2026-10-25` | 200 | 200 | 200 | 200 | 200 | 200 | 200 | 200 | 200 |
| `/api/reuniones/siguiente/?desde=2026-10-18&hasta=2026-10-25` | 200 | 200 | 200 | 200 | 200 | 200 | 200 | 200 | 200 |
| `/api/limpieza/?desde=2026-10-18&hasta=2026-10-25` | 200 | 200 | 200 | 200 | 200 | 200 | 200 | 200 | 200 |
| `/api/grupos/?desde=2026-10-18&hasta=2026-10-25` | 200 | 200 | 200 | 200 | 200 | 200 | 200 | 200 | 200 |
| `/api/precursores/?desde=2026-10-18&hasta=2026-10-25` | 200 | 200 | 200 | 200 | 200 | 200 | 200 | 200 | 200 |
| `/api/responsabilidades/?desde=2026-10-18&hasta=2026-10-25` | 200 | 200 | 200 | 200 | 200 | 200 | 200 | 200 | 200 |
| `/api/territorios/?desde=2026-10-18&hasta=2026-10-25` | 200 | 200 | 200 | 200 | 200 | 200 | 200 | 200 | 200 |
| `/api/territorios/actividad/?desde=2026-10-18&hasta=2026-10-25` | 403 | 403 | 200 | 403 | 200 | 403 | 200 | 200 | 403 |
| `/api/salidas/1/telefonos/` | 403 | 403 | 403 | 403 | 403 | 403 | 403 | 403 | 403 |
| `/api/salidas/2/telefonos/` | 403 | 403 | 403 | 403 | 403 | 403 | 403 | 403 | 200 |
| `/api/salidas/3/telefonos/` | 403 | 403 | 403 | 403 | 403 | 403 | 403 | 403 | 403 |
| `/api/privado/reuniones/1/` | 403 | 403 | 403 | 403 | 403 | 404 | 403 | 200 | 403 |
| `/api/privado/reuniones/2/` | 403 | 403 | 403 | 403 | 403 | 200 | 403 | 200 | 403 |
| `/api/privado/salidas/1/` | 403 | 403 | 403 | 403 | 403 | 404 | 403 | 200 | 403 |
| `/api/privado/salidas/2/` | 403 | 403 | 403 | 403 | 403 | 200 | 403 | 200 | 403 |
| `/api/privado/territorios/1/` | 403 | 403 | 403 | 403 | 403 | 200 | 403 | 200 | 403 |
| `/api/panel/campanias/?buscar=FICTICIO&pagina=1` | 403 | 403 | 403 | 403 | 200 | 403 | 200 | 200 | 403 |
| `/api/panel/salidas/?buscar=FICTICIO&pagina=1` | 403 | 403 | 403 | 403 | 200 | 403 | 200 | 200 | 403 |
| `/api/panel/exhibidores/?buscar=FICTICIO&pagina=1` | 403 | 403 | 403 | 403 | 200 | 403 | 200 | 200 | 403 |
| `/api/panel/reuniones/?buscar=FICTICIO&pagina=1` | 403 | 403 | 403 | 200 | 403 | 403 | 200 | 200 | 403 |
| `/api/panel/partes/?buscar=FICTICIO&pagina=1` | 403 | 403 | 403 | 200 | 403 | 403 | 200 | 200 | 403 |
| `/api/panel/asignaciones/?buscar=FICTICIO&pagina=1` | 403 | 403 | 403 | 200 | 403 | 403 | 200 | 200 | 403 |
| `/api/panel/apoyos/?buscar=FICTICIO&pagina=1` | 403 | 403 | 403 | 200 | 403 | 403 | 200 | 200 | 403 |
| `/api/panel/personas/?buscar=FICTICIO&pagina=1` | 403 | 403 | 403 | 403 | 403 | 403 | 200 | 200 | 403 |
| `/api/panel/grupos/?buscar=FICTICIO&pagina=1` | 403 | 403 | 403 | 403 | 403 | 403 | 200 | 200 | 403 |
| `/api/panel/integrantes/?buscar=FICTICIO&pagina=1` | 403 | 403 | 403 | 403 | 403 | 403 | 200 | 200 | 403 |
| `/api/panel/limpieza/?buscar=FICTICIO&pagina=1` | 403 | 403 | 403 | 403 | 403 | 403 | 200 | 200 | 403 |
| `/api/panel/precursores/?buscar=FICTICIO&pagina=1` | 403 | 403 | 403 | 403 | 403 | 403 | 200 | 200 | 403 |
| `/api/panel/responsabilidades/?buscar=FICTICIO&pagina=1` | 403 | 403 | 403 | 403 | 403 | 403 | 200 | 200 | 403 |
| `/api/panel/lugares/?buscar=FICTICIO&pagina=1` | 403 | 403 | 403 | 403 | 403 | 403 | 200 | 200 | 403 |
| `/api/panel/territorios/?buscar=FICTICIO&pagina=1` | 403 | 403 | 403 | 403 | 403 | 403 | 200 | 200 | 403 |
| `/api/panel/manzanas/?buscar=FICTICIO&pagina=1` | 403 | 403 | 403 | 403 | 403 | 403 | 200 | 200 | 403 |
| `/api/panel/trabajos/?buscar=FICTICIO&pagina=1` | 403 | 403 | 403 | 403 | 200 | 403 | 200 | 200 | 403 |
| `/api/panel/restricciones/?buscar=FICTICIO&pagina=1` | 403 | 403 | 403 | 403 | 200 | 403 | 200 | 200 | 403 |
| `/api/panel/reuniones/1/` | 403 | 405 | 405 | 405 | 405 | 405 | 405 | 405 | 405 |
| `/api/panel/salidas/1/` | 403 | 405 | 405 | 405 | 405 | 405 | 405 | 405 | 405 |
| `/api/panel/personas/1/` | 403 | 405 | 405 | 405 | 405 | 405 | 405 | 405 | 405 |
| `/admin/reuniones/reunion/1/change/` | 302 | 302 | 302 | 302 | 302 | 302 | 200 | 200 | 302 |
| `/admin/reuniones/reunion/2/change/` | 302 | 302 | 302 | 302 | 302 | 302 | 200 | 200 | 302 |
| `/admin/predicacion/salida/1/change/` | 302 | 302 | 302 | 302 | 302 | 302 | 200 | 200 | 302 |
| `/admin/predicacion/telefonomanzana/1/change/` | 302 | 302 | 302 | 302 | 302 | 302 | 302 | 302 | 302 |
| `/admin/congregacion/persona/1/change/` | 302 | 302 | 302 | 302 | 302 | 302 | 200 | 200 | 302 |

## Escrituras con carga vacía

403 deniega;400 valida y rechaza;409 rechaza versión;405 método no permitido. Un400/409 no demuestra una escritura exitosa autorizada. Las sondas válidas y la suite cubren casos concretos adicionales.

| Método y ruta | anonimo | sin_permisos | lectura | editor_reuniones | editor_predicacion | privado | admin_lectura | superusuario | conductor |
|---|---|---|---|---|---|---|---|---|---|
| `POST /api/editores/reuniones/` | 403 | 403 | 400 | 400 | 403 | 403 | 400 | 400 | 403 |
| `PUT /api/editores/reuniones/1/` | 403 | 403 | 409 | 409 | 403 | 403 | 409 | 409 | 403 |
| `POST /api/editores/reuniones/previsualizar/` | 403 | 403 | 400 | 400 | 403 | 403 | 400 | 400 | 403 |
| `POST /api/editores/reuniones/guia/` | 403 | 403 | 403 | 400 | 403 | 403 | 403 | 400 | 403 |
| `POST /api/editores/predicacion/?desde=2026-10-19&hasta=2026-10-25` | 403 | 403 | 400 | 403 | 400 | 403 | 400 | 400 | 403 |
| `POST /api/panel/personas/` | 403 | 403 | 403 | 403 | 403 | 403 | 403 | 400 | 403 |
| `PUT /api/panel/personas/1/` | 403 | 403 | 403 | 403 | 403 | 403 | 403 | 409 | 403 |
| `POST /api/comprobacion/` | 403 | 403 | 403 | 403 | 403 | 403 | 200 | 200 | 403 |
