# Calidad y preparación de datos

## Fuentes y significado

Los diagnósticos nuevos se ejecutaron con transacción PostgreSQL de **solo lectura**, con guardas de base/rol/propietario. Script e informes agregados: `datos-locales/cierre-integral-20261118/diagnostico-datos.py`, `datos-tecnico.json` y `datos-cierre.json`. No incluyen correspondencias reales ni decisiones de identidad.

Cada Persona se cuenta una vez; cada puesto es una Asignacion. Los puestos se agrupan por `requerido`: NULL = Por definir; True = Necesario; False = Opcional. Vacío significa `persona_id IS NULL`, no una decisión de obligatoriedad. No se suman estas categorías con los totales de personas o programas.

## Técnico anterior: lectura actual, sin modificación

Base `cartelera_admin_figma_20261101`, 18/11/2026; personas ficticias y geometrías públicas:

| Medida | Resultado |
|---|---:|
| Personas / inactivas | 8 / 1 |
| Nombres normalizados exactamente repetidos | 0 |
| Cuentas sin Persona vinculada | 12 |
| Personas sin cuenta | 6 |
| Personas activas sin pertenencia activa a grupo activo | 3 |
| Grupos / grupos activos sin superintendente | 2 / 0 |
| Reuniones VM borrador / publicadas / canceladas | 2 / 4 / 1 |
| Reuniones Públicas borrador / publicadas / canceladas | 1 / 1 / 1 |
| Actividades | 91 |
| Puestos opcionales / vacíos | 54 / 54 |
| Puestos necesarios / vacíos | 36 / 9 |
| Puestos Por definir / vacíos | 24 / 24 |
| Territorios activos / manzanas | 56 / 3 |
| Salidas sin conductor | 6 |

Son fixtures acumulados de ensayos, deliberadamente incompletos. **No son 130 puestos operativos ni evidencia de duplicados/personas faltantes reales.** La igualdad normalizada solo comprueba repeticiones exactas sin tildes/mayúsculas/espacios; no resuelve homónimos, abreviaturas o similitud semántica.

## Entorno nuevo: inventario de prueba

Después de catálogos, importación, reutilización y publicación ficticia: `cartelera_cierre_20261118` tiene 9 personas (2 inactivas), 56 territorios activos y cuatro manzanas. El informe privado conserva estados, fechas y puestos desglosados. Sus recuentos cambian al repetir escenarios; no usarlo como semilla archivada de 4C ni como catálogo real.

El GeoJSON contiene los 56 límites públicos y colores. No se trasladaron automáticamente los 255 puntos de manzanas de una carga anterior. Validez geométrica técnica no significa aprobación de los límites por responsables.

## Información operativa histórica: no revalidada aquí

El diagnóstico anterior comunicaba 130 puestos: 55 vinculados, 75 vacíos y 130 Por definir. La conciliación privada contenía 123 apariciones: 76 variantes, 37 ambiguas, ocho sin candidato y dos marcadores. Las 32 apariciones sin destino físico son un subconjunto de esas 123, no un total adicional.

Estos números se conservan como referencia histórica. No se conectó la base operativa ni se aplicaron correspondencias. Antes de medir de nuevo: identificar explícitamente base, propietario, propósito y autorización de lectura; no sustituirla por UAT o una base de fixtures.

## Instrumento de revisión A02

El JSON técnico agrupa cada pendiente por tipo, lunes de semana, ID de reunión, ID/orden de actividad, ID de puesto, estado con/sin participante y clasificación. No se modificó ningún valor.

Para la revisión real, preparar un archivo **privado** con columnas:

| Reunión / semana | Actividad / procedencia | Puesto | Con participante | Clasificación actual | Decisión propuesta | Responsable / motivo | Autorización de aplicación | Verificación |
|---|---|---|---|---|---|---|---|---|
| Completar en revisión autorizada | Sin inferir por título | ID y rol | Sí / No | Por definir / Necesario / Opcional | Dejar pendiente / Necesario / Opcional | Sin datos aquí | Separada | Pendiente |

Un puesto ocupado también necesita clasificación; un puesto vacío no se vuelve necesario automáticamente. Revisar por lotes pequeños, conservar anterior/nuevo, respaldo y auditoría antes de aplicar cambios autorizados.

## Revisión de identidades y vigencia

Mantener fuera de Git una fila por aparición con texto original, fuente y enlace/ubicación, registro destino si existe, candidatos, ambigüedad, decisión, motivo, revisor/fecha, autorización de creación independiente, autorización de aplicación, estado y evidencia posterior.

Acciones de revisión: **confirmar identidad**, **rechazar candidato**, **pendiente**. Confirmar identidad no crea Persona, puesto ni destino. Los dos marcadores no deben convertirse en personas. Los 32 casos sin destino deben resolverse separando identidad de creación de registro. No se implementó un aplicador automático.

Orden recomendado: vigencia de fuentes → personas y homónimos → grupos/responsables → cuentas vinculadas → A02 → programas/horarios/excepciones → territorios/trabajos/privacidad → revisión final antes de publicar. Toda aplicación operativa requiere autorización separada, respaldo y comparación posterior.

Nombres, notas públicas, referencias y campos de texto libre deben revisarse humanamente: el servidor no puede reconocer con certeza que un teléfono o enlace privado se escribió accidentalmente en un campo público. Los campos dedicados privados conservan su protección; la clasificación semántica de textos reales sigue pendiente.
