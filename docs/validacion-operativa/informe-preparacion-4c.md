# Entrega 4C — preparación técnica del piloto

**20/10/2026, America/Montevideo** (los logs UTC de respaldo corresponden al21/10). 4B.1 aprobada por el usuario para los escenarios ejecutados. Preparación técnica autorizada y completada. **Convocatoria y sesión humana todavía no autorizadas ni realizadas.** Alcance del piloto: Vida y Ministerio y consulta pública.

## 1. Consolidación Git

Se revisaron los cambios y se añadieron rutas explícitas, sin `git add .`. Cinco commits locales, sin push:

| Commit | Contenido |
|---|---|
| `2848b17` | Documentación y herramientas de validación 4A/4B, guion, escenarios y fichas sin resultados humanos. |
| `4fca422` | AX03: errores accesibles y conservación de foco del panel. |
| `58d4e23` | DAT04: limpieza conservadora del PDF y tres regresiones. |
| `d4d841f` | PRINT05: notas breves junto al contenido impreso. |
| `c052d30` | Informe 4B.1, procedimiento propuesto de 4C, suite aislada e índices de continuidad. |

**Revisión exacta preservada y utilizada al preparar la base: `c052d30d12e42dc51690abc03e337e4a457beee4`.** Árbol limpio antes de preservar y restablecer. Esta entrega posterior añade únicamente documentación del piloto y continuidad; no cambia producto, modelos, permisos, esquema, dependencias o infraestructura.

Se revisaron archivos compartidos y patrones de secretos en los documentos/herramientas añadidos. Credenciales, sesiones, env, respaldos, evidencias, cachés y bases no se añadieron al índice. Los informes históricos conservan lo que era cierto en su fecha; sus referencias a «sin commits» o «4C no autorizada» no describen esta preparación posterior. `git diff --check` sin errores; advertencias de conversión LF/CRLF no implicaron una normalización general.

El informe, guion, ficha y actualizaciones de continuidad de esta preparación se consolidan en un commit documental adicional. La revisión final y el estado limpio se registran en `4c-preparacion/revision-final.txt` y `git-final.txt`, privados. No hay nuevos cambios funcionales después de los cinco commits anteriores.

## 2. Preservación y procedencia

Servidor UAT identificado por comando y escucha127.0.0.2:18001 y detenido antes de preservar. No se detuvieron procesos ajenos. Carpeta nueva privada, sin sobreescrituras: `datos-locales/validacion-operativa/4c-preparacion/`, ACL David/SYSTEM.

Conservados: directorios de evidencias 4B y 4B.1, capturas 4B.1, configuración/credenciales/inventario anteriores y estado/revisión Git. Los archivos históricos originales también permanecen. Se generó un respaldo **nuevo**, no se reutilizó el de 4B.1:

| Respaldo previo al reset | Valor |
|---|---|
| Archivo privado | `4c-preparacion/uat-preservado-antes-4c.dump` |
| Formato/tamaño | PostgreSQL custom;126.912 bytes |
| SHA256 | `892e1664f035ad74fa165fa7ae23b25cffa159863a946e77158cca8882b4e242` |
| Origen | `cartelera_validacion_operativa` / `cartelera_validacion` |
| Catálogo comprobado | Reuniones, partes/asignaciones, salidas, usuarios, auditoría y demás tablas esperadas. |

Procedencia: UAT nació de la semilla sintética, seguida solo de pruebas técnicas registradas; ocho identidades marcadas Persona FICTICIA UAT y14 cuentas ficticias. Se verificaron nombres y campos de identidad de las cuentas, sin cuentas personales. Los contenidos de la Guía son la referencia pública proporcionada, no una importación de personas operativas. No se abrió conexión a una base operativa ni se copió su información. La comprobación se apoya en esa procedencia e identidades verificadas; no se afirma un detector universal de información personal en todo texto libre.

## 3. Restauración completa verificada antes del restablecimiento

Destino exclusivo nuevo: **`cartelera_restauracion_4c_20261020`**, propietario/usuario `cartelera_validacion`. Se comprobó que no existía y se creó desde mantenimiento `postgres`, sin conceder privilegios adicionales al rol. Nunca se utilizó una base operativa como destino.

Se ejecutó `pg_restore` contra ese nombre literal, con salida ante error y una sola transacción. Se omitió reasignar propietarios: los objetos quedan en el mismo rol mínimo que en origen. Resultado **aprobado**:

| Verificación | Resultado |
|---|---|
| Tablas públicas completas | **33/33**: mismos conteos y hashes de todas las filas, incluidas sesiones/auth, auditoría, migraciones y relaciones M2M. |
| Secuencias | **32/32**: mismo último valor y estado `is_called`. |
| Restricciones | **100/100**: mismas definiciones y estados validados. |
| Índices | Definiciones idénticas. |
| Integridad referencial | **39 claves foráneas** comprobadas directamente sin registros huérfanos. |
| Error de restauración | Ninguno; transacción completa. |

Evidencia: `restauracion-verificada.json`, `restauracion.log`, `respaldo-catalogo.txt` y `estado-antes-hashes.json`, privados. Esta vez se restauraron y compararon datos: el resultado no se limita a listar el catálogo. La base de restauración **se conserva**, sin servidor HTTP y sin eliminarla. Las claves restauradas son las anteriores del entorno ficticio; no reutilizarlas para entrar al piloto.

## 4. Puerta condicional y restablecimiento

Antes de ejecutar se verificaron explícitamente: nombre `cartelera_validacion_operativa`, usuario y propietario `cartelera_validacion`, **cero sesiones PostgreSQL activas**, restauración aprobada, SHA256 del respaldo sin cambios y evidencias preservadas. Resultado en `puerta-restablecimiento.json`.

Solo después se ejecutó el procedimiento existente autorizado:

```powershell
backend/.venv/Scripts/python.exe docs/validacion-operativa/herramientas/entorno.py restablecer --confirmar cartelera_validacion_operativa
```

No se interpretó una diferencia de conteos como motivo de reset. El procedimiento vació únicamente UAT y volvió a sembrar permisos y controles. **No se crearon usuarios reales.** Las14 contraseñas ficticias fueron regeneradas; se comprobó que todas las anteriores son distintas y rechazadas por los nuevos hashes. Las sesiones anteriores quedaron invalidadas. No se muestran claves ni cookies en este informe.

## 5. Estado inicial y aislamiento comprobados

| Elemento | Línea base preparada |
|---|---|
| Host único del servidor | `http://127.0.0.2:18001/`, exclusivamente loopback. Sin LAN/Internet. |
| PostgreSQL UAT | `cartelera_validacion_operativa`, rol y propietario `cartelera_validacion`; sin SUPERUSER, CREATEDB, CREATEROLE ni membresías. |
| Aviso y correo | ENTORNO DE VALIDACIÓN — DATOS FICTICIOS en HTML; correo dummy. |
| Fecha D de la semilla | **20/10/2026, America/Montevideo**. No se altera el reloj. |
| Personas / cuentas / grupos / integrantes | **8 /14 /2 /4**. Una persona inactiva. |
| Reuniones / actividades / puestos / apoyo | **6 /27 /54 /6**. Por cada tipo, un borrador, un publicado ficticio y un cancelado. |
| Clasificación de puestos |36 necesarios,9 opcionales,9 Por definir;27 puestos sin persona. No son reglas de la Guía ni trabajo real pendiente. |
| Salidas y controles restantes |5 salidas;2 lugares,2 territorios,3 manzanas,2 teléfonos ficticios,1 campaña,1 trabajo y1 restricción. |
| Organización |2 limpiezas,2 responsabilidades y2 precursores. Fuera del piloto. |
| Sesiones al cerrar comprobaciones | **0**. Login técnico cerrado; no se entrega un navegador autenticado anterior al responsable. |
| Programa del piloto | No existe; semana9–15/11/2026 libre. No se preejecutó la tarea humana. |

Se ejecutó la comprobación existente de semilla:10 entradas HTML con aviso,7 APIs públicas sin marcadores privados,14 logins ficticios con permisos esperados y consulta de teléfonos por día/modalidad/conductor. Los403 esperados son resultados de denegación, no errores de preparación. Su etiqueta histórica «Solo4A» describe el alcance de esa herramienta; este uso es la verificación de preparación4C, no una sesión humana.

Además, HTTP real sobre el servidor recién arrancado:

- Login con `uat_reuniones_a` aprobado; editor sin permiso privado recibe documento sin acceso virtual.
- POST de vista previa con token inválido → **403**; origen inválido con token válido → **403**; token y origen correctos → **200**, sin guardar programa.
- Cookie `csrftoken` y sesión `cartelera_uat_session`, ambas del host127.0.0.2; sesión HttpOnly. CSRF/permisos activos.
- Consulta anónima sin borradores ni marcadores privados; logout técnico200.

`verificacion-semilla.log`, `http-csrf.json` y `estado-inicial-4c.json` contienen resultados. Las únicas escrituras de comprobación posteriores a la siembra son autenticación/sesión; no hay preparación, corrección o publicación de programas por el agente. No se repitieron las167 pruebas del producto porque no se modificó código después de4B.1; siguen siendo evidencia de esa revisión, no resultados nuevos de este piloto.

Se archivó también `semilla-lista-4c.dump` (113.165 bytes), SHA256 `171d9171c941e6c448fc5da84c1565ad9cc5e554621dd793b74cc5d49141da69`, con cero sesiones y sin programa piloto. Su metadato es `respaldo-semilla.json`. Este segundo archivo congela la línea base: **el ensayo completo de restauración informado arriba se hizo con el respaldo histórico anterior al reset**, no con este archivo adicional. No se restauró de nuevo sobre UAT.

## 6. Material listo para revisión

- [Guion específico del piloto](piloto-4c.md):12 tareas con objetivo, estado inicial, perfil, consigna, esperado, criterio y observación; importación, A02, apoyo, borrador/reapertura, vista previa, publicación ficticia, corrección y consulta.
- [Ficha vacía de observación](observacion-piloto-4c.md): tiempos sin máximo de aceptación, ayudas, errores, autonomía, opinión, accesibilidad y decisión. **Sin resultados humanos completados.**
- Perfiles: `uat_reuniones_a`, visitante sin sesión y coordinador de consulta privada `uat_privado` solo para control técnico. No hace falta Django Admin ni superusuario para las tareas del responsable.
- Guía disponible: `mwb_S_202611.pdf`,1.182.329 bytes; SHA256 `900859a7801085f21ce4aab6941ee9291e8aff86462a6a2dcc83ad7b9ebfed89`. Importación humana aún no realizada. Fecha propuesta10/11/2026,19:30.
- Teclado, foco, zoom nativo200%, lector e impresión física: instrucciones preparadas, **no ejecutadas por humanos**. Móvil físico no habilitado; alternativas condicionales y sus límites en el guion, sin configurarlas.

## 7. Riesgos y recomendación

**Preparación técnica suficiente para revisar y autorizar un piloto local de Vida y Ministerio y consulta pública.** No equivale a autorizar su ejecución ni a aprobar el uso operativo.

Pendientes:

1. Aprobar guion y acordar responsable/facilitador/coordinador, fecha y dispositivo. No se convocó a nadie.
2. Elegir cómo evaluar un teléfono físico sin ampliar red por iniciativa del agente. La ventana390×844 es simulación. No considerar aprobado móvil real por esa simulación.
3. Asegurar disponibilidad del lector/operador e impresora antes de sus subcasos; si faltan, marcar pendientes. No hay aceptación anticipada de accesibilidad o papel.
4. Antes de la sesión, comprobar que UAT sigue sin cambios y registrar que D corresponde a la semilla del20/10, incluso si el piloto se realiza otro día. No ejecutar otro reset automático; este permiso cubrió la preparación concreta realizada.
5. Mantener privados respaldos, credenciales y estados. La base restaurada contiene el historial técnico conservado, no es un segundo entorno de edición humana.
6. El mensaje de red con «Failed to fetch», extracción ambigua y límites de impresión siguen documentados, sin nuevas correcciones aquí. Producción, Oracle, copia externa y PROD-01 permanecen fuera de alcance.

Se recomienda continuar **solo tras revisión y autorización expresa de la sesión**. No hubo convocatoria, sesión humana, conciliación, datos operativos, despliegue ni push.
