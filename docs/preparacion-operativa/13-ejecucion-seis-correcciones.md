# Seis correcciones aplicadas y verificadas — 20/11/2026

Estado: **seis cambios de nombre y seis auditorías confirmados**. Autorización expresa del propietario archivada en privado; no se extiende a otras operaciones. Referencia funcional `136ed8b`, con preparación `fb88b0e` y `9d6063e`. No hubo cambios de producto, esquema, permisos o dependencias.

## Resultado y alcance

| Control | Resultado |
|---|---|
| Fuente canónica | Seis operaciones por ID y valores exactos; coincidencia con tabla autorizada y huella del manifiesto aprobado |
| Preflight | Base/rol/propietario `cartelera`, `127.0.0.1:5432`; seis preimágenes exactas; 78 personas activas; grupos y responsables sin cambios |
| Actor | Cuenta Administrador existente, creada previamente por petición del propietario y con permiso de cambio. Ejecución técnica de Codex bajo autorización expresa; ningún inicio de sesión humano simulado |
| Concurrencia | Cero otras conexiones en preflight; transacción con bloqueos SHARE ROW EXCLUSIVE NOWAIT sobre las 33 tablas y FOR UPDATE sobre seis personas; lectura pública posible, DML concurrente excluido durante la ventana |
| Respaldo | `pg_dump` custom completo, PostgreSQL 16.15, SHA-256 verificado y catálogo legible |
| Recuperación | Base nueva `cartelera_restore_nombres_20261120`; 33 tablas con contenido coincidente; origen seguía intacto antes de aplicar |
| Pruebas ficticias | Ocho escenarios aprobados con el ejecutor final en `cartelera_test_nombres_20261120`, sin datos reales |
| Aplicación | Una transacción: seis campos Persona.nombre y seis LogEntry CHANGE; ninguna operación parcial |
| Verificación nueva conexión | Seis valores finales e IDs correctos; otros campos de las 78 personas y las otras 72 personas intactos; seis auditorías verificadas y auditorías anteriores conservadas |
| Comparación integral | De 33 tablas, 31 idénticas; en Persona solo los seis nombres y en django_admin_log solo seis filas nuevas; cero diferencias inesperadas |
| Relaciones y consulta | Grupos, pertenencias, responsables y referencias conservados; consulta de integrantes presenta las seis grafías correctas |
| Otras áreas | Cuentas, programas, asignaciones y clasificaciones A02 sin cambios; UAT, `.4` y `.6` no usados como destinos |

El commit de base se confirmó el **20/11/2026, aproximadamente 22:25 -03** y la verificación independiente concluyó a las **22:25:56 -03** (`2026-11-21T01:25:56.816875+00:00`). Las fechas UTC del día 21 no indican una ejecución local del día siguiente.

Las huellas de contenido comparan todas las filas ordenadas, con zona UTC y precisión/NULL conservados; no se excluyeron columnas de autenticación. Se comprobó también cada campo de cada Persona y la conservación de las auditorías anteriores. Estas comprobaciones cubren datos y relaciones de las 33 tablas; no se presentan como comparación binaria del almacenamiento o de las secuencias internas de PostgreSQL.

## Pruebas y dificultades del procedimiento

Ocho escenarios: éxito de seis cambios/auditorías; ID inexistente; preimagen incorrecta; ID duplicado; nombre destino duplicado; fallo de auditoría tras la tercera operación; conflicto de bloqueo; reejecución rechazada sin duplicar auditorías. Se repitieron tras reforzar el verificador, sin sumarlas como 16 escenarios distintos.

La segunda preparación ficticia intentó crear un ContentType que ya existía; se corrigió para reutilizarlo, completando las ocho pruebas antes de escribir en operativa. También se corrigió la clave del manifiesto por separadores Windows antes de aplicar. Después del commit, una llamada al cursor de comprobación falló por uso incorrecto de la API psycopg. **No se repitieron escrituras**: se completó la lectura posterior en un procedimiento independiente, que aprobó todos los controles. Estos fueron defectos del procedimiento privado, no del producto. Los registros de transacción y verificación distinguen ambos momentos.

## Evidencias y matriz privada

Carpeta restringida e ignorada por Git: `datos-locales/preparacion-operativa-20261119/ejecucion-seis-nombres-20261120/`.

Contiene autorización recibida y atribución del actor, preflight, respaldo y checksum, comparación de recuperación, ejecutor privado, pruebas, preimágenes, transacción confirmada, auditorías, verificación posterior, resultados por operación, matriz antes/después y manifiesto de resultados. Las fuentes y manifiestos originales no se reescribieron.

La matriz `conciliacion-grupos-01/06-decisiones-humanas.csv` conserva los 78 pares REF/Persona y todas las aprobaciones humanas. Solo seis filas pasan a `aplicado_verificado`, con autorización limitada a `Persona.nombre`, evento, auditoría y fecha; las otras 72 no requieren operación y conservan `sin_aplicar`, sin una autorización genérica. La preimagen aprobada se conserva. El manifiesto de aprobación anterior describe esa preimagen; el nuevo manifiesto de resultados y su copia de matriz describen el estado aplicado.

No distribuir los respaldos ni conectar servidores de aplicación a la base de recuperación, que contiene datos reales. La base de pruebas contiene exclusivamente datos ficticios. No se eliminaron estos destinos ni se implementó una reversión; cualquier recuperación operativa posterior requiere autorización.

## Continuidad preparada, sin nuevas escrituras

- **123 apariciones históricas pendientes:** 14 lotes privados de hasta diez, distribuidos entre 75 asignaciones existentes, 16 conductores existentes y 32 casos sin destino físico. Orden por fecha descendente dentro de cada cola. Los candidatos pueden mostrar nombres del catálogo confirmado; ninguna aparición queda confirmada por ese motivo. Plan canónico y decisiones intactos.
- **130 puestos A02:** copia privada de revisión, todos `por_definir`, propuesta vacía. No reclasificar por estar ocupado ni bloquear una nueva semana hasta completar todo el histórico. No hay puestos futuros existentes en el corte.
- **Programas vigentes:** tareas para Vida y Ministerio, Pública, Predicación, apoyo y Limpieza. Semana candidata **23–29/11/2026**, por ser la siguiente semana completa; todavía no confirmada. Falta acordar fechas reales, Guía compatible, contenido, puestos, participantes, salidas, lugares públicos y demás insumos con responsables. No se creó, asignó ni publicó ningún programa.
- **Aceptación y producción:** continúan los planes existentes; sesiones con responsables y aceptación humana pendientes. Sin despliegue, configuración Oracle ni rediseño visual.

Los lotes no son un importador ni reemplazan la matriz histórica completa. Para resolver una aparición se requiere evidencia contextual y decisión humana individual; crear una fila inexistente exige otra autorización.

## Próximas decisiones indispensables

1. Confirmar la semana de uso real propuesta o indicar otra, y los responsables que prepararán los cinco conjuntos de tareas.
2. Revisar por aparición los primeros lotes históricos relevantes para los programas que se decida reutilizar; si se crea una semana nueva, no inferir que toda la historia debe estar completada antes.
3. Decidir Necesario/Opcional/Por definir por puesto cuando corresponda, con aprobación separada para reclasificar datos reales.
4. Realizar las sesiones operativas con responsables antes de considerar aceptada la aplicación. Las ocho pruebas del ejecutor no sustituyen esa validación.
