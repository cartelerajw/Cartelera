# Preparación del 23–29 de noviembre de 2026

**Actualización 21/11:** el propietario confirmó Grupo 2 y el ciclo de limpieza. SEM-01 se resolvió mediante propuesta automática con grupo obligatorio y excepciones por semana; no se implementó grupo vacío. Ver [rotación y pruebas](15-rotacion-limpieza.md). Las decisiones pendientes descritas debajo corresponden al informe anterior a esa confirmación.

Semana **confirmada por el propietario** como referencia de preparación operativa. Estado: insumos y estructuras preparados fuera de la base real, flujos probados con datos ficticios; **ninguna carga o publicación operativa autorizada o ejecutada en esta tarea**. No se necesita resolver las 123 apariciones ni los 130 puestos históricos antes de crear programas nuevos.

## Verificación de registros e insumos

Consulta de PostgreSQL operativo con identidad verificada, `REPEATABLE READ READ ONLY` y límite de tiempo. Resultado para el 23–29: **cero reuniones, cero salidas y cero períodos de limpieza superpuestos**. Hay 18 responsabilidades activas de catálogo; no son programas semanales ni deben duplicarse por comenzar otra semana.

La comparación final de las 33 tablas coincide con la preimagen posterior a las seis correcciones autorizadas. No hubo escrituras en operativa. No se conectó a UAT ni a `.6`, ni se utilizaron sus cuentas o sesiones.

Guía disponible: `mwb_S_202611.pdf`, SHA-256 `900859a7801085f21ce4aab6941ee9291e8aff86462a6a2dcc83ad7b9ebfed89`. Copia privada íntegra; el importador existente reconoce nueve semanas y contiene exactamente la semana 23–29, referencia **Lamentaciones 3–5**, páginas **6 y 7**. Se renderizaron y revisaron ambas páginas frente a la extracción. Son 16 actividades, incluidas las ocho partes numeradas y elementos de encabezado, apertura, canciones y cierre; 15 puestos sugeridos sin persona y Por definir. No se inventó contenido oficial ni se estableció que esos roles sean obligatorios.

Las duraciones explícitas extraídas suman 85 minutos. Canciones y oraciones tienen tiempo pendiente: no se asignó una duración arbitraria ni se garantizó un horario final calculable. El total no se convirtió en regla de publicación.

## Material preparado, todavía sin cargar en operativa

| Área | Disponible | Datos pendientes |
|---|---|---|
| Vida y Ministerio | PDF compatible, extracción y estructura de 16 actividades sin participantes | Fecha efectiva; revisión de temas/referencias/tipos, roles y A02 del programa nuevo; participantes, ayudantes y apoyo cuando se decidan |
| Reunión Pública | Estructura vacía del editor y recorrido probado de usar como base con limpieza de variables | Fecha, formato vigente y sus partes, tema, referencias, orador, participantes y funciones |
| Predicación | Período vacío 23–29 y mecanismo existente Agregar salida | Fechas/horas, modalidad, encuentros públicos presenciales y territorios; conductores y auxiliares cuando se decidan |
| Apoyo | Bloque integrado de cada reunión; selección y sustitución comprobadas | Qué funciones corresponden y sus personas; no se exige un conjunto universal |
| Limpieza | Datos del período 23–29 y formulario existente comprobado | Grupo responsable: hoy es obligatorio incluso en borrador; observaciones opcionales |
| Responsabilidades | Catálogo actual, sin duplicarlo como semana; edición por renglón comprobada | Función/persona si hay una responsabilidad permanente nueva o modificada; no confundir con apoyo de reunión |

Hora inicial habitual disponible: 19:30 entre semana y 10:00 Pública, según lo acordado anteriormente. En los ensayos se eligieron el viernes 27 y domingo 29; **son fechas de prueba**, no confirmación de las fechas efectivas reales. La estructura preparada deja vacía la fecha efectiva. No se necesita decidir los nombres de todos los participantes antes de guardar un borrador de reunión o salida.

Material privado: `datos-locales/preparacion-operativa-20261119/semana-operativa-20261120/`: PDF, páginas renderizadas, extracción, `estructura-vida-sin-asignaciones.json`, `estructura-publica-vacia.json`, `estructura-predicacion-vacia.json`, `tareas-administrador.csv`, resultados e inventario ficticio. Los JSON son evidencia/planificación; **no hay un importador JSON propuesto**. La carga usa el PDF y los formularios existentes. La estructura Pública vacía no incorpora un orden obligatorio deducido de un fixture.

## Pruebas dirigidas, no auditoría integral

Entorno nuevo: base `cartelera_semana_ficticia_20261120`, rol/propietario `cartelera_validacion`, servidor exclusivamente **http://127.0.0.7:18007**, cookie de sesión propia y aviso de datos ficticios. Se creó vacío, migró y sembró con el catálogo sintético existente: ocho personas y 14 cuentas temporales; ninguna persona real copiada. `.6` sigue reservado a aceptación humana.

Se reutilizaron frontend compilado, dependencias y recorridos del cierre `136ed8b`; no se instalaron dependencias, reconstruyó el producto ni repitió toda su suite.

| Recorrido final | Comprobaciones | Evidencia |
|---|---:|---|
| Vida y Ministerio desde PDF | 29 | `browser-vida.log` |
| Pública desde una base ficticia | 12 | `browser-publica.log` |
| Predicación: reapertura, publicación y sustitución | 10 | `browser-predicacion-reapertura.log` |
| Limpieza y Responsabilidades | 14 | `browser-panel-final.log` |
| Sustitución de VM móvil y teclado | 7 | `browser-movil.log` |
| **Total de las cinco corridas finales** | **72** | `resultados-navegador.json` |

VM: guardar borrador con puestos vacíos, cancelar una selección sin modificar lo guardado, persistir tipos/secciones/orden/duración, rechazo de publicación por necesarios vacíos, asignar personas ficticias y siete apoyos, cerrar/reabrir documento completo, vista previa, publicación y corrección confirmadas solo en aislamiento. Los 15 puestos se marcaron necesarios **como condición ficticia del ensayo**, no como aprobación funcional del formato real.

Pública: usar una estructura ficticia como base sin modificar el original, completar partes por renglón, guardar mientras otras personas faltan, apoyo, reapertura, vista previa y corrección sin sustitución anticipada de lo publicado. Los cuatro bloques del fixture no se declaran formato definitivo obligatorio.

Predicación: los tramos iniciales comprobaron borrador presencial sin conductor/lugar, rechazo de publicación por conductor vacío, cancelación de selección, guardado de personas/lugar/territorio y borrador telefónico sin conductor. Se continuó sobre esas mismas dos filas, sin recrearlas. La corrida final compara GET con GET, verifica reapertura completa, ambas modalidades, sustitución con confirmación y rechazo 403 de escritura sin CSRF. No se suman los tramos fallidos o reintentos al total de 72.

Limpieza y Responsabilidades: rechazo 400 al omitir el vínculo obligatorio, creación ficticia con vínculo, cancelación sin escritura, sustitución y reapertura. En móvil 390×844 no se midió desbordamiento horizontal en esos formularios ni en VM. Se ejecutó sustitución de persona por teclado en VM y rechazo de acceso anónimo al editor. No se probó toda la preparación móvil de Predicación/Pública ni se atribuye aceptación a usuarios reales.

Inventario de semana aislada: dos reuniones y dos salidas ficticias publicadas para probar correcciones; una limpieza en borrador; una responsabilidad de catálogo ficticia; ocho apoyos de reuniones. Esos registros contienen marcas y cambios ficticios de prueba: **no son contenido para copiar a operativa**.

## Hallazgos concretos y decisiones

| ID | Tipo / prioridad | Evidencia y efecto | Acción mínima |
|---|---|---|---|
| SEM-01 | Limitación funcional / Alta para limpieza sin grupo | `backend/organizacion/models.py`, Limpieza.grupo no nulo; formulario y API rechazan grupo vacío aun en borrador | Si se desea empezar esa semana sin grupo decidido, aprobar por separado una extensión mínima: grupo pendiente solo en borrador y obligatorio al publicar. No se implementó ni migró |
| SEM-02 | Limitación conocida / Media | Responsabilidad.persona obligatoria, sin estado borrador ni fecha semanal; API rechaza persona vacía | Usar el bloque Apoyo para la reunión y mantener el catálogo permanente con persona; decidir antes de introducir responsabilidades sin persona. No crear un modelo semanal por defecto |
| SEM-03 | Usabilidad a evaluar / Media | VM requirió 17 intentos de guardado/publicación, incluidos rechazo esperado y corrección; 12 guardados fueron por renglones con puestos | Medir esfuerzo humano con el flujo actual. No rediseñar ni agregar autoguardado sin un problema confirmado |
| SEM-04 | Usabilidad a evaluar / Media | En móvil no hubo desbordamiento en vistas medidas, pero el programa completo y formularios son largos y algunos nombres de apoyo se recortan visualmente | Evaluar reconocimiento de la persona y navegación en sesión; no afirmar comodidad solo porque funcionó |
| SEM-05 | Comportamiento esperado / Información | Canciones/oraciones pendientes impiden calcular horarios posteriores con precisión | El responsable revisa duraciones; no rellenar tiempos para aparentar un horario completo |

No se identificó un defecto de guardado, pérdida de asignaciones o permiso bloqueante en los tres editores comprobados. Eso no significa que todos los módulos admitan la misma clase de borrador: SEM-01/02 impiden afirmarlo. No se cambiaron reglas, permisos, modelos ni estilos.

Incidencias del corredor: coincidencia demasiado estricta con etiqueta de un select, comparación errónea entre POST y GET (este último añade catálogos) y espera del menú antes de terminar de cargar sus tareas. Se corrigieron las esperas/comparaciones y continuó sobre registros existentes. Los errores y capturas iniciales se conservaron. No se ocultó una pérdida de datos ni se atribuyeron esas incidencias automáticamente al producto.

## Acciones concretas del administrador

Antes de operar: confirmar la fecha efectiva de cada reunión y los horarios de salidas conocidos; revisar qué usuarios existentes tienen permiso para cada tarea. La selección de responsables se completa después, sin inventarlos. Cualquier alta de cuenta o cambio de permiso sigue requiriendo autorización independiente.

Una vez autorizada específicamente la carga real:

1. **VM:** entrar desde la cartelera → Nuevo programa → Precargar desde la Guía → elegir el PDF indicado → Analizar Guía → seleccionar 23–29 → fecha efectiva → Preparar esta semana → revisar → Guardar borrador. No publicar con puestos Por definir o necesarios sin persona.
2. **Pública:** Nuevo programa vacío/plantilla flexible, o Usar como base un programa vigente revisado; conservar estructura y limpiar variables. Confirmar partes, fecha y tema conocidos; guardar borrador aunque falten participantes. No copiar oradores/temas anteriores por defecto.
3. **Predicación:** Preparar semana / Editar semana y borradores → seleccionar 23/11 → Agregar salida → fecha, hora y modalidad → Guardar semana. Puede faltar conductor en borrador. Seleccionar luego conductor/auxiliar, lugar presencial y territorios; verificar y confirmar publicación solo cuando corresponda.
4. **Cambiar una persona:** abrir el renglón, buscar un fragmento, elegir persona y guardar. Cancelar edición restaura el renglón. En un publicado, el último paso es una corrección con confirmación. Se guarda el programa o semana completa, no solamente la fila visible.
5. **Apoyo:** usar el bloque de la propia reunión; guardar explícitamente. No es necesario crear responsabilidades permanentes para cada función semanal.
6. **Limpieza:** Administración → Semanas de limpieza → Crear nuevo → 23/11–29/11 → grupo confirmado → Guardar borrador. Si el grupo no se conoce, conservar la tarea fuera de la base hasta resolver SEM-01; no seleccionar uno ficticio en datos reales.
7. **Responsabilidades permanentes:** editar el catálogo por renglón cuando realmente corresponda; persona obligatoria. Una responsabilidad activa puede aparecer públicamente: no tratarla como un borrador semanal.

La carga real y la publicación son autorizaciones diferentes. Esta preparación no concede ninguna. No se modificaron los 130 A02 históricos ni se aprobaron las 123 apariciones.

## Siguiente decisión

Revisar los insumos de la semana y confirmar fechas efectivas. Decidir si se conserva el requisito actual de grupo en limpieza o se solicita la extensión mínima SEM-01. Después, autorizar un alcance concreto de borradores reales (módulos, fechas y datos), dejando participantes pendientes cuando el modelo lo permite. Las sesiones humanas en `.6` y sus resultados continúan a cargo de los participantes; no se completaron aquí. UAT, producción y rediseño siguen pospuestos.
