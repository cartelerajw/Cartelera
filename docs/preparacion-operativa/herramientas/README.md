# Herramientas auxiliares de lectura y revisión

No forman parte de la aplicación ni introducen endpoints. No contienen credenciales, no aplican conciliaciones y no actualizan modelos. Usan biblioteca estándar y dependencias ya existentes. Todo resultado identificable debe permanecer en `datos-locales`, con permisos privados.

## Diagnóstico autorizado

El 19/11 el usuario autorizó exclusivamente el diagnóstico de `cartelera`, en `127.0.0.1:5432`, rol/propietario `cartelera`. Una bandera de línea de comandos **no sustituye esa autorización**. No cambiar el destino a UAT/aceptación por conveniencia.

Desde la raíz, con la configuración real ya existente y sin imprimir su contenido:

```powershell
$env:PYTHONPATH = "$PWD/datos-locales/cierre-integral-20261118/dependencias"
backend/.venv/Scripts/python.exe docs/preparacion-operativa/herramientas/diagnosticar.py `
  --autorizar-lectura --autorizacion-ref "Referencia de la autorización expresa" `
  --base-esperada cartelera --rol-esperado cartelera --propietario-esperado cartelera `
  --salida datos-locales/preparacion-operativa-20261119/NUEVO-CORTE
```

El comando rechaza configuración/identidad/propietario/host/puerto distintos y cualquier transacción no protegida. Usa `REPEATABLE READ READ ONLY`, timeout de consulta 20 s y espera de bloqueo 3 s. No guarda sesiones Django ni invoca métodos de escritura. Los teléfonos se cuentan sin seleccionar números; no se consultan contraseñas ni hashes.

Genera `resumen.json` agregado y `detalle-privado.json` con nombres/IDs/procedencia mínima de revisión. No copia notas privadas, contactos ni accesos virtuales. Reutiliza normalización del generador existente, validación A02, control de contenido de publicación y validadores actuales de geometría/coordenadas. No convierte los avisos de duraciones/apoyo en obligaciones nuevas.

La salida debe ser nueva. No repetir una ejecución para sobrescribir evidencias; usar otra carpeta si hay una razón para actualizar el corte. No se crean usuarios ni se conceden roles de base de datos.

## Plan existente, reutilizado

`backend/congregacion/management/commands/preparar_plan_conciliacion.py` sigue siendo el generador del plan, sin opción de aplicación. En esta etapa se ejecutó con guarda previa de identidad y `default_transaction_read_only=on`; el comando abre su propia transacción `REPEATABLE READ READ ONLY`. Wrapper privado: `actualizar-plan-lectura.py` en la carpeta de esta preparación.

No ejecutar un generador sobre otro entorno ni regenerar encima del plan aprobado para revisión. Cada versión tiene nueva huella y no hereda decisiones. Ver [procedimiento existente](../../procedimiento-conciliacion-nombres.md).

## Matrices de revisión, sin conexión

```powershell
backend/.venv/Scripts/python.exe docs/preparacion-operativa/herramientas/matrices.py `
  --diagnostico datos-locales/preparacion-operativa-20261119/diagnostico-02 `
  --plan datos-locales/preparacion-operativa-20261119/plan-actual-01/plan.json `
  --salida datos-locales/preparacion-operativa-20261119/NUEVA-REVISION
```

No volver a generar `matrices-03`: ya es la referencia entregada. El preparador comprueba huella del plan y candidatos/destinos frente al catálogo del corte. Exporta 16 CSV, incluyendo un lote que es subconjunto de diez casos. Todos empiezan pendientes; propuestas vacías, autorizaciones no concedidas y aplicaciones no realizadas. Conservar IDs como texto. Se neutralizan celdas con prefijos de fórmula; el JSON original conserva el texto fuente.

## Validar una copia de decisiones

```powershell
backend/.venv/Scripts/python.exe docs/preparacion-operativa/herramientas/validar_revision.py `
  --plan datos-locales/preparacion-operativa-20261119/plan-actual-01/plan.json `
  --catalogo datos-locales/preparacion-operativa-20261119/diagnostico-02/detalle-privado.json `
  --revision datos-locales/preparacion-operativa-20261119/MI-COPIA-COMPLETA.csv `
  --salida datos-locales/preparacion-operativa-20261119/NUEVO-REPORTE.json
```

Solo valida la matriz completa de identidades; no importa las otras hojas. Comprueba ID/cobertura, plan, destino, decisión, Persona del corte, evidencia mínima, contradicciones y ausencia de autorización/aplicación inventadas en una celda. Devuelve código distinto de cero si encuentra errores. No consulta una base actual, no verifica semánticamente la evidencia humana ni autoriza aplicación. La validación inicial aprobada describe **123 pendientes**, no 123 identidades aprobadas.

## Pruebas proporcionadas

Se ejecutaron **14 pruebas dirigidas** en `test_cartelera_cierre_20261118`:

```powershell
$env:PYTHONPATH = "$PWD/datos-locales/cierre-integral-20261118/dependencias"
backend/.venv/Scripts/python.exe datos-locales/cierre-integral-20261118/suite.py docs/preparacion-operativa/herramientas
```

Incluyen rechazo de escritura por PostgreSQL, rechazo de contexto sin READ ONLY, A02 con asignado/Por definir, duración pendiente no obligatoria, exclusión de contactos, integridad del plan, aislamiento de archivos, neutralización de fórmulas, cobertura duplicada, evidencia/Persona requerida, autorización falsa y catálogo/destino desactualizados. El corredor tiene guardas de base y propietario; no sustituirlo por `manage.py test` apuntando a una base operativa.

Logs privados: `pruebas-herramientas-entrega.log`, `validacion-revision-entrega.json`, `verificacion-matrices.json`. No se repitió la suite completa del producto porque no se modificaron sus componentes ni reglas. Las pruebas anteriores del cierre permanecen como evidencia histórica.
