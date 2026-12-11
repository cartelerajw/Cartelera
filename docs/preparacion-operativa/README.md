# Etapa 4 — preparación operativa

**Fuente actualizada 03/12/2026:** importadas siete VM hasta 12/01/2027 (año confirmado), cuatro Públicas de diciembre, 12 apoyos, dos Limpiezas y cinco salidas vigentes. Todo programa permanece en borrador; identidades no inequívocas pendientes. Sin sustituir los registros anteriores ni los catálogos aprobados. Agasajos y diferencias de catálogos siguen pendientes de tratamiento. [Detalle y límites de la actualización](../continuidad-local.md).

**Actualización 03/12/2026:** primera carga real autorizada y verificada: Públicas 22 y 29/11, Vida y Ministerio 27/11 a las 19:30 y Limpieza 23–29 con Grupo 2, todos en borrador. Se conservaron los registros anteriores y no se publicó. Identidades sin correspondencia exacta, clasificaciones y demás datos incompletos siguen pendientes. El entorno `.8` permanece ficticio. Ver el [registro de la carga](../continuidad-local.md). Los diagnósticos y restricciones históricas que siguen describen sus respectivos cortes; no son una autorización para extender esta carga.

Actualización: **19/11/2026, America/Montevideo**. Producto de referencia: **`136ed8b`**, conservando sus diez commits locales de cierre. Esta etapa no reinicia arquitectura, auditoría o diseño. Los cambios aquí son documentación y herramientas auxiliares de lectura/revisión; no modifican la aplicación ni el esquema.

**Actualización operativa 20/11/2026:** el propietario autorizó seis correcciones de nombre y seis auditorías, aplicadas y verificadas con respaldo y recuperación probada. Los párrafos de lectura y el inventario del 19/11 describen el corte anterior. Ver [resultado y continuidad](13-ejecucion-seis-correcciones.md).

## Estado

Se ejecutó el diagnóstico de `cartelera`, en `127.0.0.1:5432`, tras autorización **expresa del usuario para solo lectura**. Se verificaron base, rol y propietario `cartelera`, y se utilizó `REPEATABLE READ READ ONLY` con límites de tiempo. No se modificaron registros, cuentas, clasificaciones, programas, permisos, UAT ni producción.

El corte final es del **19/11 a las 22:17:09 -03**, equivalente a `2026-11-20T01:17:09.972489+00:00`. La versión del plan usa UTC; su fecha del día 20 no indica una revisión local de otro día.

| Resultado | Estado |
|---|---|
| Git y cierre técnico | Referencia confirmada; sin repetir 174 tests y 724 comprobaciones históricas |
| Diagnóstico operativo | Ejecutado y agregado sin nombres en esta documentación |
| Revisión privada | 16 CSV, incluido un lote de diez apariciones; propuestas vacías, decisiones pendientes |
| Conciliación | Actualización 20/11: 78 identidades y cinco grupos aprobados; seis nombres aplicados y verificados con seis auditorías; 123 apariciones históricas pendientes |
| A02 | 130 puestos identificados; no reclasificados |
| Programas y vigencia | Inventariados; no hay reuniones/salidas futuras cargadas en el corte |
| Aceptación `.6` | Disponible; 23 tablas de negocio coinciden con la semilla. Una cuenta con último acceso y un registro de sesión no acreditan aceptación |
| Pruebas de esta etapa | 14 pruebas dirigidas de herramientas aprobadas en PostgreSQL aislado; validación de CSV sin conexión aprobada |
| UAT / producción | Planes preparados; ejecución no autorizada |
| Diseño | Pospuesto; sin cambios en Figma, estilos ni componentes |

## Materiales

1. [Estado, autorización y entornos](01-estado-y-entornos.md).
2. [Diagnóstico de datos y prioridades](02-diagnostico-datos.md).
3. [Conciliación supervisada y primer lote](03-conciliacion-identidades.md).
4. [Clasificación A02 y dependencias](04-clasificacion-a02.md).
5. [Programas, vigencia y secuencia de revisión](05-programas-y-vigencia.md).
6. [Responsables y aceptación](06-validacion-responsables.md).
7. [Usabilidad pendiente, sin rediseño](07-usabilidad-pendiente.md).
8. [Plan de promoción a UAT](08-preparacion-uat.md).
9. [Condiciones de producción](09-preparacion-produccion.md).
10. [Rediseño futuro](10-plan-rediseno-futuro.md).
11. [Etapa 4.1: conciliación de personas y grupos](11-conciliacion-personas-grupos.md): 78 correspondencias y vigencia de los cinco grupos aprobadas humanamente; sin diferencias de pertenencia o responsables. Aplicación sin autorizar.
12. [Plan específico de seis correcciones de nombre](12-plan-seis-correcciones-nombres.md): antecedente aprobado y ejecutado posteriormente, con su estado de cierre enlazado.
13. [Resultado de las seis correcciones y continuidad](13-ejecucion-seis-correcciones.md): autorizado y ejecutado el 20/11; respaldo recuperable, ocho pruebas ficticias y verificación íntegra aprobados.
14. [Primera semana operativa: preparación y pruebas aisladas](14-primera-semana-operativa.md): 23–29 confirmado; Guía compatible, 72 comprobaciones en `.7`, cero cargas reales; límites de limpieza/responsabilidades identificados.
15. [Rotación semanal de Limpieza](15-rotacion-limpieza.md): propuesta automática del grupo con ancla 16/11/2026, excepciones independientes y períodos protegidos; pruebas en `.8`, sin carga real.
16. [Cierre funcional de toda la aplicación](16-cierre-funcional-aplicacion.md): 188 tests completos y recorridos actuales de todos los módulos; apertura directa de limpieza mejorada; datos reales, aceptación y producción distinguidos del código.
17. [Formatos de Pública/apoyo y cartografía local](17-formatos-publica-apoyo-mapa.md): tabla específica, Zoom público autorizado, siete funciones de apoyo y 56 territorios/255 puntos en `.8`, sin carga personal real.

Herramientas: [instrucciones y pruebas](herramientas/README.md). No existe comando de aplicación de conciliaciones ni un importador de las decisiones CSV.

## Siguiente acción concreta

La semana **23–29/11/2026 está confirmada**. Su preparación y edición se probaron en `.7`, sin alterar `.6` ni operativa. El Grupo 2 de limpieza está confirmado y se implementó su propuesta por ciclo, probada en `.8`; no hace falta permitir grupo vacío. Revisar fechas efectivas y demás insumos antes de autorizar cargas reales concretas. Las 78 identidades y cinco grupos están aprobados; seis nombres aplicados/verificados. Los 14 lotes históricos (123 apariciones) y los 130 A02 antiguos continúan pendientes, sin bloquear programas nuevos.

En paralelo, el responsable de reuniones debe elegir la semana que se preparará para uso futuro y decidir qué borradores anteriores son históricos. No conviene convertir la finalización de los 130 puestos históricos en requisito automático para comenzar una nueva semana revisada.

Autorizar lectura no autoriza aplicar correspondencias, crear registros, vincular cuentas, clasificar puestos ni publicar. Esas decisiones requieren planes y aprobaciones independientes. La preparación documental tampoco equivale a aceptación operativa ni disponibilidad para producción.
