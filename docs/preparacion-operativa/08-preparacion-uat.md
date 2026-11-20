# Promoción a UAT — plan, no autorización

Estado: **preparado documentalmente; pendiente de revisión, datos y aceptación; no autorizado para ejecutar**. No se conectó ni modificó `cartelera_validacion_operativa` durante esta etapa.

## Candidato y diferencias

- Referencia funcional: `136ed8b`, con los diez commits del cierre. Los commits nuevos de preparación contienen documentación y utilidades de revisión, no cambios en modelos, API, frontend de producto o dependencias.
- La base operativa de carga tiene pendiente la migración de etiquetas `predicacion.0006_direccion_encuentro_publica`, no aplicada aquí. No se presupone que UAT tenga el mismo estado; comprobarlo bajo autorización antes de promover.
- DRF 3.18.2 y Pillow 13.0.0 forman parte de los requisitos fijados del candidato. En el cierre se usó overlay técnico para no actualizar el intérprete compartido con UAT. No instalar sobre ese intérprete por conveniencia.
- `.6` es preparación ficticia para sesiones; no sustituye UAT ni implica que sus datos hayan sido aceptados.

## Procedimiento que debe aprobarse

| Paso | Evidencia requerida / criterio de parada |
|---|---|
| 1. Congelar alcance | SHA exacto, diff respecto a UAT, dependencias, migraciones, datos y configuraciones previstas; detener si no están identificados |
| 2. Autorización | Permiso explícito para versión/destino/ventana y acciones. Lectura operativa no cubre promoción |
| 3. Proteger UAT | Copia privada de base/configuración/archivos; verificar dump y restauración en destino nuevo autorizado; no resetear ensayos previos |
| 4. Identidad | Host, base `cartelera_validacion_operativa`, rol/propietario esperado, cookie/origen/aviso y loopback; detener si difieren |
| 5. Preparar Python/configuración | Entorno independiente o estrategia aprobada para evitar afectar servidores compartidos; secretos fuera de Git; frontend en destino propio |
| 6. Esquema | `showmigrations`/plan en lectura, revisión de operaciones; ejecutar únicamente las migraciones aprobadas, no cambios reales adicionales |
| 7. Actualizar | Solo tras autorización: código/build/config y servicios del destino identificado; sin importar la base operativa completa por defecto |
| 8. Verificar | Login propio del participante, CSRF, roles cruzados, borradores, publicación ficticia/corrección, PDF y teléfonos por conductor/día. Pruebas dirigidas más regresión proporcionada |
| 9. Observar | Sesiones humanas y datos revisados con evidencia; no sustituir aceptación por tests |
| 10. Reversión | Volver a versión/build/config preservados según compatibilidad de esquema; recuperación en base nueva con aprobación; conservar base anterior y evitar pisar cambios concurrentes |

Los verificadores temporales deben comparar instantes equivalentes en UTC conservando microsegundos/NULL. No excluir autenticación para ocultar diferencias. A la vez, distinguir accesos legítimos de cambios de negocio; no restaurar una semilla por un último acceso esperado. Ver [controles históricos de 4C](../validacion-operativa/inicio-piloto-4c.md).

## Condiciones pendientes

| Estado | Pendiente |
|---|---|
| Técnicamente documentado | Herramientas, identidad, recuperación y casos dirigidos |
| Bloqueado por datos | Decisiones de identidad/A02/vigencia y operaciones concretas aún no autorizadas |
| Bloqueado por aceptación | Sesiones observadas y aprobación de responsables |
| Pendiente de revisión | Diff contra el estado real de UAT, configuración y plan de esquema bajo permiso específico |
| No autorizado | Ejecución de promoción, migración, carga o restauración en UAT |

No se garantiza reversibilidad de una migración o restauración sin ensayarla sobre la versión/destino acordados. No se preparó un comando automático que eluda esos puntos de control.
