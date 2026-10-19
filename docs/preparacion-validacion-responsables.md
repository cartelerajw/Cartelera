# Preparación de validación con responsables y revisión de datos

18/10/2026, Montevideo. Materiales preparados para revisión del usuario. **No se realizó una sesión con responsables ni se atribuyen resultados humanos.** A02 está técnicamente completado; Vida y Ministerio no está aprobado para uso operativo.

## Materiales disponibles

| Entregable | Documento |
|---|---|
| Guion de sesión: acceso, importación, edición, reapertura, publicación ficticia y corrección | [Prueba guiada](prueba-responsables-vida-y-ministerio.md) |
| Tiempos, ayudas, errores, claridad, escritorio/móvil y opinión | [Ficha vacía](ficha-observacion-vida-y-ministerio.md) |
| Confirmar, rechazar o dejar pendiente una identidad; revisar origen y destino | [Propuesta de revisión](revision-identidades-responsables.md) |
| Puestos agrupados por tipo, semana, actividad, asignación y clasificación | [Diagnóstico agregado](validacion/puestos-pendientes-2026-10-18.md) |
| Consulta reproducible sin nombres | [Cuaderno de consulta](validacion/consulta-puestos-pendientes.ipynb) |
| Archivos pendientes y orden propuesto de commits | [Consolidación Git](consolidacion-git-etapa-3.md) |

## Cierre técnico de A02 reconocido por el usuario

- Implementado; migración `reuniones.0003` aplicada.
- 130 asignaciones conservadas; sus clasificaciones anteriores quedaron **Por definir**, sin inferencias.
- Reglas de publicación, permisos y auditoría verificadas para los escenarios evaluados.
- Última ejecución técnica: **139/139 tests Django** aprobados, build TypeScript/Vite y pruebas frontend aprobadas. Es evidencia de la entrega anterior; esta tarea documental no vuelve a simular una sesión de usuarios.
- Validación operativa con responsables: **pendiente**.

El respaldo local se restauró y verificó en la entrega anterior. No se cambia esa evidencia ni se declara disponibilidad para producción.

## Trabajo de clasificación pendiente

Consulta del 19/10/2026 a las 01:46 UTC (18/10, 22:46 en Montevideo), PostgreSQL local, transacción `REPEATABLE READ READ ONLY`.

| Tipo | Reuniones | Puestos | Con participante | Sin participante | Por definir |
|---|---:|---:|---:|---:|---:|
| Vida y Ministerio | 8 | 118 | 49 | 69 | 118 |
| Reunión Pública | 3 | 12 | 6 | 6 | 12 |
| Total | 11 | 130 | 55 | 75 | 130 |

Hay 91 actividades con puestos y 19 sin puestos. Todas las reuniones de este conjunto están en borrador. Cada puesto existente requiere revisar explícitamente su clasificación, incluidos los 55 ya asignados. Los 75 vacíos necesitan evaluación; solo los marcados Sí exigirán participante. No son 205 registros ni se puede estimar todavía cuántas horas requerirá el trabajo. La clasificación NULL es deliberada, no una anomalía de migración. El diagnóstico no cambia valores ni convierte roles en obligatorios.

La tabla detallada por actividad usa ID de reunión, orden y tipo, sin copiar títulos ni nombres. Para un responsable autorizado, el detalle con título/ID de puesto queda en `datos-locales/revision-responsables/puestos-detalle-2026-10-18.json`, fuera de Git. No es una autorización de edición operativa.

## Riesgos pendientes

| Prioridad | Riesgo / límite | Tratamiento propuesto |
|---|---|---|
| Alto | Publicación de programas existentes bloqueada hasta clasificar sus puestos | Revisión humana explícita; no clasificar automáticamente como No. |
| Alto | Variantes o nombres ambiguos podrían vincular a la persona equivocada | Revisar cada aparición y evidencia; dejar pendientes las dudas. Ninguna correspondencia aplicada. |
| Alto | Confundir identidad confirmada con permiso de crear o modificar | Separar decisiones en ficha; las 32 apariciones sin destino no autorizan crear registros. |
| Alto | Sesión accidental sobre la base operativa | Facilitador debe verificar aislamiento antes de entregar el enlace; solo datos/cuentas ficticios. El entorno anterior está retirado. |
| Medio | Página larga, clasificación individual, contador de pendientes y extracción PDF pueden resultar confusos | Observar uso real y contrastar PDF; registrar hechos frente a preferencias. Sin rediseño anticipado. |
| Medio | Gran acumulación de cambios Git y evidencia fuera de la exclusión anterior | Propuesta de commits y exclusión corregida; revisar contenido explícitamente antes de preparar commits. |
| Pendiente de etapa futura | Sin copia externa operativa y restauración externa verificada | No declarar producción; no configurar proveedor ni desplegar. |

## Decisiones para después de revisar estos materiales

1. Acordar quién facilitará y realizará la prueba (sin enviar mensajes a terceros desde esta tarea), cuándo y con qué dispositivos. No hace falta publicar sus nombres en el repositorio.
2. Aprobar o ajustar el guion y la ficha; preparar entonces el entorno aislado y ejecutar la sesión. Definir umbrales de tiempo/ayudas después de contar con evidencia, no inventarlos ahora.
3. Elegir revisores autorizados y el primer lote del plan privado; acordar que el facilitador transcriba decisiones si editar JSON dificulta la revisión. No se autoriza aplicación por aprobar este procedimiento.
4. Revisar la consolidación Git y el contenido seleccionado antes de crear commits. Sin push ni publicación.
5. Tras la sesión y la revisión, decidir correcciones concretas, necesidad de repetir la prueba y posible aceptación operativa de Vida y Ministerio. Reunión Pública y Predicación se evalúan después de esa decisión.

No se modificaron datos operativos, cuentas, esquema ni reglas de la aplicación en esta tarea. No se aplicó conciliación ni se generó otro plan que sustituyera el aprobado como documento. No hay nuevas dependencias, despliegue u Oracle. Se espera revisión antes de avanzar.
