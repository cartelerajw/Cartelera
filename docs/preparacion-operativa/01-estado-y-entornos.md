# Estado de partida y límites de autorización

**Actualización 20/11/2026:** hubo una autorización adicional y acotada para seis cambios de nombre y seis auditorías, completados y verificados; respaldo restaurado en una base nueva y pruebas ficticias en otra, sin usar UAT/`.4`/`.6`. Ver [resultado](13-ejecucion-seis-correcciones.md). La tabla y los límites de lectura que siguen corresponden al diagnóstico previo del 19/11, no a la ejecución posterior. Ningún otro cambio de datos quedó autorizado.

Se confirmó el checkout `C:\Users\David\Desktop\Cartelera`, rama `main`, HEAD inicial `136ed8b` y directorio limpio. Los diez commits del cierre permanecen intactos. Los nuevos commits de esta etapa se agregan después de esa referencia, sin reescribirlos ni hacer push.

Las herramientas y sus pruebas se consolidaron en el commit local `fb88b0e`. La documentación de esta entrega se consolida posteriormente. No cambian archivos de `backend/`, `frontend/` o `deploy/`; no hay dependencias ni migraciones nuevas.

La lectura operativa se autorizó expresamente en la conversación del 19/11/2026, después de identificar servidor/base/rol. La guarda también comprobó propietario, puerto y `transaction_read_only=on` antes de consultar datos de negocio. El servidor se identificó como PostgreSQL 16.15.

## Entornos comprobados

| Entorno | Base / dirección | Verificación realizada | Cambios |
|---|---|---|---|
| Carga operativa local | `cartelera`, rol/propietario `cartelera`, `127.0.0.1:5432` | Identidad, diagnóstico, relaciones, migraciones, plan de revisión | Ninguna escritura |
| Técnico anterior | `cartelera_admin_figma_20261101`, `.4:18004` | Identidad y propietario `cartelera_validacion`, sin migraciones pendientes, HTTP 200 | Ninguno |
| Técnico de cierre | `cartelera_cierre_20261118`, `.5:18005` | Conservado como entorno con ensayos acumulados; no se usó para medir datos reales | Ninguno |
| Aceptación | `cartelera_aceptacion_20261119`, `.6:18006` | HTTP 200; sin migraciones pendientes; 23 tablas de negocio iguales a su línea base | Solo consultas; sin login del agente |
| Suite aislada | `test_cartelera_cierre_20261118` | 13 pruebas de herramientas y rechazo de escritura bajo READ ONLY | Únicamente fixtures de pruebas |
| UAT | `cartelera_validacion_operativa`, `.2:18001` | Configuración/documentación como referencia; no se conectó su base ni se promovió código | Ninguno |

Aceptación tiene 14 cuentas ficticias, **una con último acceso y una sesión** en este corte. No se leyó el contenido de sesiones, contraseñas ni hashes. Esto es compatible con un acceso posterior a la preparación inicial; no se dedujeron tareas completadas, opiniones ni aceptación humana. No se restableció su semilla ni se forzó coincidencia de autenticación con el manifiesto inicial.

## Esquema operativo

La base operativa tiene pendiente `predicacion.0006_direccion_encuentro_publica`. Esa migración cambia etiquetas/ayuda, no columnas o datos. Se revisó su código y **no se aplicó**. Las consultas funcionaron sobre las columnas existentes. La autorización de diagnóstico no se utilizó como autorización de migración.

Los resultados del cierre técnico —174 Django, 28 frontend, 724 comprobaciones y restauración de 33 tablas— son evidencia del 18–19/11 anterior a esta preparación. No se repitieron ni se incrementaron artificialmente con las pruebas de herramientas. Ver [cierre técnico](../cierre-operativo/README.md).

## Evidencia privada y protección

Carpeta: `datos-locales/preparacion-operativa-20261119/`, ignorada por Git y con ACL para propietario local, SYSTEM y Administradores. Contiene preflight, diagnósticos versionados, planes, CSV y verificaciones. Las iteraciones anteriores se conservan; la referencia de entrega es `diagnostico-02`, `plan-actual-01` y `matrices-03`.

No se imprimieron contraseñas, tokens, sesiones, números de teléfono ni correos. Los nombres necesarios para decidir identidades permanecen en los archivos privados. La comprobación inicial de IP se ajustó para comparar `host(inet_server_addr())`; PostgreSQL devuelve la misma IP con `/32` al convertirla a texto. La base, rol y propietario coincidían; no fue una discrepancia de origen ni una modificación de datos.

## Lo que sigue requiriendo permiso

Aplicar cualquier correspondencia o propuesta, crear/vincular cuentas, crear registros faltantes, reclasificar, migrar una base operativa, publicar, tocar UAT, restaurar, desplegar, crear infraestructura, transferir datos privados o hacer push. Un valor escrito en un CSV no concede esos permisos.
