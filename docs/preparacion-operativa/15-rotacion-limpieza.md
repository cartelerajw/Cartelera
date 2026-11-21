# Rotación semanal de Limpieza — 21/11/2026

Actualización posterior al primer commit de rotación: se añadió apertura directa de la asignación existente desde el aviso de solapamiento, con recuperación segura ante errores de lectura. La regresión versionada se amplió a 14 controles y se ejecutó la integración de toda la aplicación. Ver [cierre funcional actual](16-cierre-funcional-aplicacion.md); los resultados de nueve controles documentados abajo corresponden al primer cierre de rotación.

Estado: **implementada y comprobada en aislamiento; sin modificar asignaciones operativas, UAT o `.6`**. El grupo sigue siendo obligatorio; no se implementó grupo vacío en borrador. No se añadieron modelos, columnas, migraciones ni dependencias.

## Regla confirmada

Ancla: lunes **16/11/2026 = Grupo 1**. Para cualquier fecha, Django obtiene su lunes, calcula la diferencia de semanas enteras con el ancla y aplica el módulo cinco sobre el ciclo Grupo 1 → 2 → 3 → 4 → 5. La división entera permite semanas anteriores al ancla; no hay reinicio por mes/año. Una semana completa cubre la limpieza de Vida y Ministerio y la Reunión de Fin de Semana.

| Semana | Grupo calculado |
|---|---|
| 09–15/11/2026 | 5 |
| 16–22/11/2026 | 1 |
| 23–29/11/2026 | 2 |
| 30/11–06/12/2026 | 3 |
| 07–13/12/2026 | 4 |
| 14–20/12/2026 | 5 |
| 21–27/12/2026 | 1 |
| 28/12/2026–03/01/2027 | 2 |
| 04–10/01/2027 | 3 |

El cálculo reside en `backend/organizacion/rotacion.py`. Los grupos se resuelven por sus nombres confirmados `Grupo 1`…`Grupo 5`, sin asumir que su PK coincide con el número. La coincidencia es insensible a mayúsculas, pero no adivina equivalencias de nombres. Si falta el grupo esperado, está inactivo o existen nombres ambiguos, informa el problema y no selecciona otro. Un cambio de nomenclatura del catálogo requiere revisar esta configuración, no inferir un ciclo desde asignaciones anteriores.

Superintendente y auxiliar se consultan desde las FK vigentes de Grupo. No se copian nombres de responsables a Limpieza ni se crea una relación adicional con las reuniones.

## Uso en la aplicación

1. Administración → Semanas de limpieza → Crear nuevo.
2. Elegir una fecha en Inicio de semana. Se normaliza a lunes, se completa el domingo y se propone el grupo calculado, mostrando sus responsables actuales.
3. Si corresponde una excepción, elegir otro grupo activo. El aviso explica que afecta solo a esa semana. Cambiar nuevamente la fecha de una fila nueva vuelve a calcular la propuesta para la nueva semana.
4. Guardar borrador conserva la asignación sin publicarla. Cancelar no crea ni modifica filas.
5. Publicar requiere la acción y confirmación existentes; consultar una propuesta nunca publica ni genera semanas futuras.

La edición de una fila existente **no ejecuta el autocompletado**: conserva la asignación guardada, aunque difiera del ciclo. Cambiar manualmente su grupo requiere guardar explícitamente y conserva auditoría y control de versión. Una excepción no cambia el ancla ni el resultado de otra semana.

El formulario muestra responsables del catálogo para el grupo seleccionado, incluso si es una excepción. La consulta pública de asignaciones publicadas muestra los mismos responsables vigentes y el alcance de ambas reuniones. No mezcla propuestas calculadas con publicaciones ni convierte una proyección en un registro real.

## Backend, permisos y consistencia

- Se reutiliza `GET /api/panel/limpieza/?proponer_semana=AAAA-MM-DD`: devuelve lunes/domingo, grupo y responsables, e intervalos existentes que se cruzan. Sin escrituras ni auditorías de negocio por consultar. Conserva los permisos del panel y exige además la lectura del catálogo de grupos que ya requiere ese formulario.
- Crear/editar sigue usando las rutas POST/PUT existentes, permisos, CSRF, auditoría y versión `If-Match`. El API de guardado requiere grupo explícito; no tiene un proceso que asigne o publique automáticamente por fecha.
- Las propuestas asíncronas se cancelan al cambiar de fecha o cerrar la edición. Mientras se calcula se bloquea el formulario. Una fecha nueva limpia el grupo anterior para no conservarlo silenciosamente ante un error. Se muestra el error de catálogo real, no un mensaje genérico de fechas.
- Los períodos **nuevos o con fechas modificadas** deben ser lunes–domingo de siete días. Se rechaza cualquier cruce con un registro existente, también borrador, publicado o cancelado. Para esa semana se edita el existente; no se crea una copia.
- El modelo valida estos límites mediante `clean()`, compartido por ModelForm del panel y Django Admin. La creación del panel adquiere el mutex transaccional y bloqueo de tabla **antes** de validar el solapamiento; la edición/Admin ya usan la coordinación existente. Una prueba con dos conexiones simultáneas conserva una sola fila.
- Los intervalos históricos guardados no se convierten ni se invalidan al editar únicamente una nota o grupo; se conserva su período. Si se cambian fechas, se aplica la regla nueva. Tampoco se corrigen duplicados antiguos automáticamente.
- La garantía de duplicados cubre las rutas coordinadas de la aplicación/Admin, no escrituras SQL externas o `objects.create()` sin validación. No se añadió una restricción de exclusión PostgreSQL ni una migración que afectara historia sin autorización. Django Admin conserva su formulario manual; la propuesta dinámica al elegir fecha está en el editor React existente.

## Verificaciones

| Prueba | Resultado |
|---|---|
| Django: rotación + regresión de panel y consulta | **59 pruebas aprobadas** en PostgreSQL aislado |
| Concurrencia | Dos POST simultáneos: respuestas 201 y 400; una fila |
| Migraciones `--check --dry-run` | Sin cambios de esquema propuestos |
| TypeScript y Vite | Compilación aprobada en carpeta privada; aviso conocido de bundle >500 kB conservado |
| Formularios frontend existentes | **27 pruebas aprobadas** |
| Navegador: recorrido de creación/excepción/guardado/publicación | 26 comprobaciones aprobadas |
| Navegador: error real de grupo ficticio inactivo con frontend final | 7 comprobaciones aprobadas; sin selección alternativa ni modificación de filas |
| Regresión de navegador versionada | 9 comprobaciones aprobadas de propuestas pasadas/futuras, año y cancelar |
| Móvil | 390×844, sin desbordamiento horizontal en el formulario y aviso observados; captura revisada |
| Catálogo operativo, solo lectura | Grupo 2 y ambos responsables coinciden con la referencia humana aprobada; cero asignaciones creadas |
| Integridad operativa | 33 tablas idénticas al estado posterior a las seis correcciones de nombres |

Las tres corridas de navegador tienen cobertura parcialmente solapada; no se presentan como 42 escenarios independientes. Las pruebas de Django incluyen fechas extremas anteriores/posteriores, periodicidad, las fechas de referencia, grupo ausente/inactivo, historia preservada, intervalos inválidos, duplicados, excepción, publicación explícita, responsables actualizados, 403 de permisos/CSRF y 409 por versión obsoleta.

Entorno nuevo: `cartelera_rotacion_ficticia_20261121`, rol/propietario `cartelera_validacion`, **http://127.0.0.8:18008**, cookie propia y aviso ficticio. Solo utiliza personas sintéticas. Se probaron una semana publicada ficticia y una excepción en borrador; el grupo desactivado para el ensayo se reactivó al terminar. No se usaron operativa, UAT ni `.6` como destinos de pruebas.

Regresión versionada: `frontend/tests/rotacion-limpieza.js`, para una página ya autenticada de ese entorno ficticio; no contiene credenciales y no guarda registros. Las pruebas Django están en `backend/organizacion/test_rotacion.py`. Los corredores seguros, sesiones, logs, capturas, build y evidencias de lectura real están en `datos-locales/preparacion-operativa-20261119/rotacion-limpieza-20261121/`, fuera de Git y con acceso restringido.

Se reutilizó el corredor de `docs/cierre-operativo/pruebas.md`, con los labels `organizacion.test_rotacion config.test_panel config.test_cartelera`, sin repetir la auditoría integral. Se corrigieron permisos insuficientes del usuario de prueba y un import detectado por TypeScript antes de dar por aprobados los resultados. No se flexibilizaron permisos para pasar las pruebas.

## Estado operativo y siguiente paso

SEM-01 del informe anterior queda resuelto por una propuesta calculada con grupo obligatorio, sin implementar grupo vacío. La semana 23–29 ya tiene **grupo confirmado por la fuente del propietario: Grupo 2**, y el cálculo/read-only contra catálogo coincide. Esto no autoriza cargarla o publicarla en la base operativa.

Permanecen intactas las semanas reales existentes, las 123 apariciones históricas, los 130 A02 históricos y todos los programas. No se aplicó ninguna migración pendiente de otros módulos. No hubo despliegue, push, cambios en UAT/`.6` ni rediseño visual.

El administrador podrá preparar el borrador real de esa semana cuando se autorice específicamente su creación. Publicarla será una acción separada. Mostrar semanas previstas en la página pública, distinguiéndolas de las publicadas, queda como posible mejora posterior: no se incorporó en esta tarea.
