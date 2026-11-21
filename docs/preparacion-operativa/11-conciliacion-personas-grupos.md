# Etapa 4.1 — contraste de personas y grupos

**Actualización 20/11/2026:** tras autorización independiente se aplicaron y verificaron exclusivamente seis correcciones de nombre, con seis auditorías y sin cambios de relaciones. Ver [resultado](13-ejecucion-seis-correcciones.md). El diagnóstico y registro de aprobación descritos debajo se conservan como antecedentes; la matriz vigente incluye seis resultados aplicados, sin autorización para ninguna otra operación.

Fecha del diagnóstico: **19/11/2026 23:42:32 -03** (`2026-11-20T02:42:32.371064+00:00`). Referencia de código: `136ed8b` + `fb88b0e` + `9d6063e`. **78 identidades y vigencia de los cinco grupos aprobadas expresamente por el propietario; cero escrituras en PostgreSQL.**

## Aprobación humana registrada

El mensaje expreso del propietario aprueba las 78 correspondencias por sus IDs propuestos, las pertenencias de los cinco grupos y las diez funciones de responsable. También valida las seis grafías. Fecha de aprobación consignada según el contexto del mensaje: **19/11/2026**; fecha/hora efectiva del registro conservada separadamente en UTC y America/Montevideo en la evidencia privada. No se atribuyó un identificador de mensaje inexistente ni una firma digital.

Se actualizaron las 78 filas de `06-decisiones-humanas.csv`, preservando exactamente cada par REF/Persona. Identidad y pertenencia confirmadas en 78 filas; función confirmada en diez y «no aplica» en 68. Revisor: propietario del proyecto. Cada fila enlaza el evento `APROBACION-PERSONAS-GRUPOS-01`, su motivo y fecha. **Todas conservan `autorizacion_aplicacion = no_concedida` y `estado = sin_aplicar`.**

La carpeta privada `aprobacion-humana-01/` conserva preimagen, matriz aprobada, extractos del mensaje, registro de aprobación, seis correcciones validadas sin autorización y manifiesto posterior. El manifiesto del diagnóstico original permanece archivado y sin alteraciones; describe la matriz anterior y no debe usarse como manifiesto del estado aprobado. Los CSV de diagnóstico, corte y propuestas originales se conservan como evidencia histórica; sus menciones a decisiones pendientes describen ese corte. El estado humano vigente se obtiene de la matriz de decisiones y del registro de aprobación.

Este registro se realizó **sin conexión a PostgreSQL**, sin ejecutar el verificador antiguo que presupone decisiones pendientes y sin modificar el plan histórico de 123 apariciones. El [plan de las seis correcciones](12-plan-seis-correcciones-nombres.md) requiere autorización independiente.

## Alcance y fuente

Se contrastó el listado completo adjunto del propietario, incluidas sus seis grafías confirmadas, contra PostgreSQL operativo. Autorización de lectura previamente concedida y reiterada en el encargo. Se verificaron configuración e identidad real: base, rol y propietario `cartelera`, servidor `127.0.0.1:5432`, antes de consultar filas de negocio. Se utilizó `REPEATABLE READ READ ONLY`, con límites de consulta y bloqueo. No se consultaron teléfonos, correos, contraseñas ni sesiones; no se conectó a UAT.

El diagnóstico textual no confirmó por sí solo identidades físicas. La aprobación humana posterior sí confirma las 78 correspondencias, pero no autoriza ejecutar cambios.

## Resultados

| Comprobación | Resultado |
|---|---:|
| Grupos de referencia / base | 5 / 5 |
| Integrantes listados, sin los responsables | 68 |
| Superintendentes / auxiliares listados | 5 / 5 |
| Apariciones personales / personas activas en base | 78 / 78 |
| Coincidencias exactas | 72 |
| Coincidencias mediante las seis grafías confirmadas | 6 |
| Coincidencias solo por normalización o similitud | 0 |
| Correspondencias únicas propuestas | 78 |
| Casos ambiguos o sin candidato | 0 |
| Personas activas de base sin correspondencia propuesta | 0 |
| Pertenencias diferentes / no evaluables | 0 / 0 |
| Responsables diferentes / no evaluables | 0 / 0 |
| Personas propuestas inactivas | 0 |
| Personas sin grupo / con varios grupos activos | 0 / 0 |
| Pertenencias duplicadas / inactivas | 0 / 0 |
| IDs de Persona reutilizados entre referencias | 0 |
| Nombres normalizados repetidos en la fuente | 0 |

Los cinco grupos contienen respectivamente 16, 16, 16, 15 y 15 entradas contando responsables. No hay responsables repetidos en otras apariciones del listado. Las 78 correspondencias y la vigencia de esta distribución quedaron **aprobadas humanamente**; su aplicación continúa sin autorizar. No se requieren cambios de pertenencia o responsables según el diagnóstico aprobado.

## Modelo y método reproducible

`backend/congregacion/models.py`: `Persona` conserva la identidad; `Grupo.superintendente` y `Grupo.auxiliar` son FK independientes de la pertenencia. `Integrante` representa esta última, tiene estado activo y restricción única grupo/persona. No se dedujo pertenencia por ejercer una función.

1. Extraer las cinco secciones de la fuente; comprobar 68 integrantes y diez responsables, sin duplicados normalizados.
2. Leer únicamente ID, nombre y actividad de Persona; ID, nombre, actividad y responsables de Grupo; IDs y actividad de Integrante.
3. Prioridad de búsqueda: grafía exacta, normalización existente y las seis parejas original/correcto explícitas. Solo si no hay resultados, proponer hasta tres similitudes con umbral 0,72, sin confirmar; no fue necesario en este corte.
4. Conservar sufijos, puntuación y orden: no invertir nombres ni suprimir distinciones entre homónimos. No usar el grupo como criterio para forzar una identidad.
5. Mapear grupos por su etiqueta numérica inequívoca, sin asumir que el número es su PK. Contrastar pertenencia activa y función mediante IDs; recorrer también todas las personas de base en sentido inverso.
6. Releer las tres tablas en una segunda instantánea protegida y comparar huellas. Coinciden con el corte inicial y con las mismas columnas del diagnóstico anterior; este último incluye además un campo de cuenta que no forma parte de esta comparación.

Código exacto, fuente y consultas permanecen privados en `datos-locales/preparacion-operativa-20261119/`: `conciliar-grupos-lectura.py`, `verificar-conciliacion-grupos.py`. No hay ejecutor de cambios.

## Entregables privados

Carpeta `conciliacion-grupos-01/` dentro de la ruta anterior, ignorada por Git y con ACL de propietario, administradores y SYSTEM:

- `01-apariciones.csv`: 78 referencias, candidatos, IDs, pertenencia y función actuales, clasificación y estado pendiente.
- `02-responsables.csv`: diez funciones contrastadas por ID.
- `03-inversa.csv`: las 78 personas existentes y sus relaciones.
- `04-evidencia-historica.csv`: 123 apariciones anteriores con referencias complementarias.
- `05-correcciones-propuestas.csv` y `propuestas-correccion.json`: seis operaciones de nombre propuestas, antes/después y dependencias FK por ID.
- `06-decisiones-humanas.csv`: 78 filas aprobadas con evidencia/revisor/fecha, decisiones de identidad, pertenencia y función separadas; ninguna autorización de aplicación concedida. Preimagen conservada en `aprobacion-humana-01/`.
- Fuente íntegra, corte, detalle, resumen, instrucciones, verificaciones y manifiesto SHA-256.

Abrir CSV como UTF-8 con separador `;`, conservar IDs como texto y trabajar en copias. Las celdas potencialmente interpretables como fórmulas están neutralizadas; los valores originales se conservan en JSON. Ningún nombre ni ID de persona se incorpora a esta documentación versionable.

## Relación con el plan histórico

El plan conserva su huella canónica y sus 123 decisiones pendientes. Hay evidencia complementaria para **113 apariciones** y ninguna relación encontrada con esta fuente para diez. El enlace puede proceder de cualquiera de los candidatos históricos, no de una identidad confirmada; por tanto no resuelve ambigüedades ni autoriza crear las filas sin destino físico. Tampoco transforma las seis correcciones ortográficas en aprobación de las asignaciones históricas.

## Plan futuro y decisiones necesarias

1. Completado: aprobación humana de las 78 correspondencias por ID y de la vigencia del listado, pertenencias y responsables.
2. Pendiente: autorización independiente para ejecutar las seis operaciones concretas de nombre. Las grafías están confirmadas, pero no se autorizaron escrituras. No se proponen altas, fusiones, cambios de pertenencia o responsables.
3. Preservar IDs y relaciones. Un cambio de `Persona.nombre` modifica su presentación en consultas/documentos que utilizan el catálogo vigente; no reescribe textos libres históricos ni PDF ya exportados. Decidir explícitamente el alcance histórico antes de cualquier aplicación.
4. Antes de ejecutar: código y plan identificados, nueva comprobación de valores esperados y concurrencia, respaldo privado y recuperación probada, autorización específica, transacción, auditoría y verificación posterior. No se implementó esta ejecución.
5. Revisar después el plan de 123 apariciones por contexto; no aprobarlo en bloque por este contraste.

Permanecen intactos nombres, pertenencias, responsables, cuentas, permisos, asignaciones, puestos A02, programas, UAT y plan histórico. Las verificaciones cubren las tres tablas y columnas consultadas, no una comparación integral de toda la base. No hubo importaciones, publicación, migraciones, despliegue ni push. No se ejecutó una nueva regresión del producto, porque no se modificó.
