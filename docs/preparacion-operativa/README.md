# Etapa 4 — preparación operativa

Actualización: **19/11/2026, America/Montevideo**. Producto de referencia: **`136ed8b`**, conservando sus diez commits locales de cierre. Esta etapa no reinicia arquitectura, auditoría o diseño. Los cambios aquí son documentación y herramientas auxiliares de lectura/revisión; no modifican la aplicación ni el esquema.

## Estado

Se ejecutó el diagnóstico de `cartelera`, en `127.0.0.1:5432`, tras autorización **expresa del usuario para solo lectura**. Se verificaron base, rol y propietario `cartelera`, y se utilizó `REPEATABLE READ READ ONLY` con límites de tiempo. No se modificaron registros, cuentas, clasificaciones, programas, permisos, UAT ni producción.

El corte final es del **19/11 a las 22:17:09 -03**, equivalente a `2026-11-20T01:17:09.972489+00:00`. La versión del plan usa UTC; su fecha del día 20 no indica una revisión local de otro día.

| Resultado | Estado |
|---|---|
| Git y cierre técnico | Referencia confirmada; sin repetir 174 tests y 724 comprobaciones históricas |
| Diagnóstico operativo | Ejecutado y agregado sin nombres en esta documentación |
| Revisión privada | 16 CSV, incluido un lote de diez apariciones; propuestas vacías, decisiones pendientes |
| Conciliación | Plan nuevo contrastado con el histórico; cero identidades confirmadas y cero aplicaciones |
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

Herramientas: [instrucciones y pruebas](herramientas/README.md). No existe comando de aplicación de conciliaciones ni un importador de las decisiones CSV.

## Siguiente acción concreta

Revisar en privado **el primer lote de diez variantes**, indicando por aparición confirmar identidad, rechazar propuesta o dejar pendiente, con motivo/revisor/fecha. Luego registrar esas decisiones por ID en la matriz completa. Las 123 filas no se aprueban en bloque por tener un candidato textual.

En paralelo, el responsable de reuniones debe elegir la semana que se preparará para uso futuro y decidir qué borradores anteriores son históricos. No conviene convertir la finalización de los 130 puestos históricos en requisito automático para comenzar una nueva semana revisada.

Autorizar lectura no autoriza aplicar correspondencias, crear registros, vincular cuentas, clasificar puestos ni publicar. Esas decisiones requieren planes y aprobaciones independientes. La preparación documental tampoco equivale a aceptación operativa ni disponibilidad para producción.
