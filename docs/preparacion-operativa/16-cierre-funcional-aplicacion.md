# Cierre funcional local de Cartelera Digital — 21/11/2026

Alcance confirmado por el propietario: **toda Cartelera Digital**. Estado alcanzado: núcleo funcional existente implementado y regresión local aprobada en los escenarios descritos. No equivale a aceptación humana, contenido operativo completo, compatibilidad con todo documento posible o disponibilidad para producción. No se repitió la auditoría integral ni se amplió la arquitectura.

## Implementación y verificación por área

| Área | Funcionalidad disponible | Evidencia y límite práctico |
|---|---|---|
| Consulta pública | Portada y secciones, programas, grupos, apoyo, precursores, responsabilidades, limpieza, mapa y PDF | Recorrido anónimo de diez secciones en 1280×900 y 390×844, sin controles de edición ni errores JS observados |
| Vida y Ministerio | Importación de Guía compatible, actividades/roles/puestos/duraciones, apoyo, borrador, vista previa, A02, publicación/corrección | Suite completa y recorrido integrado actual; importación completa de la semana 23–29 verificada en el informe 14. Fechas/participantes reales y clasificación del programa nuevo pendientes |
| Reunión Pública | Editor específico, crear/reutilizar, temas, participantes, apoyo, borrador/publicación/corrección | Recorrido integrado actual y recorrido semanal completo del informe 14; no se impone el fixture como formato obligatorio real |
| Predicación | Semana, presencial/telefónica, conductores/auxiliares, direcciones públicas, lugares, territorios, PDF y correcciones atómicas | Regresión integrada actual; prueba semanal completa anterior y tests backend actuales. No se inventaron salidas reales |
| Personas y grupos | Catálogos, pertenencias, responsables, búsqueda y edición por renglón | CRUD/permisos/concurrencia de catálogos; 78 identidades y cinco grupos ya aprobados, seis nombres corregidos con autorización anterior |
| Mi ficha y teléfonos | Ficha propia, grupo y asignaciones; teléfonos solo para conductor asignado el día de salida telefónica | Suite actual con perfiles ficticios y fecha controlada. Las cuentas operativas y sus vínculos no se crean automáticamente |
| Territorios | Mapa, selección, catálogos de territorios/manzanas, campañas, historial de trabajo y restricciones con acceso correspondiente | Suite actual y consulta pública; polígonos/proveedor probados previamente. En este recorrido las imágenes externas del mapa se simulan: no se certifica disponibilidad del proveedor |
| Limpieza | Ciclo de cinco grupos, propuesta al crear, excepciones, responsables de catálogo, duplicados protegidos y publicación explícita | Rotación probada y mejora de apertura directa descrita abajo; no hay semanas reales nuevas |
| Apoyo y responsabilidades | Apoyo integrado por reunión y catálogo permanente editable | Catálogos y editores comprobados. El catálogo permanente requiere persona y no es un programa semanal en borrador; esto se conserva |
| Administración | 18 tareas, Django Admin avanzado, permisos y auditoría existentes | CRUD, reapertura, conflicto y escrituras negativas para las 18 tareas. Móvil de todas ellas comprobado sin guardar |
| Integridad y recuperación | Control transaccional/optimista, validaciones, auditoría, respaldos y restauración documentados | Suite actual; recuperación local de 33 tablas verificada anteriormente, no repetida aquí. Respaldo externo todavía pendiente |

No se incorporaron notificaciones, nuevos sistemas de versiones, autoguardado, importaciones ambiguas, generador de esquinas o nuevas integraciones. Las mejoras opcionales y el rediseño continúan fuera de este cierre. Exhibidores conserva su situación previa, sin reintroducirlo en la navegación pública.

## Mejora completada en este cierre

Cuando se elige una semana de Limpieza ya existente, el formulario ahora permite **Abrir semana guardada** directamente desde el aviso, sin cancelar para buscarla entre páginas de registros. Pide descartar cambios locales mediante el control existente, recupera la fila mediante la consulta autorizada del panel y conserva grupo, estado, datos y versión. Solo aparece con permiso de edición.

Abrir no guarda ni publica. El estado de carga indica «Abriendo semana guardada», sin presentarlo como guardado. Si falla la lectura, conserva los campos del formulario nuevo y permite reintentar. Cancelar después de abrir recupera el listado, sin modificar la fila. Se mantienen las comprobaciones de permisos del servidor, CSRF y `If-Match` para cualquier escritura posterior.

Regresión versionada ampliada: `frontend/tests/rotacion-limpieza.js`, ejecutada con sesión ficticia propia de `.8`. Comprueba apertura, conservación de grupo/estado, error de lectura simulado, reintento y cancelación sin escritura.

## Resultados ejecutados con el candidato actual

| Verificación | Resultado |
|---|---|
| Suite Django completa: config, congregacion, predicacion, reuniones y organizacion | **188 pruebas aprobadas**, PostgreSQL aislado |
| Migraciones `--check --dry-run` | Sin cambios propuestos |
| TypeScript y build Vite final | Aprobados; aviso conocido de bundle >500 kB conservado |
| Formularios frontend | **27 pruebas aprobadas** |
| Calendario frontend | **1 prueba aprobada** |
| 18 tareas por API | Crear 201, guardar 200, reabrir con datos coincidentes, versión obsoleta 409 y escrituras sin permiso 403 |
| Tres editores integrados | 20 comprobaciones aprobadas de edición, cancelar, guardar, errores, historial, vista previa y corrección |
| Consulta pública | 85 comprobaciones aprobadas de API/páginas/PDF y rechazo anónimo de rutas restringidas |
| Catálogos en móvil | 111 comprobaciones aprobadas en 390 y 320 px; abrir/editar/cancelar las 18 tareas, cero escrituras |
| Limpieza y apertura directa | 14 comprobaciones finales aprobadas; incluyen error de lectura/reintento sin alterar asignaciones |
| Datos operativos | Las 33 tablas coinciden con el estado posterior a las seis correcciones autorizadas; cero escrituras nuevas |

Los 188 tests incluyen la cobertura dirigida de la rotación anterior: no sumar 59 nuevamente. Los recorridos de navegador incluyen comprobaciones parcialmente solapadas y no se convierten en un número de escenarios independientes. Los datos de prueba de los 18 catálogos se crearon solo en `.8`; se adaptó el período ficticio de Limpieza a un lunes–domingo para cumplir la nueva regla.

Entorno utilizado: `cartelera_rotacion_ficticia_20261121`, rol/propietario `cartelera_validacion`, origen loopback **http://127.0.0.8:18008**, cookie y aviso propios. El build nuevo se escribió en su carpeta privada. **No se consultó ni modificó `.6` o UAT**, ni se sustituyó el build de esos entornos. No se inició sesión en nombre de participantes reales.

Evidencia privada: `datos-locales/preparacion-operativa-20261119/cierre-funcional-20261121/`, con logs de suite/build/formularios/calendario, resultados de catálogos, corredores y resultados de navegador, comprobación de integridad operativa y manifiesto. Se reutilizó el corredor de cierre existente, con el overlay de dependencias ya comprobado. No se instalaron dependencias ni se cambiaron modelos/migraciones en esta mejora.

## Pendientes para declarar uso operativo, separados del código

1. **Primera carga real autorizada.** La semana 23–29 está confirmada y sus estructuras preparadas, pero no tiene todavía registros operativos nuevos. Confirmar fechas efectivas, temas y salidas conocidas; después autorizar borradores concretos, sin exigir todos los participantes desde el inicio. Publicación independiente cuando cumplan las validaciones.
2. **Usuarios operativos y vínculos.** Decidir quién utilizará cada rol y Mi ficha. Autorizar altas/vínculos/credenciales con alcance exacto; no generar cuentas definitivas para completar una lista de tareas.
3. **Aceptación con responsables.** Ejecutar las sesiones ya documentadas y registrar los resultados humanos reales. No convertir estos tests ni el comentario previo de comodidad del propietario en aceptación formal de todos los responsables.
4. **Contenido y calidad.** Las 123 apariciones y 130 puestos históricos siguen pendientes, pero no bloquean una semana nueva. Revisar datos actuales y las advertencias geográficas antes de utilizarlos; no borrar ni conciliar historia sin autorización.
5. **Producción.** Elegir infraestructura/región/dominio, HTTPS y respaldo externo automático cifrado con restauración comprobada; aceptación y autorización de despliegue previas. No se configuró Oracle ni se promete disponibilidad o costo permanente de USD 0.

Por tanto, se puede afirmar que la funcionalidad principal disponible pasó esta validación local; **no que la cartelera esté ya al 100 % operativa con información real o publicada**. Las limitaciones conocidas de cambios no guardados, respuesta perdida tras COMMIT, longitud de formularios y proveedor de mapas siguen documentadas; no apareció otro bloqueo reproducible en los recorridos actuales.

## Primer paso operativo concreto preparado, sin ejecutar

Plan privado `plan-primer-borrador-real-no-autorizado.json`: alta exclusiva de **Limpieza 23/11/2026–29/11/2026, Grupo 2, estado borrador, notas vacías**, sobre el ID existente de grupo confirmado. Incluye destino/rol, comprobación de ausencia de solapamiento y del catálogo, respaldo previo recuperable, permisos del actor y verificación/auditoría posterior. No publica ni autoriza ninguna otra semana o programa. Su estado sigue **no_concedida / sin_aplicar**.

La exigencia de una autorización independiente y concreta para escrituras operativas proviene de las instrucciones del propietario para la primera semana. El pedido de completar la aplicación se ejecutó como implementación y pruebas locales, manteniendo esa restricción. No se creó un ejecutor que eluda las reglas o aplique el plan por defecto.
