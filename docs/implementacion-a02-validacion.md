# A02: puestos requeridos y revalidación de Vida y Ministerio

**Seguimiento posterior:** el usuario acepta A02 como técnicamente completado para los escenarios evaluados. La validación operativa continúa pendiente. Próximo entregable preparado: [prueba con responsables y revisión de datos](preparacion-validacion-responsables.md); no se atribuyen resultados a usuarios reales ni se aprueban correspondencias del plan.

18/10/2026, Montevideo (ejecuciones terminadas el 19/10 UTC). Implementación autorizada mediante el texto adjunto del usuario. A02 completado y probado localmente. La conciliación está preparada para revisión, sin aplicación. Esto no constituye aprobación de uso operativo ni preparación para producción.

## Esquema y migración

Único campo nuevo: `Asignacion.requerido`, booleano nullable con `default=None` y `blank=True`. Este último permite que los formularios y `full_clean()` acepten el estado pendiente en borradores; no introduce otra columna ni otra regla de obligatoriedad. No hay modelos nuevos.

`backend/reuniones/migrations/0003_asignacion_requerido.py` contiene exclusivamente `AddField`. Se probó en PostgreSQL aislado, retrocediendo a 0002, creando asignaciones ficticias en reuniones borrador/publicadas y avanzando a 0003. Se conservaron participantes, puestos y estados; todos los valores nuevos quedaron NULL.

Después se aplicó sobre la base local, conforme a la autorización explícita. Antes se comprobó el nombre de la base y que el plan pendiente contenía únicamente esta migración. Se generó un respaldo PostgreSQL en formato personalizado bajo una instantánea consistente de solo lectura, se restauró en una base temporal y se compararon filas/conteos/huellas de las **33 tablas públicas**, incluidas autenticación y relaciones intermedias. La restauración coincidió y la base temporal fue retirada.

Respaldo privado: `datos-locales/copias/antes-a02-20261019-011519.dump`, manifiesto con el mismo nombre y extensión `.json`. No sustituye una copia externa. Después de la migración y otra vez al finalizar las pruebas se compararon las 33 tablas, excluyendo únicamente la columna añadida y el registro de migración esperado: **datos anteriores idénticos; 130 asignaciones conservadas, 130 clasificaciones NULL**. No se clasificaron puestos operativos ni se publicaron programas reales.

## Reglas y vías de escritura

| Clasificación | Participante | Borrador | Publicar/corregir |
|---|---|---|---|
| Por definir / NULL | Cualquiera | Permitido | Bloqueado |
| Sí / True | Pendiente | Permitido | Bloqueado |
| Sí / True | Asignado | Permitido | Permitido si cumple las demás validaciones |
| No / False | Pendiente o asignado | Permitido | Permitido si cumple las demás validaciones |

La regla compartida reside en `reuniones/publicacion.py`; la usan el editor integrado, el panel y Django Admin. Los errores identifican actividad, título, número de puesto y rol. Las correcciones de publicados siguen requiriendo la acción y confirmación explícitas del editor integrado; panel y Admin no permiten modificar esos programas por una vía alternativa. No hay botón de excepción. Los avisos sobre apoyo y duraciones se conservan sin exigir siete funciones ni inventar minutos.

El editor React muestra **Necesario para publicar: Por definir / Sí / No** en cada puesto. Distingue clasificación pendiente, participante pendiente, requerido incompleto y opcional. Los borradores conservan los tres estados al reabrir. La API integrada entrega booleano/null; omitir el campo al actualizar un puesto existente conserva su valor, mientras que un puesto nuevo sin campo queda NULL. El panel usa las opciones del formulario Django (`unknown`, `true`, `false`) y admite null explícito como pendiente.

Los puestos nuevos de la Guía y de plantillas sin decisión explícita quedan NULL. Reutilizar un programa conserva la clasificación ya definida, limpia participantes por defecto y no altera el original. No se deduce obligatoriedad del PDF, rol, título, sección o posición.

## Permisos, auditoría y concurrencia

Clasificar exige los permisos de edición ya existentes: no se creó ni otorgó un permiso nuevo. Editor integrado mantiene sus controles sobre reunión/partes/asignaciones; panel y Admin comprueban `reuniones.change_reunion` para clasificar además de sus permisos de tarea. En Admin, el campo pasa a lectura sin ese permiso y un POST forjado se rechaza. Se probó con cuentas ficticias de permisos limitados.

Cada cambio efectivo de clasificación registra usuario, asignación, valor anterior y nuevo en `LogEntry`. Su representación es `Puesto ID`, sin nombres/contactos ni acceso virtual. Los guardados siguen siendo transaccionales. Las versiones incluyen la clasificación: un token anterior a un cambio recibe 409, sin sobrescribirlo. La política C01 de acceso virtual no se amplió ni se cambiaron grupos operativos.

## Pruebas y recorrido completo

- **139/139 pruebas Django** aprobadas; 13 nuevas de puestos/migración y tres del plan, sobre las 123 anteriores. Incluyen la matriz de publicación, borradores/reapertura, omisión compatible, permisos de panel/Admin, auditoría anterior/nuevo, conflictos, correcciones, copia, Guía y publicación alternativa. Tras ampliar la comprobación de POST no autorizado en Admin se repitieron sus 13 pruebas satisfactoriamente.
- `makemigrations --check --dry-run`: sin cambios adicionales.
- Compilación TypeScript/Vite aprobada; calendario 1/1 y formularios 4/4 aprobados. Sin dependencias nuevas.
- Navegador Chromium → React 15174 → Django 18001 → PostgreSQL `cartelera_validacion_vm_20261018`, exclusivamente con cuatro cuentas temporales y 24 personas ficticias.

Se usó el PDF facilitado `mwb_S_202611.pdf`, semana **9–15/11/2026**, reunión excepcional confirmada del martes 10 a las 19:30. El analizador reconoció nueve semanas; la elegida produjo 16 actividades y 15 puestos, inicialmente todos NULL. Se revisaron las secciones y orden, y se conservaron duraciones conocidas y pendientes sin inventar contenido oficial. Se completaron participantes y siete apoyos como elecciones ficticias, no como nuevas obligaciones.

El primer borrador se cerró/reabrió con igualdad exacta del documento. Publicar con NULL devolvió 400; clasificar Sí dejando un participante vacío devolvió 400 con contexto. Se prepararon después 14 puestos requeridos asignados y uno opcional vacío; guardado/reapertura conservaron exactamente esa clasificación. Tema vacío y duración cero también fueron rechazados.

Se revisó la vista previa, se canceló una confirmación sin escribir y se publicó únicamente en la base ficticia. La corrección cambió título y participante: la respuesta pública anterior permaneció idéntica durante la preparación y al cancelar; solo se sustituyó tras confirmar. Se mantuvo un solo programa público. Un cambio de otro editor produjo 409, conservó el formulario local y refrescó el catálogo. La copia posterior conservó 14 Sí y un No, limpiando personas, apoyo y fecha; no se guardó esa copia.

El editor y lector sin permiso no recibieron el acceso virtual en documento/panel/Admin ni pudieron consultarlo por la ruta privada (403). Guardados y corrección por omisión conservaron el marcador privado del entorno ficticio. Vista previa y consulta pública anónima no expusieron acceso, teléfonos ni correos. La auditoría tampoco contenía el marcador privado.

En escritorio 1280×900 y móvil 390×844, error visible con foco y cambios conservados; búsqueda de persona por teclado; historial devuelve foco con Escape/Cerrar; aviso de apoyo no bloqueante; guardado visible. Barra móvil de aproximadamente 193 px y sin desbordamiento horizontal. La pantalla sigue siendo larga: esta prueba técnica no reemplaza una sesión con responsables reales.

Evidencia local ignorada por Git: `output/validacion-vm/a02-evidencia-browser.log`, `a02-reutilizacion-browser.log`, `a02-verificacion-final.json`, `a02-puestos-movil.png` y `a02-previa.png`. Los 400/403/409 provocados son resultados esperados, no errores pendientes de la aplicación.

Al terminar se retiraron la base ficticia, sus cuatro cuentas, la credencial temporal, el navegador y los servicios 18001/15174. Django principal fue reiniciado en 8000 con A02. Las evidencias y el respaldo local se conservan privados.

## Plan privado de conciliación

Comando nuevo, exclusivamente de lectura: `python manage.py preparar_plan_conciliacion`. Lee las fuentes privadas conservadas del 16/10 y los destinos actuales en transacción `REPEATABLE READ READ ONLY`. No tiene opción de aplicar. Fuentes y salida deben quedar dentro de `datos-locales`; no sobrescribe planes existentes.

Plan presentado: **`a02-20261019T012404Z`**.

Huella canónica SHA-256: **`f9380e614c0ac5b2a1ba1d02df5fa5fdf3227fdfe9e8479e062ff89d783b2383`**.

Carpeta privada: `datos-locales/planes-conciliacion/plan-20261019T012404Z/`.

| Resultado | Apariciones |
|---|---:|
| Coincidencia exacta | 0 |
| Variante textual | 76 |
| Ambigua / similitud que requiere revisión | 37 |
| Sin candidato | 8 |
| Marcador, no persona | 2 |
| Total | 123 |

Corresponden a 70 nombres fuente, no a 123 personas. Hay 91 destinos físicos identificados (75 puestos y 16 conductores) y 32 apariciones sin registro físico creado (15 apoyos, 11 responsabilidades y seis precursores), con localizadores y contexto explícitos. Estos últimos no se presentan como filas existentes. En este corte no había destinos ya asignados; el generador y sus pruebas sí detectan esa situación y conservan el valor actual sin proponer sobrescritura.

Para revisar, abrir **LEEME.md** de esa carpeta y contrastar cada aparición en **plan.json**: procedencia original, hash de archivos, destino/ID o localizador, valor actual, candidatos existentes y valor propuesto. La similitud textual no confirma identidad. Completar **revision.json** por `id_aparicion`, indicando decisión, persona existente confirmada, revisor y evidencia. Mantener `plan.json` intacto. No compartir estos archivos en Git ni pegar datos personales en el informe público. Hay **cero confirmaciones y cero cambios aplicados**.

La aplicación futura requiere autorización sobre esta versión/huella y la revisión concreta, y revalidar que los destinos no hayan cambiado. No existe comando de aplicación, creación de personas ni fusión. Los casos sin destino también necesitan decidir individualmente si corresponde crear el registro relacionado; no están autorizados por preparar este plan.

## Archivos de esta entrega

| Área | Archivos |
|---|---|
| Esquema | `backend/reuniones/models.py`, `migrations/0003_asignacion_requerido.py` |
| Regla, formularios y Admin | `backend/reuniones/publicacion.py` (nuevo), `forms.py` (nuevo), `admin.py`, `guia.py` |
| API | `backend/config/editor_reuniones.py`, `panel.py` |
| Interfaz | `frontend/src/components/EditorReunion.tsx`, `frontend/src/lib/api.ts` |
| Pruebas | `backend/config/test_puestos_requeridos.py` (nuevo), `test_editor_reuniones.py` (fixture explícito), `backend/congregacion/test_plan_conciliacion.py` (nuevo) |
| Plan de lectura | `backend/congregacion/management/commands/preparar_plan_conciliacion.py` (nuevo) |
| Documentación | Este informe, continuidad, propuesta A02, procedimiento de conciliación, uso, API y README |

## Pendientes y decisiones

| Prioridad | Pendiente | Próximo paso |
|---|---|---|
| Alto | 130 puestos operativos aún sin clasificar; 75 sin persona | Revisión responsable; no convertirlos automáticamente en opcionales. Los borradores siguen editables. |
| Alto | 123 apariciones sin conciliación aplicada | Revisar el plan privado y autorizar posteriormente una versión concreta; no resolver ambigüedades automáticamente. |
| Medio | Formato definitivo, extracción PDF y experiencia de trabajo prolongada | Prueba humana con responsables; confirmar excepciones y revisar textos importados. No inventar reglas de plantilla. |
| Medio | Página larga y clasificación individual de 15 puestos en el caso probado | Evaluar con usuarios antes de proponer acciones masivas o cambios de flujo. |
| Pendiente de decisión | Evaluación de Reunión Pública y Predicación | Decidir después de revisar los resultados de Vida y Ministerio. |
| Fuera de alcance actual | Producción y copia externa operativa/restauración | Continúan sin configurar, sin Oracle ni despliegue. |

No se detectaron fallos críticos nuevos en el recorrido ejecutado. La cobertura técnica no certifica toda la información privada ni todos los formatos posibles. Sin versionado paralelo: las correcciones no guardadas viven en el navegador y pueden perderse al cerrarlo forzadamente; la versión publicada se conserva hasta sustitución confirmada. No se implementó recuperación automática ni se ampliaron funcionalidades.
