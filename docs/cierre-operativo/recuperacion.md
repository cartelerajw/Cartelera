# Recuperación local y condiciones de producción

## Ensayo realizado

Origen exclusivamente ficticio: `cartelera_cierre_20261118`. Herramienta existente: `deploy/backup.py`, PostgreSQL 16, formato custom, `--no-owner --no-acl`. Se comprobó `pg_restore --list` y SHA-256. Destino **nuevo**: `cartelera_restore_cierre_20261118`, propietario `cartelera_validacion`.

El primer proceso creó el destino pero no encontró `pg_restore.exe` por PATH en Windows. Antes de continuar se comprobó que ese destino no tenía tablas. La continuación utilizó ruta absoluta y `--exit-on-error --single-transaction`, sin `--clean`, DROP ni sobrescritura de una base poblada.

Resultado: 33 tablas coinciden en cantidad y huella de contenidos ordenados con fechas normalizadas en UTC; claves foráneas validadas. El origen volvió a compararse y permaneció igual durante la restauración. La copia corresponde al momento del respaldo, anterior a algunos ensayos posteriores de Vida y Ministerio/reutilización; no se presenta como copia del estado final ni de datos operativos.

El dump, checksum, fuente del corredor y `restauracion.json` son privados e ignorados por Git. El checksum demuestra integridad del archivo conservado, no confidencialidad ni disponibilidad fuera de la computadora. Esta prueba **no verifica almacenamiento externo**.

El 19/11 se archivó además la preparación humana nueva `cartelera_aceptacion_20261119`: dump custom comprobado con `pg_restore --list`, checksum y huellas de las 33 tablas UTC. Esa base no recibió logins ni tareas humanas; su respaldo no se restauró sobre ningún entorno. La restauración completa demostrada sigue siendo la del origen ficticio `.5` al destino nuevo indicado arriba.

## Procedimiento de recuperación

1. Identificar entorno/base, fecha y origen de la copia; confirmar permiso de restauración y custodio de secretos.
2. Conservar repositorio y commit requerido, versiones Python/Node/PostgreSQL y dependencias fijadas. Guardar configuración real y claves de cifrado por separado, fuera de Git. Conservar archivos de datos adjuntos si los hubiera; el dump PostgreSQL no respalda por sí solo todos los archivos del servidor.
3. Generar dump en carpeta privada. `deploy/backup.py` primero escribe `.partial`, valida el catálogo, renombra y genera `.sha256`. No usar una copia parcial como respaldo válido.
4. Cifrar antes de salir del servidor con la clave pública del custodio; conservar la clave privada y su recuperación fuera del servidor.
5. Recuperar el archivo desde el destino externo acordado, descifrar en un equipo confiable y comprobar SHA-256.
6. Crear una base **nueva y vacía**, con propietario y rol de mínimos privilegios. Verificar identidad desde la conexión destino antes de restaurar.
7. Restaurar con `pg_restore --exit-on-error --single-transaction --no-owner --no-acl`. Detenerse ante cualquier error; nunca usar `--clean` sobre la base operativa para ensayar.
8. Comparar tablas, contenidos normalizados y relaciones, comprobar migraciones y probar autenticación, permisos, consulta pública, un borrador ficticio y PDF. Las contraseñas almacenadas se comparan sin mostrarlas.
9. Para recuperación operativa real: ventana de mantenimiento y autorización específicas, detener servicio de aplicación, apuntar a la nueva base validada y reiniciar. Conservar la anterior hasta aceptación; no ejecutar estos pasos durante este cierre local.
10. Registrar duración, origen, destino, checksum, commit, problemas y resultado. Repetir periódicamente y después de cambios relevantes.

## Automatización y destino externo pendientes

Diseño aprobado: cada 24 horas → dump validado → cifrado → envío seguro → comprobación remota → registro de éxito → retención configurable. Propuesta inicial conservada: siete diarias y cuatro semanales; ensayo de restauración cada 30 días. No eliminar la última copia válida cuando falle una etapa ni aplicar retención a archivos ajenos.

No se configuraron cuentas, credenciales, conexiones externas ni proveedores. Antes del despliegue, comparar alternativas gratuitas por cuota, transferencia, suspensión, retención, automatización, recuperación de cuenta y confidencialidad. El flujo debe continuar siendo trasladable a otro Linux, sin SDK exclusivo Oracle.

## Producción futura: preparación, no ejecución

- Una VM Ubuntu, Nginx, Gunicorn, PostgreSQL local y systemd; React compilado, un origen HTTPS y una base.
- Rutas `/`, `/panel/`, `/api/`, `/admin/`, `/static/`; secretos, dominio y hosts mediante variables. Sin IP/dominio fijo ni requisitos Docker/Redis/Celery.
- Región y dominio pendientes. Evaluar alternativas cercanas a Montevideo y disponibilidad efectiva de Ampere A1 antes de elegir; no se consultó una cuenta Oracle ni se garantiza capacidad gratuita.
- Verificar nuevamente cuotas, recursos incluidos, almacenamiento, red y política de recuperación de instancias inactivas. Always Free no garantiza disponibilidad permanente ni costo nulo al exceder límites.
- Probar en destino ARM64 real, instalar dependencias fijadas, aplicar migraciones solo con autorización y respaldo, compilar, permisos de archivos, Nginx y servicios.
- PostgreSQL solo local; firewall mínimo; HTTPS y renovación pública; cookies Secure, CSRF, proxy confiable y actualización de seguridad. Los checks locales no prueban TLS/firewall de una infraestructura que aún no existe.
- Las advertencias HSTS W005/W021 de la prueba artificial son decisiones pendientes de dominio/subdominios; no se activó preload por obtener una salida sin avisos.
- Probar actualización desde Git, registros, parada/arranque, reversión y traslado a otro servidor. No se instaló ningún servicio ni se creó infraestructura en este cierre.

**No preparado para producción** hasta contar con aceptación, datos revisados, copia externa automática cifrada operativa y al menos una restauración completa desde ese destino. Referencias existentes: [despliegue](../despliegue.md), [copias](../copias-seguridad.md), [decisiones de alojamiento](../decisiones-alojamiento.md) y [comprobaciones históricas](../verificacion-produccion-local.md).
