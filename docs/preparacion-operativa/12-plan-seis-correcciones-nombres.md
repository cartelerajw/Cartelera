# Seis correcciones de nombres — plan específico, no ejecución

**Actualización 20/11/2026:** el propietario autorizó expresamente este plan y se completaron las seis operaciones con respaldo, recuperación, pruebas y verificación. Ver [informe de ejecución](13-ejecucion-seis-correcciones.md). El texto siguiente conserva el plan anterior a la autorización; no representa el estado operativo actual ni autoriza reejecutarlo.

Estado: **grafías e identidades aprobadas; aplicación no autorizada**. No se abrió conexión PostgreSQL, generó respaldo, restauró una base ni implementó ejecutor al preparar este plan. No requiere cambiar esquema, permisos, dependencias ni interfaz.

## Alcance cerrado

Únicamente seis valores de `congregacion.Persona.nombre`, sobre seis IDs existentes y distintos. Fuente exacta privada: `conciliacion-grupos-01/aprobacion-humana-01/seis-correcciones-validadas-no-autorizadas.json`, dentro de `datos-locales/preparacion-operativa-20261119/`. Contiene por caso REF, ID, grafía anterior, grafía correcta, evento humano y dependencias FK. Su huella consta en el manifiesto posterior. No incluir nombres o IDs personales en Git.

No crear ni eliminar personas, cambiar IDs, actividad, contactos, usuario, pertenencias, responsables, programas, asignaciones, A02, textos libres o documentos históricos. Ninguna de las 123 apariciones históricas queda autorizada por esta operación.

Cambiar un nombre del catálogo sí modifica su presentación en consultas y documentos generados desde las relaciones existentes, incluidos programas históricos que utilizan ese catálogo. No cambia el texto de un PDF ya exportado ni corrige automáticamente nombres escritos en campos libres. Este efecto debe quedar incluido en la autorización específica.

## Secuencia propuesta

1. **Autorización independiente.** El propietario debe aprobar las seis operaciones por archivo/huella, base/servidor/rol, ventana y responsable. Incluir respaldo, restauración en destino nuevo aislado y escritura acotada. Identificar también al usuario existente al que atribuir la auditoría; no crear una cuenta para esto. La aprobación vigente no cubre ninguna escritura.
2. **Preflight de lectura.** Confirmar checkout y cambios esperados, configuración y metadatos reales de `cartelera`, rol y propietario `cartelera`, `127.0.0.1:5432`. Verificar manifiestos, seis IDs distintos, actividad y valor anterior exacto de cada nombre. Contrastar las 78 identidades y relaciones aprobadas y volver a inventariar dependencias. Detener ante valores inesperados, colisiones con otros nombres, ID ausente, cambio concurrente o discrepancia de alcance; no renormalizar ni reasignar automáticamente.
3. **Respaldo previo.** En carpeta nueva privada con ACL restrictiva, generar `pg_dump` completo en formato custom, sin imprimir credenciales ni incluirlas en comandos o Git. Puede reutilizarse `deploy/backup.py` adaptando host, usuario y carpeta al entorno local; comprobar disponibilidad y versión compatible de las utilidades PostgreSQL antes de usarlo. Registrar código, versiones, huella del plan, hora UTC y SHA-256 del dump. `pg_restore --list` comprueba lectura del catálogo, no recuperabilidad completa.
4. **Recuperación comprobada.** Restaurar el dump en una base nueva, de nombre y propietario explícitamente autorizados, sin sobrescribir la operativa, UAT ni `.6`. Comparar contenido por PK/columnas de las tablas esperadas y verificar las seis preimágenes y relaciones. Normalizar únicamente instantes temporales según tipo, conservando microsegundos y NULL; no omitir autenticación para ocultar diferencias. Aislar el destino y mantener sus datos reales privados. No continuar si falla la recuperación.
5. **Ventana sin escrituras concurrentes.** Acordar una pausa breve de edición. Tras respaldo y ensayo, revalidar valores y relaciones. No se promete igualdad integral antes/después si otros procesos pueden escribir simultáneamente.
6. **Aplicación atómica futura.** En una única transacción, bloquear las seis filas, releer sus valores esperados y modificar exclusivamente `nombre`. Si cualquier condición falla o la cantidad no es exactamente seis, rollback completo. No ejecutar importaciones, migraciones ni guardados masivos de otros modelos. Conservar IDs y dependencias. Este documento no implementa el mecanismo.
7. **Auditoría.** Reutilizar el registro Django existente (`django.contrib.admin.models.LogEntry`), con actor existente autorizado, seis acciones CHANGE y referencia al plan/aprobación. Registrar preimagen y postimagen en evidencia privada protegida. Incluir auditoría en la misma transacción para que un fallo impida confirmar las seis correcciones. La autorización futura debe cubrir estas seis altas de auditoría además de seis cambios de nombre; son la única escritura adicional prevista.
8. **Controles dentro de la transacción.** Seis grafías finales exactas; seis IDs conservados; cero cambios en otros campos de Persona; las otras 72 personas intactas; pertenencias y responsables idénticos; relaciones por IDs conservadas. Confirmar únicamente si todos pasan.
9. **Verificación posterior.** Releer en una conexión nueva, confirmar las seis postimágenes y auditorías, comparar tablas y columnas con la preimagen. Bajo la ventana sin escrituras, las únicas diferencias permitidas serán seis campos `nombre` y seis entradas de auditoría; ninguna diferencia inexplicada. Verificar consulta de grupos y presentación de nombres sin publicar, iniciar sesiones por otra persona o alterar programas. Registrar resultado y cerrar evidencia privada con manifiesto nuevo.

## Reversión y criterios de cierre

- Antes del commit: rollback de toda la transacción ante cualquier fallo.
- Después del commit: detener cambios y presentar diagnóstico. Una reversión de nombres requiere autorización separada, comprobar que siguen las seis postimágenes esperadas y registrar nuevas auditorías; no borrar las anteriores.
- Recuperación desde dump solo bajo autorización específica y preferentemente en base nueva; no restaurar encima de cambios legítimos posteriores. No utilizar una restauración completa como primera respuesta a un error de grafía.
- Cierre: seis correcciones verificadas, cero cambios de IDs o relaciones, seis auditorías, evidencia íntegra y aprobación del resultado. Hasta ejecutar y comprobar esos pasos, conservar **sin aplicar**.

## Pruebas previas a cualquier ejecutor

En entorno aislado con datos ficticios: éxito de seis cambios; ID ausente, nombre anterior inesperado o duplicado provoca cero cambios; fallo al auditar revierte todo; conflicto concurrente se detecta; los demás campos, relaciones y filas permanecen iguales; reejecución no duplica auditorías ni aplica sobre valores distintos. No ejecutar estas pruebas sobre registros operativos. No se modificó el producto ni se repitió su regresión en esta preparación documental.

## Decisión siguiente

Revisar este plan y, únicamente cuando se decida ejecutar, autorizar expresamente el archivo privado de seis operaciones y su huella, el destino de restauración de prueba, el actor de auditoría y la ventana. Las 123 apariciones históricas siguen pendientes de revisión individual.
