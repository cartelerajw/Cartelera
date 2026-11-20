# A02 — revisión, sin reclasificar

La consulta autorizada confirma **130 puestos: 55 con persona, 75 vacíos y 130 Por definir**. Son conjuntos superpuestos: no hay 260 puestos. Ninguno está ya clasificado Necesario u Opcional, por lo que no se puede estimar cuántos vacíos serán obligatorios sin decisión del responsable.

## Distribución por programa

| Fecha | Tipo | Actividades | Puestos | Con persona | Vacíos | Por definir |
|---|---|---:|---:|---:|---:|---:|
| 25/09/2026 | VM | 12 | 14 | 3 | 11 | 14 |
| 02/10/2026 | VM | 12 | 14 | 9 | 5 | 14 |
| 09/10/2026 | VM | 13 | 17 | 5 | 12 | 17 |
| 11/10/2026 | Pública | 4 | 4 | 1 | 3 | 4 |
| 16/10/2026 | VM | 12 | 14 | 7 | 7 | 14 |
| 18/10/2026 | Pública | 4 | 4 | 3 | 1 | 4 |
| 23/10/2026 | VM | 13 | 16 | 6 | 10 | 16 |
| 25/10/2026 | Pública | 4 | 4 | 2 | 2 | 4 |
| 30/10/2026 | VM | 12 | 15 | 6 | 9 | 15 |
| 06/11/2026 | VM | 12 | 15 | 5 | 10 | 15 |
| 10/11/2026 | VM | 12 | 13 | 8 | 5 | 13 |
| **Total** | | **110** | **130** | **55** | **75** | **130** |

El detalle privado `matrices-03/04-a02.csv` contiene tipo, lunes de semana, fecha efectiva, reunión, actividad/orden, rol, participante actual, clasificación y dependencias de las apariciones de identidad. Los IDs y títulos identificables no se copiaron a esta tabla pública.

## Decisión por puesto

Completar `clasificacion_propuesta` con `necesario`, `opcional` o `por_definir`, motivo, revisor y fecha. **Vacío en esa columna significa que todavía no se decidió**, no Opcional. Los valores actuales se conservan en columnas distintas. La columna de persona propuesta también está vacía; no hereda candidatos textuales.

| Estado actual/futuro | Publicación según regla existente |
|---|---|
| Por definir, con o sin persona | Bloqueada |
| Necesario sin persona | Bloqueada |
| Necesario con persona | Supera este control, sujeto a las demás reglas |
| Opcional sin persona | Permitido por este control |

No se infiere obligatoriedad del título, PDF, rol, ocupación o frecuencia. Duración pendiente, tipo sin clasificar y apoyo por revisar no se convierten aquí en nuevos requisitos de publicación.

La identidad y la clasificación son decisiones distintas. Puede revisarse la necesidad de un rol mientras se investiga la identidad, pero no se asigna la propuesta sin confirmar quién es y autorizar la operación. Los 75 puestos vacíos forman parte de las 91 filas físicas del plan de identidad; no sumar esos trabajos dos veces como registros nuevos.

## Aplicación futura

Elegir primero el alcance: semana nueva, programas vigentes o corrección histórica. Congelar IDs y antes/después; validar identidades, valores actuales y permisos; generar respaldo; obtener autorización explícita sobre el lote; aplicar transaccionalmente con auditoría existente y comprobar conservación de participantes/estados. El procedimiento está preparado, **no ejecutado**. Ver [implementación y reglas A02](../implementacion-a02-validacion.md).
