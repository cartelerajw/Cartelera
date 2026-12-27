# API mínima — Etapa 2

Actualización 04/12/2026: las vistas previas autenticadas de reuniones y Predicación conservan su DTO y añaden `revision_publicacion: {bloqueos, avisos}`. Cada elemento lleva `mensaje`; los bloqueos localizables indican `actividad`/`puesto` o `salida`, con índices desde cero. Se calculan sin persistencia mediante validadores/serializers del servidor. No constituyen autorización ni garantía de publicación: las escrituras finales conservan permisos, validación transaccional e If-Match. No se modifica la API anónima.

Estos endpoints se conservan. La API funcional de Etapa 3 se resume al final del documento.

Las rutas terminan en /. Django REST Framework devuelve JSON. La autenticación de API usa exclusivamente SessionAuthentication. La comprobación pública de estado no autentica: puede informar una caída de PostgreSQL sin intentar leer una sesión de esa misma base.

## Endpoints

| Método y ruta | Acceso | Resultado |
|---|---|---|
| GET /api/estado/ | Público | Comprueba Django y ejecuta SELECT 1 en PostgreSQL. HTTP 200 si responde; 503 si la base falla. |
| GET /api/sesion/ | Público | Estado de la sesión actual y cookie CSRF. No crea usuarios. |
| GET /api/comprobacion/ | Personal administrativo (is_staff) | Comprueba el acceso y devuelve la fecha de la última escritura de comprobación, si existe. |
| POST /api/comprobacion/ | Personal administrativo + CSRF | Guarda una fecha en su sesión PostgreSQL. No modifica datos de la congregación. |

El 503 de estado no significa que React o Django hayan fallado: el cuerpo identifica que PostgreSQL no respondió. No se devuelve el detalle interno de la conexión.

Ejemplo de sesión anónima:

```json
{"autenticado": false, "usuario": null}
```

La respuesta autenticada devuelve únicamente nombre de usuario y condición is_staff; nunca contraseñas ni datos de otras personas.

## Acceso estándar de Django

| Método y ruta | Función |
|---|---|
| GET /cuenta/ingresar/ | Formulario servido por LoginView. |
| POST /cuenta/ingresar/ | Login estándar, protegido por CSRF incluso siendo anónimo. |
| POST /cuenta/salir/ | LogoutView, invalidación de la sesión y redirección al inicio. |
| /admin/ | Django Admin; exige usuario activo y acceso administrativo. |

Un GET al logout devuelve 405. No hay JWT, endpoint de emisión de tokens, registro público ni almacenamiento de credenciales en el navegador.

## Sesión y CSRF

- La sesión se almacena en PostgreSQL; sessionid es una cookie HttpOnly y SameSite=Lax.
- En producción, sessionid y csrftoken usan Secure. En desarrollo HTTP requieren DEBUG=True.
- /api/sesion/ garantiza la cookie csrftoken.
- El cliente lee la cookie CSRF para su formulario de logout y el encabezado X-CSRFToken del POST de comprobación.
- La cookie CSRF puede leerse desde JavaScript; la cookie de sesión no.
- Login, logout y escrituras se protegen con los mecanismos estándar de Django/DRF.
- Después de iniciar sesión, usar el token actual: Django lo rota.
- Vite conserva Host/Origin y se permiten explícitamente los orígenes locales de desarrollo.

DRF con sesiones devuelve 403 tanto para falta de sesión como para falta de permisos o error CSRF. El frontend muestra un mensaje general; las pruebas distinguen las causas.

Los permisos globales de API son IsAuthenticated. Solo estado y sesión declaran AllowAny; comprobación exige IsAdminUser. No se utiliza la visibilidad de botones React como autorización.

Fuentes técnicas: [sesiones en DRF](https://www.django-rest-framework.org/api-guide/authentication/#sessionauthentication), [autenticación estándar de Django](https://docs.djangoproject.com/en/5.2/topics/auth/default/) y [CSRF](https://docs.djangoproject.com/en/5.2/howto/csrf/).

## API funcional de Etapa 3

Estas rutas de consulta conservan solo GET. Las escrituras del panel usan rutas separadas y los mismos permisos/formularios Django que Admin.

| Ruta | Acceso y contenido |
|---|---|
| /api/salidas/, /api/exhibidores/, /api/reuniones/, /api/limpieza/ | Público; programas publicados/cancelados en el periodo. |
| /api/editores/exhibidores/ | GET de seguimiento de turnos publicados del período. Requiere consultar y cambiar turnos y consultar personas y lugares. |
| /api/editores/exhibidores/ID/ | PUT con versión en If-Match y CSRF. Mismos permisos de coordinación. |
| /api/panel/congregaciones/ | GET y POST de procedencias de la sede. PUT por ID con If-Match. Permisos equivalentes a consultar, crear o cambiar personas en el panel. |
| /api/panel/personas/ | GET acepta `congregacion=local`, `todas` (por defecto en la API) o el ID del directorio. POST y PUT admiten `procedencia` (vacía para la propia). Los campos de coordinación de exhibidores requieren además sus permisos de edición. |
| /api/editores/exhibidores/contactos/ | GET y PUT de contactos privados. Requiere además modificar personas. La congregación es de lectura y se actualiza en Personas. PUT con If-Match y CSRF. Ver [guía de Exhibidores](exhibidores.md). |
| /api/grupos/, /api/precursores/, /api/responsabilidades/ | Público; registros actuales, sin contactos privados. |
| /api/territorios/ | Público; códigos, límites, color y puntos de manzanas. No devuelve direcciones/restricciones/documentos. |
| /api/salidas/pdf/ | PDF público descargable de todas las salidas del periodo. |
| /api/reuniones/siguiente/ | Fecha de la próxima reunión publicada, sin canceladas; null si no hay. |
| /api/borradores/ | Sesión + permiso predicacion.view_salida. No basta is_staff. |
| /api/permisos/ | Sesión; capacidades para mostrar controles. El servidor vuelve a comprobar permisos en cada consulta protegida. |
| /api/mi-ficha/ | Sesión y persona activa vinculada a esa cuenta; datos y asignaciones propias. No acepta otra identidad desde parámetros. |
| /api/privado/salidas/ID/, /api/privado/exhibidores/ID/, /api/privado/territorios/ID/ | Sesión + predicacion.consultar_informacion_privada. Borradores de salidas exigen además view_salida. |
| /api/privado/reuniones/ID/ | Sesión + reuniones.consultar_acceso_virtual. Borradores exigen además view_reunion. |

Las listas devuelven `{total, pagina, hay_mas, resultados}`, de 50 en 50. `pagina` empieza en 1. Los programas reciben `desde`/`hasta` ISO, con máximo 366 días. Por defecto: hoy en Montevideo hasta 42 días después. Limpieza incluye periodos solapados. Reuniones y siguiente reunión aceptan `tipo=entre_semana|publica|especial`. Un parámetro inválido devuelve 400. Los datos privados/ficha incluyen Cache-Control no-store.

## Edición desde el panel

- GET `/api/panel/`: tareas disponibles y capacidades crear/editar según permisos.
- GET `/api/panel/TAREA/`: campos explícitos, valores iniciales, opciones autorizadas y registros; `buscar` y `pagina`, 50 por página.
- POST `/api/panel/TAREA/`: crear mediante formulario Django; JSON de campos, sesión y CSRF.
- PUT `/api/panel/TAREA/ID/`: editar con los mismos controles; exige `If-Match` con la versión entregada al leer el registro. Conflicto: 409.

Además de sesión se exige is_staff y view del modelo, add/change para escribir, y view de los catálogos relacionados. No se habilita DELETE. Los campos no permitidos se rechazan; usuario de ficha, cuentas y permisos no se editan por esta API. Respuestas no-store. Errores de formulario: 400 con `{errores: {campo: [mensajes]}}`. Historial en LogEntry estándar de Django.

Ver [panel](panel-de-trabajo.md) para tareas y uso. Las API públicas conservan campos limitados y no permiten escritura.

POST de reuniones/salidas admite `?base=ID`: crea un nuevo borrador para otra fecha. Reuniones exige además view/add_parte y reutiliza las partes del mismo tipo de reunión en una transacción, sin copiar asignaciones/apoyo. No modifica el programa base. Los datos del encabezado proceden del formulario validado, no se copian secretos automáticamente. La respuesta de tareas incluye `reutilizar` para mostrar el botón según permisos.

# Vistas operativas del mapa — 13/10/2026

Actualización P0 del19/10: los campos privados de Predicación se filtran también en editor semanal, panel y Admin. Ver [correcciones de privacidad y concurrencia](correcciones-p0-2026-10-19.md). El GET semanal devuelve `puede_privado`; sin permiso omite los campos privados. Su envío explícito sin autorización da403; omitirlos conserva valores. La versión opaca cubre los cambios ocultos y conserva If-Match. Los teléfonos por manzana mantienen su autorización independiente por conductor/día.

`GET /api/territorios/actividad/?desde=AAAA-MM-DD&hasta=AAAA-MM-DD`: personal con view_territorio, view_salida y view_trabajoterritorial. Fechas inclusivas y periodo máximo 366 días; respuesta no-store. Devuelve fecha de referencia y por ID de territorio activo: salidas_publicadas, ultimo_trabajo y dias_sin_registro. Excluye salidas borrador/canceladas, fechas de trabajo futuras y campos personales/privados. No modifica el catálogo público. `/api/permisos/` añade mapa_actividad para presentar las opciones; el servidor siempre vuelve a verificar permisos. Detalles en [mapa-territorios.md](mapa-territorios.md).


### Historial para editores

`GET /api/personas/<id>/asignaciones/?desde=2026-10-01&hasta=2026-10-31&pagina=1`: sesión, consulta de personas y edición/consulta de la fuente; cada área se restringe independientemente. Máximo 366 días; página de 25 registros. Devuelve persona, áreas autorizadas, periodo, total, página, hay_mas y resultados con fecha, hora, programa, actividad, función y estado. No devuelve contactos ni accesos privados; respuesta no-store. No es una consulta pública ni un registro de realización.

### Acceso virtual de reuniones — C01, 18/10/2026

**Excepción autorizada el 21/11/2026:** el propietario decidió hacer público Zoom de Reunión Pública. Sus respuestas y vista previa incorporan `zoom_publico` con `enlace`, `id_reunion` y `contrasena`, únicamente si `acceso_virtual` contiene un enlace HTTPS de Zoom válido. No se devuelve el campo completo, notas adjuntas o parámetros ajenos al acceso; para entre semana/especial es `null`. La lectura pública del programa conserva su filtro de borradores. La consulta del texto completo y su edición mantienen los permisos descritos debajo. Ver [formatos y política actual](preparacion-operativa/17-formatos-publica-apoyo-mapa.md).

`Reunion.acceso_virtual` solo se devuelve con `reuniones.consultar_acceso_virtual`; staff/editor/lectura del modelo no bastan. El catálogo del editor devuelve `puede_acceso_virtual` para presentar el control. Sin permiso, el campo se omite de documentos, formularios, iniciales y registros, no se envía vacío. Las respuestas públicas y vistas previas siempre lo excluyen.

En POST/PUT el campo es opcional: omitirlo conserva el existente (o el vacío predeterminado en un alta). Enviarlo explícitamente sin permiso devuelve 403, incluso vacío o idéntico. Tener el permiso privado no concede permisos de creación/cambio de reuniones ni de sus componentes. Se aplica también a creación desde una base, panel y Django Admin. Las versiones opacas siguen detectando cambios privados concurrentes sin devolver el secreto. Consultar el [informe de correcciones](estabilizacion-vida-y-ministerio.md) para matriz de rutas, auditoría y filtros Admin.

### Puestos requeridos — A02, 18/10/2026

Los puestos del documento integrado de reuniones incluyen `requerido: true | false | null`. En borrador se permiten los tres estados y participantes pendientes. Publicar o corregir un programa exige participante en los puestos con `requerido: true`. Los puestos con `false` o `null` pueden quedar vacíos, sujetos al resto de validaciones. La regla compartida se aplica también al panel y Admin. El error identifica la actividad, el rol y el número de puesto.

En actualizaciones del editor integrado, omitir `requerido` conserva el valor existente. En puestos nuevos la omisión equivale a `null`, y enviarlo explícitamente elimina la clasificación. La versión del documento incluye este campo y exige `If-Match`. El panel administrativo representa su formulario nullable con opciones `unknown`/`true`/`false`. Cambiar el valor exige los permisos de edición existentes y registra anterior y nuevo en LogEntry. La Guía deja `null` y la copia conserva el valor del puesto sin copiar personas.
