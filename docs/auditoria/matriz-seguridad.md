# Matriz de rutas y permisos — 19/10/2026

Estado histórico de auditoría. La [corrección P0 posterior](../correcciones-p0-2026-10-19.md) filtra privados de Predicación y protege formularios Admin obsoletos; la matriz se repitió con657 peticiones sin exposiciones a perfiles negativos. Las descripciones de exposición siguientes documentan el defecto original.

Base de código: `7bc840f`. [170 patrones resueltos](rutas-http.md), incluidos Admin, aliases y assets de DEBUG. [Matriz ejecutada](matriz-ejecutada.md): 657 peticiones, nueve perfiles, exclusivamente fixtures en `cartelera_auditoria_20261019`. Un patrón dinámico no es una sola URL concreta. No se probaron todas las combinaciones posibles de IDs, filtros y cuerpos de cada patrón.

Perfiles: anónimo; autenticado sin permisos; lectura (`view_*`, sin privados y sin staff); editor Reuniones; editor Predicación; Consulta privada (solo dos permisos privados); Admin lectura (staff + view, sin privados); superusuario; conductor vinculado a una Persona activa. Los editores usan los grupos reales creados por `configurar_permisos`, pero exclusivamente sobre usuarios ficticios. Staff por sí solo no equivale a superusuario ni autoriza modelos.

## API y páginas

Los métodos de la tabla son las operaciones funcionales: DRF añade OPTIONS. HEAD no se presume para toda vista; el inventario conserva sus métodos declarados. Ninguna API funcional expone DELETE. En escrituras con sesión, CSRF es obligatorio; una respuesta 400 a un cuerpo vacío no prueba autorización para guardar un cuerpo válido.

| Endpoint | Métodos | Anónimo / lectura | Escritura | Privados y publicación | Pruebas existentes / faltantes |
|---|---|---|---|---|---|
| `/`, `/panel/`, aliases `.html` y `territorios/`, `territorios/index.html` | GET | HTML público; React oculta edición. `/panel/` 200 no concede acceso a datos | Ninguna | Datos mediante API; panel React exige staff | `test_produccion`, sonda; falta contrato de todos los aliases de referencia |
| `/assets/<path>` | Servicio de archivos, solo DEBUG | Público | Sin operación de negocio | Build Vite; en producción Nginx | Tests de producción; Nginx real no ejecutado |
| `/cuenta/ingresar/` | GET/POST, HEAD/OPTIONS de vista de acceso | Formulario público | Login Django + CSRF | Sesión compartida con API/Admin | `tests.py`, `test_produccion`; falta límite de intentos |
| `/cuenta/salir/` | POST/OPTIONS | GET 405 | Cierra sesión, CSRF | No elimina datos | Pruebas de sesión; falta matriz completa de logout |
| `/api/estado/` | GET | 200/503; sin autenticación ni consultas de sesión | — | Solo motor y disponibilidad, no credenciales | `tests.py`; sonda 200 |
| `/api/sesion/` | GET | Identidad de la propia sesión, cookie CSRF | — | Username/staff, no contactos | `tests.py`; falta prueba de política de caché compartida |
| `/api/comprobacion/` | GET/POST | Exige usuario activo staff | Staff, POST CSRF | Solo escribe su sesión, no dominio | `tests.py`; sonda perfiles y CSRF |
| `/api/permisos/` | GET | Autenticado; sin permisos devuelve capacidades falsas | — | No concede permisos; no-store | Sonda; falta contrato exhaustivo por capacidad |
| `/api/salidas/` | GET | Pública; excluye borrador | — | Fecha/hora/modalidad/nombres/lugar público/códigos/**notas públicas**/estado. Incluye cancelados | `test_cartelera`; marcador ficticio API/PDF. Falta acuerdo semántico por textos libres |
| `/api/salidas/pdf/` | GET | Pública; mismas fechas/estados | — | Nombres, lugar público, territorios y **notas públicas**; escape XML. Sin acceso/contactos privados | `test_cartelera.test_descarga_pdf_y_periodo_invalido`; extracción PDF ficticio en auditoría. Falta diseño/volumen multipágina amplio |
| `/api/borradores/` | GET | Autenticado + `predicacion.view_salida` | — | DTO público de salidas, estado borrador; no incluye secretos dedicados | `test_cartelera`; matriz perfiles |
| `/api/exhibidores/` | GET | Pública, sin borradores | — | Participantes, lugar público, notas; ocultación de página React no deshabilita API | `test_cartelera`; falta decisión de retirar API mientras se oculta sección |
| `/api/reuniones/`, `/api/reuniones/siguiente/` | GET | Pública; lista sin borradores; siguiente solo publicado futuro | — | Programa/partes/apoyo/notas públicas; jamás acceso virtual. Valida tipo/periodo | `test_cartelera`, `test_privacidad_reuniones`; matriz |
| `/api/limpieza/` | GET | Pública; sin borrador, periodo solapado | — | Grupo, semanas, notas públicas, estado | `test_cartelera`, `test_panel`; consulta y guardado ficticios |
| `/api/grupos/` | GET | Pública, grupos activos | — | Nombres de responsables/integrantes activos de la relación, no contactos | `test_cartelera`; falta definición de persona inactiva con relación aún activa |
| `/api/precursores/`, `/api/responsabilidades/` | GET | Públicas, registros activos | — | Nombre, función/tipo, fecha de referencia/notas de responsabilidad | `test_cartelera`, `test_panel`; recorridos ficticios. Textos deben revisarse antes de publicar |
| `/api/territorios/` | GET | Pública, territorios activos | — | Código, geometría/color, etiquetas/coordenadas manzanas; no teléfonos/restricciones/enlaces privados | `test_mapa`, `test_cartelera`; matriz y mapa real con fixture |
| `/api/territorios/actividad/` | GET | Autenticado + view territorio/salida/trabajoterritorial | — | Conteos publicados, fecha de último trabajo, días; campañas solo con view_campania | `test_mapa`; matriz. Falta prueba de carga con geometrías grandes |
| `/api/mi-ficha/` | GET | Autenticado + Persona activa vinculada a su sesión; sin vínculo 404 | — | Solo su teléfono/email; grupos, funciones y programas no borrador. No recibe ID de otra persona | `test_cartelera`; conductor ficticio 200 y otros 404 |
| `/api/salidas/<id>/telefonos/` | GET | Autenticado y **conductor asignado activo**, modalidad telefónica, publicado, **hoy Montevideo** | — | Solo números activos de territorios activos de esa salida; no-store. Privado/staff/superusuario no sustituyen la asignación | `test_telefonos`: día anterior/siguiente, modalidad, revocación y auxiliar; matriz confirma solo conductor de hoy 200 |
| `/api/privado/<conjunto>/<id>/` | GET | Autenticado + permiso privado por conjunto | — | Salidas/territorios/exhibidores: consultar_informacion_privada; reuniones: consultar_acceso_virtual. Borrador reunión/salida exige además view; exhibidor borrador no disponible. Territorio devuelve restricciones/trabajos privados | `test_cartelera`, `test_privacidad_reuniones`; matriz. Falta cobertura de filtrado por permisos separados de trabajos/campañas si se pretende esa política |
| `/api/personas/<id>/asignaciones/` | GET | View persona + view y add/change en fuente; partes exigen view_asignacion/view_parte, apoyo view_apoyo | — | Historial incluye borradores de áreas autorizadas, nombre/función/programa/estado, sin contactos/accesos. Pagina 25, máximo 366 días | `test_historial_asignaciones`; matriz. Falta carga a páginas altas |
| `/api/editores/reuniones/` | GET/POST | View reunión/parte/asignación/apoyo/persona para catálogo | POST: add de reunión/componentes y controles por operación | Catálogo/nombres y hasta 100 programas. Nuevo borrador explícito o publicación validada A02 | `test_editor_reuniones`, `test_puestos_requeridos`, C01; sonda de cargas y browser. Falta paginación del catálogo |
| `/api/editores/reuniones/<id>/` | GET/PUT | Mismos view; permite borradores | Change reunión y add/change de componentes; quitar exige permiso específico; retirar/cancelar exige retirar_programa. If-Match y transacción | Acceso virtual solo con permiso específico; omitir conserva, envío no autorizado 403. A02 bloquea NULL y requerido vacío. Publicado solo corrección explícita, sin retirada automática | Regresiones C01/A02 + tests editor; tres perfiles no autorizados con documento válido 403; autorizado 200; corrección inválida conserva publicado |
| `/api/editores/reuniones/previsualizar/` | POST | Sesión + view del editor; no persiste | No guarda; CSRF | DTO público, excluye campo privado y pendientes sin persona | Tests editor/C01; browser. Falta equivalencia visual completa por formato |
| `/api/editores/reuniones/guia/` | POST multipart | Sesión + view del editor | Add reunión/parte/asignación/apoyo; analiza sin guardar | PDF ≤10 MB/32 páginas, año validado, puestos NULL, no asigna personas | `test_importar_guia`, `reuniones/test_guia`; falta prueba proxy real y archivos hostiles de alto consumo |
| `/api/editores/predicacion/` | GET/POST | GET: view salida/persona/lugar/territorio | POST: change_salida, add para nuevas; quitar/retirar específicos. If-Match salvo previa | **GET devuelve todos los CAMPOS privados sin consultar permiso privado**. Publicar exige conductor, territorios y lugar presencial. Corrección/retirar/cancelar explícitos | `test_editor_predicacion` (2 casos amplios); auditoría confirma lectura de secreto con view. Falta política privada uniforme y pruebas de omisión segura |
| `/api/panel/` | GET | Sesión; lista tareas según view y staff o add/change | — | No entrega dominio por sí sola; usuario sin permisos recibe lista vacía | `test_panel`; matriz |
| `/api/panel/<tarea>/` | GET/POST | Sesión + view modelo; no staff requiere add/change; view catálogos relacionados | Add modelo, campos explícitos, validación Django. `?base` solo salida/reunión | Contactos/personas y campos privados dependen de la tarea; filtro privado específico solo para Reunion. DTO salidas contiene privados con acceso funcional. Publicación reunión A02; otros formularios según modelo | `test_panel` prueba crear/editar todas las tareas actuales aunque el nombre diga diecisiete; C01/A02. Falta separación privada equivalente para Salida |
| `/api/panel/<tarea>/<id>/` | PUT | Sesión, no lectura GET de registro por esta ruta | View+change y catálogos; If-Match, bloqueo por tablas del dominio | Reuniones/salidas publicadas se corrigen por editor integrado, no panel. No concede delete. Clasificar puesto exige change_reunion | `test_panel`, A02/C01; cargas vacías y conflictos. Falta carrera multiconexión de todas las tareas |

## Todas las tareas dinámicas de panel

18 tareas, no 17: campanias, salidas, exhibidores, reuniones, partes, asignaciones, apoyos, personas, grupos, integrantes, limpieza, precursores, responsabilidades, lugares, territorios, manzanas, trabajos y restricciones. Para cada una rigen los métodos/permisos anteriores. Sus campos y búsquedas permitidos están en `config/panel.py:41` (`MODULOS`). Búsqueda: ORM `icontains`, lista de campos fija, texto limitado a 150; no SQL concatenado con entrada del usuario. Paginación 50; **opciones de catálogos no paginadas**. Campaña opcional sin view_campania no ofrece opciones. No se pueden reasignar cuentas desde el panel de personas.

## Django Admin: todos los patrones por operación

El inventario detalla cada modelo registrado y su prefijo. Requiere `is_active && is_staff` para entrar; después permiso del modelo. Autocomplete también exige permiso del modelo relacionado; una petición sin app/model/field devuelve 403 incluso para superusuario, por lo que ese caso no certifica su comportamiento con parámetros válidos. CSRF protege POST; no hay autorización de negocio por ocultar un botón.

| Operación Admin | Métodos funcionales | Permiso y efecto | Reglas especiales / cobertura pendiente |
|---|---|---|---|
| índice, app_index, jsi18n | GET | Staff activo; índice filtra modelos | Sonda índice y tests; no es acceso universal a registros |
| login/logout/password_change/password_change_done | Vistas de autenticación: GET/POST según operación; logout POST | Cuenta propia y CSRF; Django estándar | No se intentó modificar contraseñas reales; falta matriz específica del cambio propio |
| `<app>/<modelo>/` | GET; POST para acciones | View o change; acciones según permisos del modelo | Sin delete de grupos funcionales. Superusuario estándar puede más. Falta auditoría exhaustiva de cada acción masiva |
| `add/` | GET/POST | Add; validación formularios y relaciones | Formularios reunión/salida aplican reglas de publicación; nuevas personas/cuentas no se crean operativamente en auditoría |
| `<id>/change/` | GET/POST | View para consultar; change para guardar | Reunión/Parte/Apoyo y Salida restringen publicados; reunión privado C01; Salida no oculta privados al lector; Persona vincula cuenta solo con auth.change_user. Sin If-Match: pérdida de actualización reproducida |
| `<id>/delete/` | GET confirmación / POST eliminación | Delete; dependencias PROTECT y reglas por objeto | Reunión y salida no borran publicados; no se probó borrado real de ninguna historia operativa |
| `<id>/history/` | GET | View o change del modelo | Auditoría restringida. Cambios A02 anterior/nuevo; falta prueba exhaustiva de object_repr de todos los modelos |
| autocomplete | GET | Staff y view/change del catálogo consultado | TeléfonoAdmin limita queryset y FK a manzanas autorizadas por salida del día. Reunión bloquea filtros por acceso privado sin permiso |
| `<id>/` heredado | Redirección a change | No guarda por redirigir | Mismos permisos en destino |
| `auth/user/<id>/password/` | GET/POST | Permiso de cambio de usuario y CSRF; Django estándar | No se probó elevación completa de permisos por staff autorizado para administrar usuarios; requiere revisión de política de encargados |
| catch-all Admin | Redirección/404 | No crea operaciones de dominio | Evita considerar todo prefijo admin como válido |

Modelos: auth.User/Group; congregacion.Persona/Grupo/Precursor (Integrante como inline); reuniones.Reunion/Parte/Apoyo (Asignacion inline); predicacion.Lugar/Territorio/Manzana/TelefonoManzana/Salida/TurnoExhibidor/TrabajoTerritorial/Campania/RestriccionVisita; organizacion.Limpieza/Responsabilidad. No se inventaron rutas independientes para modelos solo inline.

## Resultados que requieren especial atención

El anónimo no recibió marcadores de contacto, acceso ni teléfono restringido en las rutas públicas ensayadas. El lector general sí recibió el acceso privado de Salida por el editor semanal. Staff+view lo recibió además por panel y Admin, sin el permiso privado; no obtuvo el de Reunion. No se cambiaron permisos para corregirlo. La decisión y corrección propuesta están en el informe principal.

CSRF: para un editor con permisos se comprobó 403 sin token y 400 de validación con token, evitando confundir falta de permisos con protección CSRF. Escritura de reunión con documento válido: autenticado sin permisos, lectura y editor de otro módulo 403; editor Reuniones 200. El resto de combinaciones de escritura se cubre de manera parcial por suite y cuerpos inválidos; no se afirma cobertura exhaustiva.
