# Estado de Cartelera Digital — 12 de octubre de 2026

**Actualización 18/10, vigente:** el usuario acepta el cierre técnico de A02: implementado, migración aplicada,130 asignaciones conservadas y clasificaciones previas Por definir,publicación/permisos/auditoría verificados y139 pruebas aprobadas. La validación con responsables sigue pendiente; Vida y Ministerio NO está aprobado para uso operativo. Se prepararon [materiales de sesión y revisión de datos](preparacion-validacion-responsables.md), sin ejecutarla ni modificar datos operativos. El plan privado solo está aprobado como documento de revisión; no aplicar correspondencias. El resto de este documento conserva su fecha histórica.

**Actualización 14/10:** implementados editores integrados y migraciones locales, teléfonos por manzana restringidos a conductor telefónico en el día y campañas/mapa. El listado de editores pendientes más abajo es histórico y queda sustituido por [estado y límites actuales](editores-integrados.md). Siguen pendientes validación humana de formatos/operación, carga real, respaldo externo y despliegue autorizado.

Actualización 13/10: el mapa SVG fue sustituido por Leaflet con calles OpenStreetMap, manteniendo límites/manzanas y lista accesible. Vistas operativas restringidas por salidas publicadas y último trabajo registrado. 76 pruebas Django/PostgreSQL y compilación aprobadas; navegador contra base ficticia aislada, retirada al terminar. Teléfonos por manzana y campañas solo diseñados, sin cambios de esquema. Ver [mapa](mapa-territorios.md). El resto del informe conserva su fecha original.

Informe basado en código/documentación local, estado Git y consultas de solo lectura a PostgreSQL. No se desplegó, importó ni modificó información operativa al preparar este informe.

## Dónde estamos

Etapas 1 y 2 realizadas; Etapa 3 tiene implementación funcional local y continúa su refinamiento de formatos/usabilidad. La aplicación no está terminada para operación definitiva ni preparada para producción. El sitio anterior permanece intacto.

No se asigna un porcentaje: las pruebas técnicas, la validación de formatos, los datos y la operación en un servidor son condiciones diferentes.

## Qué existe

| Área | Estado comprobado |
| --- | --- |
| Arquitectura | Django/DRF/ORM, React/TypeScript/Vite, PostgreSQL y sesiones/CSRF; un repositorio, sin servicios adicionales obligatorios |
| Dominio | 17 modelos en cuatro aplicaciones: personas/grupos/precursores, predicación/territorios, reuniones/asignaciones/apoyo, limpieza/responsabilidades |
| Consulta | Nueve consultas públicas, filtros e histórico, impresión y PDF de predicación; ficha propia y datos privados por permisos |
| Edición | Panel React con 17 tareas, búsqueda, Crear nuevo, Editar, borradores/publicación, validaciones, registro del autor y protección de conflictos |
| Configuración avanzada | Django Admin para cuentas, permisos, vínculo de fichas y geometrías avanzadas |
| Programas como base | Reutilización de reuniones/salidas; nueva fecha, borrador inicial, original intacto; copia de partes de reuniones sin personas ni apoyo |
| Diseño | Portada fotográfica basada en sitio actual; primera adaptación de subpáginas, colores por sección, Mes/año y móvil |
| Exhibidores | Consulta pública temporalmente oculta; modelos, API y tarea administrativa conservados, no eliminados |
| Territorios | Leaflet/OpenStreetMap, límites/puntos GeoJSON, selección, callejero y vistas operativas por permisos; importador existente, sin editor cartográfico avanzado |
| Producción | Configuración/env, scripts de compilación/migración/arranque, Nginx/Gunicorn/systemd y procedimientos preparados; ningún recurso Oracle creado |
| Copias | Script local, timer preparado y diseño de cifrado/retención/transferencia/restauración; sin almacenamiento externo operativo |

## Verificaciones y límites

- Última suite: 73/73 pruebas Django con PostgreSQL en Windows. Se ejecutó antes de este informe; no se repitió aquí.
- TypeScript, Vite y pruebas de calendario aprobadas en las entregas recientes.
- Chromium: consultas públicas, panel, creación/publicación/edición, privacidad y móvil. Según el ensayo, se usó una base artificial independiente o respuestas artificiales en navegador; no fueron validaciones de datos reales.
- Una versión anterior de la aplicación pasó 55 pruebas también en Ubuntu local. Se ensayó Nginx/Gunicorn/HTTPS artificial y login/CSRF/persistencia sobre una base restaurada.
- Copia, checksum, cifrado/descifrado y restauración Linux local compararon 31 tablas: 30 de aplicación y una de ensayo. No equivalen a recuperación desde almacenamiento externo.
- Wheels Linux ARM64/Python 3.12 disponibles; ejecución nativa ARM y verificación completa de la versión actual en el servidor final pendientes.

Comprobación de este informe: **0 registros operativos en los 17 modelos de dominio**, **1 cuenta local**, Administrador activo, `migrate --check` aprobado y `makemigrations --check --dry-run` sin cambios. La base sí conserva tablas/registros de autenticación, permisos, sesiones y migraciones; no está vacía técnicamente.

Git: los cambios recientes están modificados/sin seguimiento en la copia de trabajo, sin commit. Último commit local: b8611f1, documentación de continuidad. No se comprobó el estado remoto de GitHub para este informe. No debe considerarse respaldado el avance reciente en GitHub hasta revisarlo, confirmar que no contiene secretos y publicarlo.

## Qué falta de desarrollo y diseño

1. Concretar los cambios deseados respecto a los formatos antiguos: secciones, orden, columnas y campos de predicación, Vida y Ministerio y reunión pública.
2. Preparar los primeros programas base/estructuras aprobados. Hoy no hay un programa real almacenado del que partir.
3. Implementar el editor integrado del programa completo. Actualmente encabezado, partes, asignaciones y apoyo se gestionan mediante tareas distintas; no hay todavía una pantalla de completar toda la reunión de una vez.
4. Afinar cada subpágina según su formato propio. La adaptación actual es una primera pasada común, no una reproducción final de todos los programas.
5. Probar con los responsables que hoy usan Excel y ajustar pasos/etiquetas. Esa validación humana no ocurrió todavía.

Usar como base conserva textos anteriores que deben revisarse; no genera ni confirma automáticamente el contenido de la siguiente semana.

## Qué falta de datos y operación

Elegir carga manual inicial e historial a migrar; obtener exportaciones completas y resolver fuentes aún pendientes, años e identidades. Ensayar importación separada, comprobar procedencia y conciliar cantidades antes de aplicar. El importador geográfico no es una migración general del historial.

Crear cuentas operativas, vincular fichas y asignar roles a responsables. No dar superusuario a todos. La ficha propia está implementada, pero todavía no existen personas/grupos/programas reales cargados.

Revisar y guardar el trabajo en commits; publicar en GitHub dentro del alcance acordado cuando corresponda. No se realizó commit/push en este informe.

## Qué falta para producción

Oracle Always Free es la opción principal, no una infraestructura existente. Región, capacidad/cuotas, dominio y destino externo de copias permanecen pendientes por decisión del usuario. Antes de crear recursos: presentar alternativas/costos/limitaciones y obtener aprobación.

Después: instalar/configurar VM, servicios, PostgreSQL local, firewall, DNS, HTTPS/renovación, secretos y permisos; probar ARM y todos los flujos de la versión final. Configurar mantenimiento y responsables.

**Condición de salida obligatoria:** copia automática cifrada fuera de la VM operativa y al menos una restauración completa desde ese destino. Hoy no se cumple. El timer local y el ensayo de recuperación no bastan.

No hay autorización para crear infraestructura, desplegar, importar datos reales o sustituir el sitio anterior por este informe.

## Orden recomendado

Primero cerrar formatos y editor integrado; después validar con responsables y consolidar código en Git. A continuación acordar/ensayar carga de datos y definir alojamiento/copias. Finalmente, con aprobación, desplegar y verificar operación completa antes de reemplazar la fuente actual.

Referencias: [continuidad](continuidad-local.md), [panel](panel-de-trabajo.md), [uso](uso-aplicacion.md), [despliegue](despliegue.md), [decisiones de alojamiento](decisiones-alojamiento.md) y [copias](copias-seguridad.md).
