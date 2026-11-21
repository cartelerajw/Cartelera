# Conciliación supervisada, sin aplicación

**Actualización 20/11/2026:** las 78 identidades y los cinco grupos quedaron aprobados; seis nombres del catálogo se corrigieron con autorización y verificación independientes ([resultado](13-ejecucion-seis-correcciones.md)). **Las 123 apariciones de este plan histórico continúan pendientes y no se aplicaron.** Las huellas y comparación de ocho modelos descritas abajo corresponden al corte anterior a esas correcciones, no al catálogo posterior. Se conservó el plan canónico y se prepararon 14 lotes complementarios privados; no regenerarlo ni heredar aprobaciones automáticamente.

Se reutilizó `preparar_plan_conciliacion`, sin modificar su normalización, candidatos ni localización de destinos. La ejecución tuvo identidad verificada, sesión PostgreSQL con lectura por defecto y transacción `REPEATABLE READ READ ONLY`. No se crearon personas, asignaciones, apoyos, responsabilidades ni precursores.

## Plan actual de revisión

Versión: **`a02-20261120T011209Z`**, generada el 19/11 a las 22:12:09 -03. Huella canónica:

`1b189c26028f61844f8585df7ba8cf87e8172028f4d2acd1df79da830fba7dd9`

Carpeta privada: `datos-locales/preparacion-operativa-20261119/plan-actual-01/`. Mantener `plan.json`, `LEEME.md` y las fuentes intactos. El plan anterior `a02-20261019T012404Z` conserva su huella `f9380e614c0ac5b2a1ba1d02df5fa5fdf3227fdfe9e8479e062ff89d783b2383`; no se sobrescribió su revisión.

| Cola actual | Apariciones | Tratamiento |
|---|---:|---|
| Variantes textuales | 76 | Candidato para contrastar; no confirmación automática |
| Ambiguas / similitud | 37 | Evidencia humana; mantener pendiente si no se resuelve |
| Sin candidato | 8 | Investigar catálogo/procedencia; no crear persona |
| Marcadores / no persona | 2 | Confirmar naturaleza del marcador; no convertirlo en identidad |
| **Total** | **123** | **70 nombres fuente, no 123 personas** |

Dentro de las 123 hay **91 destinos físicos**: 75 puestos y 16 conductores; **32 sin fila destino**: 15 apoyos, 11 responsabilidades y seis precursores. No sumar 32 nuevamente.

Se comprobó también que los 91 destinos físicos son distintos: no hay dos apariciones del plan que representen actualmente la misma fila. El validador conserva el control de contradicciones para futuras revisiones.

La comparación comprobó IDs de aparición conservados, cero diferencias en sus entradas y fuentes con las mismas huellas. También coincide la huella de los **ocho modelos** consultados por el generador histórico; esto no es una comparación de todas las tablas de autenticación o de toda la base. No hay aprobaciones heredadas: 123 pendientes, cero confirmadas, cero aplicadas.

## Primer lote y procedimiento para la hoja de cálculo

El material final está en `matrices-03/`. Hay una matriz completa `00-identidades.csv` y un **subconjunto de diez variantes** `lote-01-variantes.csv`, no diez casos adicionales. Las hojas no contienen contraseñas, correos o listas de teléfonos; sí nombres necesarios para decidir, y por eso son privadas.

1. Conservar originales y trabajar en una copia local. Abrir como UTF-8, separador `;`; conservar IDs como texto.
2. Por `id_aparicion`, revisar nombre fuente, contexto y fuente original. Leer candidato y destino antes de decidir. Un mismo nombre puede requerir decisiones distintas según su aparición.
3. Registrar `decision_revision`: `identidad_confirmada`, `rechazar_propuesta`, `sin_correspondencia`, `marcador_no_persona`, `requiere_investigacion` o `pendiente`.
4. Para confirmar, indicar ID de Persona existente, motivo/evidencia, revisor y fecha. No crear una persona para poder terminar una fila.
5. Si no hay destino físico, la confirmación solo identifica a la persona. La creación del vínculo o registro sigue sin autorización.
6. Registrar las decisiones del lote por ID en una copia de la matriz completa. El validador exige cobertura de las 123 apariciones; no usar el lote parcial como plan completo.
7. Mantener `autorizacion_creacion` y `autorizacion_aplicacion` en `no_concedida` y `estado_aplicacion` en `no_aplicado`. No cambiar columnas de procedencia ni valores actuales.

El [validador de revisión](herramientas/validar_revision.py) no conecta a PostgreSQL. Comprueba cobertura, huella del plan, destino, decisiones, Persona del catálogo del corte, evidencia y contradicciones sobre el mismo destino. No concede permisos ni aplica datos. La validación inicial pasó con **cero errores y 123 pendientes**. No demuestra vigencia futura del catálogo ni la verdad de una identidad: eso requiere revisión humana y nueva comprobación antes de aplicar.

## Plan de aplicación futura — solo preparado

| Paso | Condición |
|---|---|
| Congelar revisión | Plan/huella, IDs exactos, evidencia y autor de cada decisión |
| Simular | Listar por ID valor actual y propuesto, filas existentes frente a altas necesarias; excluir ambiguos, marcadores y conflictos |
| Comprobar | Referencias actuales, actividad de personas y ausencia de cambios concurrentes; no sobrescribir destinos ya resueltos |
| Respaldar | Copia privada íntegra y restauración comprobada en destino nuevo autorizado |
| Autorizar | Operaciones concretas, versión de código/plan/revisión, alcance y responsable; creación independiente cuando corresponda |
| Aplicar | Solo tras permiso nuevo; transacción, permisos y auditoría existentes; sin publicación implícita |
| Verificar | Antes/después por IDs, conservación histórica, recuentos y funcionamiento autorizado |
| Recuperar | Si falla, rollback transaccional; recuperación desde base nueva con autorización, sin pisar cambios posteriores de terceros |

La simulación actual basada en **decisiones confirmadas** tiene cero operaciones: no hay confirmaciones ni autorización de aplicación. Los candidatos textuales no se presentan como cambios aprobados. No se implementó comando de aplicación ni fusión.

Antecedentes vigentes: [procedimiento](../procedimiento-conciliacion-nombres.md) y [revisión por aparición](../revision-identidades-responsables.md). Los estados Aplicado/Verificado pertenecen a una fase futura autorizada, no a esta revisión.
