# A02: distinción mínima de puestos requeridos

Estado: propuesta aprobada e implementada el 18/10/2026. Ver [resultado de implementación y migración](implementacion-a02-validacion.md). El texto siguiente conserva el diagnóstico y la propuesta originales; las indicaciones «sin implementar» corresponden a ese momento anterior.

## Límite confirmado

Asignacion guarda parte, rol y persona nullable. Ningún campo permite distinguir si el puesto es requerido u opcional. El texto del rol, el tipo de actividad, la posición y la presencia del puesto no lo prueban: las importaciones y plantillas han generado puestos sugeridos. Los programas existentes deben seguir abriendo y guardando borradores sin reinterpretarlos.

Por ello no se aplicó un bloqueo global a todos los puestos vacíos. Los borradores conservan puestos pendientes; se mantienen las validaciones existentes, las duraciones NULL y los avisos de revisión. El apoyo muestra advertencias, sin convertir las siete funciones del catálogo en obligatorias. No existe un mecanismo para ignorar validaciones.

## Alternativas

- Tratar todo puesto creado como requerido: sin migración, pero atribuye obligatoriedad a datos antiguos y sugerencias del PDF. No recomendado.
- Deducirlo de nombres/tipos: frágil y contrario a las decisiones del proyecto. Descartado.
- Guardarlo en notas o JSON paralelo: duplica la estructura y complica validación, Admin y auditoría. Descartado.
- Un campo en Asignacion: conserva el modelo existente y hace la decisión explícita. Recomendado.

## Modelo propuesto, todavía sin implementar

`Asignacion.requerido = BooleanField(null=True, default=None)`:

| Valor | Significado | Ejemplo ficticio |
|---|---|---|
| NULL | Obligatoriedad por definir | Puesto sugerido al importar una Guía; puesto antiguo sin clasificación. |
| True | Necesario para publicar | El responsable confirma que la actividad necesita un lector. |
| False | Opcional | El responsable confirma que el puesto de apoyo de esa actividad no es necesario en esta ocasión. |

No es otro modelo. `persona=NULL` sigue significando participante pendiente; no sustituye al nuevo campo ni crea personas ficticias. No almacenar un estado de completitud derivable de esos dos campos.

## Migración e interfaces propuestas

Una migración de esquema añadiría la columna nullable; todos los registros anteriores quedarían en NULL. Sin migración de datos que deduzca reglas, sin reasignaciones y sin publicación. Se verificaría en una copia ficticia con programas antiguos; solo aplicar tras autorización expresa.

React y Admin mostrarían «Necesario para publicar: Por definir / Sí / No». DRF guardaría y validaría el campo. Al reutilizar estructura se conservaría una clasificación explícita; la importación del PDF dejaría NULL hasta revisión. La persona siempre se limpia por defecto al reutilizar. No inferir obligatoriedad a partir de la Guía.

También debe aprobarse quién puede clasificar o cambiar un puesto de necesario a opcional. Recomendación mínima: autorización de edición del programa, cambio explícito y auditoría de actividad/puesto y valores anteriores/nuevos; no reclasificar al pulsar Publicar ni ofrecerlo como una forma de ignorar un error. Si se necesita separar esa responsabilidad de la edición cotidiana, presentar el permiso correspondiente antes de incorporarlo.

## Publicación propuesta que requiere aprobación

1. Borrador permite cualquiera de los tres valores y persona vacía.
2. True con persona vacía bloquea publicar/corregir en Django e identifica actividad y puesto.
3. False con persona vacía no bloquea.
4. **Recomendación a aprobar:** NULL exige clasificar el puesto antes de publicar, con un mensaje concreto. Esta condición evita tratar lo desconocido como opcional, pero exige revisar los programas antiguos; no se aplicó todavía.
5. Apoyo y minutos desconocidos mantienen el criterio aprobado: advertencias sin exigir siete funciones ni inventar duraciones.

Si se aprueba, la validación debe compartirse entre editor, panel y Django Admin para que no haya rutas alternativas de publicación. La vista previa sigue disponible con pendientes y los borradores siguen guardándose.

No se proponen excepciones ni botones «publicar de todos modos». Antes de añadirlos se presentará una propuesta separada de permisos, confirmación y auditoría, como pidió el usuario.

## Decisiones necesarias

Autorizar el campo nullable y su migración; confirmar que NULL bloquea publicación hasta clasificar; confirmar la conservación de clasificación al reutilizar y quién puede definirla. Hasta entonces A02 permanece parcialmente pendiente: ya hay avisos, pero no se afirma que exista una validación fiable de puestos obligatorios.
