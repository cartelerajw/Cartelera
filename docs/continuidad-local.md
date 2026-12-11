# Continuidad del proyecto local

## 10/12/2026 — Edición de reuniones sin clasificación manual

Vida y Ministerio y Reunión Pública muestran los selectores de participantes directamente. Se retiraron los controles de clasificación de la hoja, **Más opciones** y la revisión de publicación. Un puesto sin clasificación puede quedar vacío. Si un puesto ya marcado como necesario queda vacío, la revisión lleva al selector de persona. Los valores existentes se conservan y siguen disponibles en la administración.

Pasaron 18 pruebas Django, 38 pruebas frontend y 57 comprobaciones de navegador con datos ficticios, incluidas publicación, corrección y conflicto de edición. TypeScript y Vite compilaron. La Cartelera Real local sirve la actualización y las 33 tablas operativas coincidieron antes y después en la comparación de solo lectura.

## 09/12/2026 — Agregar actividades en su sección

La hoja de Vida y Ministerio permite elegir la sección antes de agregar una actividad. La fila se inserta detrás de la última coincidencia o, si todavía no existe esa sección, antes del siguiente bloque habitual. Las secciones personalizadas que ya estaban en el programa también se pueden elegir. El foco pasa al tema de la fila nueva y se conserva el orden de las filas anteriores.

Pasaron nueve comprobaciones de `frontend/tests/agregar-en-seccion.js`, 15 de altas y 13 de edición continua con datos ficticios. La primera prueba llevó a asociar explícitamente la etiqueta con el selector. TypeScript y Vite compilaron, la interfaz local sirve el cambio y las 33 tablas operativas coincidieron en la comparación de solo lectura.

## 09/12/2026 — Quitar filas nuevas desde la hoja

Las hojas de Vida y Ministerio y Predicación permiten quitar una actividad o salida que todavía no se guardó. Si la fila tiene datos, la hoja pide confirmación. El foco pasa a la fila siguiente o al botón Agregar. Quitar una fila deja intactas las demás ediciones y se puede volver de una hoja nueva al listado sin pedir descarte si quedó igual que al abrirla.

Pasaron 12 comprobaciones de `frontend/tests/quitar-filas-nuevas.js` y 15 de `frontend/tests/altas-hojas.js` con datos ficticios. TypeScript y Vite compilaron. La Cartelera local sirve la versión y las 33 tablas operativas coincidieron en la comparación de solo lectura.

## 09/12/2026 — Buscar reuniones para editar desde la cartelera

Vida y Ministerio y Reunión Pública ofrecen una búsqueda por título o fecha para usuarios con acceso de edición. Escribe una fecha como `06/12/2026` o un título con o sin tildes para consultar hasta 100 programas recientes, incluidos borradores y semanas anteriores. Al volver del editor se recuperan la consulta y el foco. Limpiar vuelve a mostrar la semana actual y las próximas.

Pasaron nueve comprobaciones de `frontend/tests/buscar-programas.js`, 13 de edición continua y la prueba de calendario. Se verificaron la vista móvil y la consulta sin sesión. TypeScript y Vite compilaron, la Cartelera local sirve el buscador y las 33 tablas operativas coincidieron en la comparación de solo lectura.

## 09/12/2026 — Clasificar puestos por definir desde la hoja

El bloque **Clasificar puestos** está disponible en la hoja habitual de reuniones. La lista y la selección conjunta se limitan inicialmente a los puestos por definir. Se pueden mostrar y seleccionar los ya clasificados si hace falta revisar una decisión. Cambiar el filtro limpia la selección. Aplicar las decisiones actualiza la hoja y el guardado conjunto persiste el programa.

Pasaron siete comprobaciones de `frontend/tests/clasificar-pendientes.js` y 27 de los recorridos de preparación y edición continua con datos ficticios. TypeScript y Vite compilaron. La Cartelera local sirve la versión actualizada y las 33 tablas operativas coincidieron en la comparación de solo lectura.

## 08/12/2026 — Saltar al siguiente puesto necesario

**Siguiente puesto necesario** aparece en las hojas de reuniones cuando queda un puesto necesario sin participante. Indica cuántos quedan y los recorre en el orden del programa. Si el puesto está fuera de la hoja compacta, abre **Más opciones** y enfoca el selector correspondiente. Los puestos opcionales y por clasificar siguen disponibles en su recorrido habitual.

Pasaron las siete comprobaciones de `frontend/tests/puestos-necesarios.js` y las nueve de `frontend/tests/revision-foco.js` con datos ficticios. La primera ejecución de revisión agotó la espera y las dos repeticiones completaron todos los casos. TypeScript y Vite compilaron. La copia local sirve el atajo y las 33 tablas operativas coincidieron en la comparación de solo lectura.

## 08/12/2026 — Elegir un programa anterior como base desde la cartelera

**Usar programa anterior como base** abre un selector de Vida y Ministerio o Reunión Pública según la sección. Incluye los programas anteriores disponibles en el catálogo reciente y omite los cancelados. Después de elegir el origen, **Preparar copia** abre la hoja y enfoca la nueva fecha. La copia conserva horarios, estructura, roles y clasificaciones, con opciones explícitas para reutilizar textos públicos o canciones. Las asignaciones de personas, los apoyos y el acceso virtual quedan vacíos. Completar Congregación en Reunión Pública reutiliza la fila de formato de la copia.

Pasaron 11 comprobaciones de `frontend/tests/base-reunion.js` y las siete de `frontend/tests/nuevo-programa.js` en el entorno ficticio. TypeScript y Vite compilaron. La Cartelera local sirve la versión actualizada y las 33 tablas operativas coincidieron en la comparación de solo lectura.

## 08/12/2026 — Abrir una hoja de reuniones con Nuevo programa

**Nuevo programa** abre directamente una hoja en blanco en Vida y Ministerio o Reunión Pública y enfoca la fecha. La pantalla indica que todavía hay que guardar. Se puede volver a la cartelera sin confirmación mientras la hoja siga intacta. Vida y Ministerio ofrece **Precargar desde la Guía (PDF)** en la misma pantalla y permite conservar las ediciones locales si se cancela el reemplazo.

Pasaron siete comprobaciones de `frontend/tests/nuevo-programa.js` y las 13 de `frontend/tests/edicion-continua.js`. Para probar la entrada a la Guía se simuló la respuesta del analizador. La prueba de guardado de Pública usó el servidor y la base ficticia. TypeScript y Vite compilaron. La Cartelera local sirve la versión actualizada y las 33 tablas operativas coincidieron en la comparación de solo lectura.

## 08/12/2026 — Usar la semana anterior desde la hoja de Predicación

Una hoja vacía ofrece **Usar semana anterior como base**. Copia el día de la semana, horario, modalidad y lugar de las salidas que no se cancelaron. Los responsables, territorios, notas y datos privados quedan vacíos. La nueva hoja queda pendiente de guardar y el foco pasa al primer conductor. Más opciones permite elegir el origen y conservar notas públicas o territorios de forma explícita.

Pasaron ocho comprobaciones de `frontend/tests/base-predicacion.js` y las 23 de navegación y guardado con datos ficticios. La comparación de solo lectura registró 33 tablas operativas idénticas antes y después de actualizar la interfaz local.

## 08/12/2026 — Atajos para cambiar de semana en Predicación

El editor ofrece **Anterior**, **Esta semana** y **Siguiente** junto al calendario. Todas las entradas comparten la confirmación al descartar cambios y esperan si hay un guardado en curso. La semana actual se calcula con la fecha de Montevideo.

Pasaron 23 comprobaciones de `frontend/tests/semana-predicacion.js` en el entorno ficticio, con cambio de año y pantalla móvil. TypeScript y Vite compilaron. La Cartelera local sirve la interfaz actualizada y las 33 tablas operativas coincidieron en la comparación de solo lectura.

## 08/12/2026 — Guardar y revisar al final de la hoja

En pantallas angostas o bajas, las acciones para guardar el borrador y revisar la publicación también aparecen al final de la hoja. Es el mismo guardado de todo el programa o semana. El pie muestra si quedan cambios pendientes y los programas publicados ofrecen revisar la corrección para confirmarla. En escritorio amplio queda la barra superior.

Pasaron nueve comprobaciones de `frontend/tests/acciones-pie-hoja.js` con datos ficticios y nueve de `frontend/tests/revision-foco.js`. TypeScript y Vite compilaron. La interfaz actualizada responde en `.9` y las 33 tablas operativas coincidieron en la comparación de solo lectura antes y después.

## 08/12/2026 — Navegación desde la revisión de publicación

«Revisar para publicar» enfoca el encabezado de resultados. «Corregir este pendiente» lleva al selector de clasificación o de persona en reuniones y a la fila correspondiente en Predicación. La clasificación individual y los puestos de Pública que no aparecen en la hoja abren Más opciones cuando hace falta. La edición local se conserva durante el recorrido. La clasificación por selección conjunta continúa disponible.

Pasaron nueve comprobaciones de navegación con teclado en 390 px (`frontend/tests/revision-foco.js`) y las 14 de las hojas en el entorno ficticio `.8`. Compilaron TypeScript y Vite. La versión local `.9` sirve el compilado actualizado. El control de solo lectura antes y después confirmó coincidencia en las 33 tablas operativas.

## 08/12/2026 — Referencias y foco de filas nuevas

Se reprodujeron dos dificultades en las hojas: la referencia vacía de una actividad VM no se podía editar cuando ya tenía tema, y agregar una salida dejaba el foco en el botón en vez de la fila nueva. VM mantiene disponible la referencia opcional y muestra ayudas en los campos vacíos; Tab pasa de tema a referencia. Agregar actividad/participante utiliza el control compartido de foco/desplazamiento para evitar quedar oculto por la barra fija. Predicación enfoca la hora pendiente de la nueva salida en la hoja y en Más opciones; se retiró la condición heredada que bloqueaba ese foco mientras existía un índice de edición. No hay autoguardado ni cambios en los datos creados por esas acciones.

Regresión `frontend/tests/altas-hojas.js`: 15 comprobaciones en `.8` con cuenta `uat_`, borradores y personas ficticias. Incluyen escritorio 1280×900, móvil 390×844, Tab, foco/visibilidad, ausencia de escrituras al agregar o teclear, un guardado conjunto, recuperación al reabrir, conservación de referencias/notas/A02 y duración pendiente. Captura móvil inspeccionada. Además, las 18 comprobaciones de `semana-predicacion.js` siguen aprobadas, incluyendo bloqueo durante guardado, descartes y conflictos. TypeScript y Vite aprobados. Revisión React: actualizaciones inmutables, dependencias del efecto de foco, nombres accesibles conservados y ninguna dependencia nueva. No se repitió la suite Django: el backend permanece sin cambios.

Compilados `.8` y `.9` actualizados. Página y JavaScript de `.9` responden 200, con escucha en `127.0.0.9:18009`. Comparación de solo lectura antes/después con base/rol/propietario verificados: 33/33 tablas operativas idénticas. `git diff --check` sin errores; evidencias ignoradas y fuera del índice.

Evidencia privada en `datos-locales/altas-hojas-20261208/`. No se publicaron programas reales, crearon cuentas ni modificaron permisos, reglas, modelos o migraciones. UAT y `.6` sin intervención. La facilidad de uso todavía requiere aceptación humana. Sin commits, push ni despliegue.

## 08/12/2026 — Cambio de semana y guardado de Predicación

Se reprodujo una carrera entre guardar y cambiar de semana: con el POST retenido en el navegador ficticio, el selector cambiaba al 08/03/2027 pero la respuesta posterior del guardado volvía a mostrar el documento del 01–07/03. Corrección mínima en `EditorPredicacion.tsx`: mientras hay una operación en curso, el selector de semana y el botón para volver quedan deshabilitados, igual que los controles del documento. Cambiar a otro día de la misma semana no solicita un descarte que no se efectuaría. La carga de otra semana limpia los mensajes de éxito anteriores.

Regresión en `frontend/tests/semana-predicacion.js`, con guardas de origen `.8` y cuenta `uat_`: 18 comprobaciones aprobadas sobre borradores ficticios, incluyendo guardado lento, selección de semana, confirmaciones/cancelación, persistencia del resto de campos, revisión sin escrituras, bloqueo sin conductor, conflicto 409 y recuperación de la última versión. No hubo publicaciones en este ensayo. El primer intento del corredor comprobaba el descarte antes de que terminara la recarga; se corrigió la espera del ensayo y se conserva su evidencia, sin alterar el producto para resolverla. TypeScript y Vite aprobados; no se repitieron suites de backend ni pruebas unitarias de módulos sin cambios.

Actualizado el compilado local `.9`; página y JavaScript responden 200, con escucha únicamente en `127.0.0.9:18009`. Comparación operativa antes/después, en transacciones de solo lectura con identidad de base/rol/propietario verificada: 33/33 tablas idénticas. Sin inicio de sesión operativo ni escrituras en esa base.

Evidencia privada en `datos-locales/predicacion-hojas-20261208/`, fuera de Git. Sin cambios de backend, permisos, reglas de publicación, esquema o dependencias. UAT/`.6` intactos. Sin commits, push ni despliegue. La aceptación humana de la facilidad de uso continúa pendiente.

## 08/12/2026 — Estabilización del guardado de las hojas

Continuación acotada de las hojas de preparación, sin rediseño ni nuevas funciones. Se reprodujo un defecto de Pública: introducir el tema y después seleccionar al orador creaba un segundo discurso vacío que bloqueaba la publicación. La hoja reutiliza ahora la actividad existente. La selección reconoce las funciones anteriores «Conferenciante» y «Conductor del estudio», compartidas con la proyección pública, y conserva identificadores, función, clasificación A02 y demás datos al sustituir personas. Conductor y lector reutilizan el estudio existente o comparten una actividad informativa cuando se incorporan desde cero; no se deducen tipos nuevos ni se clasifican puestos automáticamente.

También se reprodujo un aviso de conflicto que desaparecía al refrescar el catálogo tras recibir 409. Se conserva el mensaje y el trabajo local; descartar, con confirmación, recupera la versión vigente sin sobrescribir al otro editor. El servidor y sus permisos/validaciones permanecen sin cambios.

Verificación: 38 pruebas frontend (10 Pública, 27 formularios, 1 calendario), TypeScript y compilación Vite aprobados. En navegador `.8`: 11 comprobaciones específicas de guardado/alias/A02/vista previa/conflictos/descarte y las 14 regresiones de las tres hojas, incluidos guardado conjunto, navegación Tab, publicación ficticia y 390 px. No se repitió la suite Django: no se modificó backend. Los fallos previos y su reproducción se conservan en evidencia privada; un intento del corredor requirió recargar el catálogo después de crear su segundo programa por API, sin modificar el producto para resolverlo. Pruebas reproducibles nuevas en `frontend/tests/preparacion-publica.mjs` y `frontend/tests/guardado-hojas.js` (esta última exige contexto `uat_` en `.8`). Evidencia privada en `datos-locales/estabilizacion-hojas-20261208/`.

Actualizado únicamente el compilado de `.9`, con página y recurso JavaScript respondiendo 200 y escucha en `127.0.0.9:18009`. Comparación operativa antes/después en transacciones de solo lectura, UTC y precisión original: 33/33 tablas idénticas, sin diferencias. No se inició sesión operativa ni se publicaron programas reales. Los artefactos privados están ignorados y no versionados; `git diff --check` sin errores.

No restablecer UAT ni `.6`, ni aplicar conciliaciones. La aceptación humana de la facilidad de uso sigue pendiente. Sin migraciones, dependencias nuevas, commits, push o despliegue.

## 05/12/2026 — Hoja de preparación como vista habitual

El usuario indicó que el flujo seguía siendo complicado y reiteró Excel como referencia. La preparación cotidiana se trasladó a hojas con campos directos: VM muestra actividades/temas, minutos y participantes por filas; Pública presenta sus campos propios; Predicación tiene una tabla semanal de fechas, horarios, modalidad, encuentro, responsables y territorios. Tab recorre celdas sin abrir ediciones de renglón. Los temas largos se ajustan en áreas de texto. La vista habitual conserva un único guardado y la revisión antes de publicar. El editor completo anterior, los campos privados, la estructura, roles, reordenación y otras acciones se conservan en **Más opciones**, sobre el mismo documento local, sin copiarlo ni crear modelos paralelos.

La clasificación A02 deja de ocupar todas las filas de preparación: se mantiene explícita en revisión/Más opciones, con sus bloqueos y auditoría intactos. Los apoyos se completan en un bloque desplegable. Cuando faltan campos de Pública, se crean en el documento local solo al editarlos explícitamente, sin crear personas ni resolver identidades automáticamente. El listado directo incluye ahora la semana actual, no solo fechas desde hoy, para que el programa del viernes siga accesible el sábado.

Sin cambios de backend, modelos, migraciones, reglas de publicación, permisos, dependencias o despliegue en esta entrega. Se reutilizó la cobertura Django de la entrega anterior, sin repetir su auditoría/suite completa. TypeScript/build y 30 pruebas frontend aprobados. Navegador ficticio: 14 comprobaciones finales de las tres hojas (Tab, ausencia de escritura al teclear, guardado conjunto, notas conservadas, alternancia de vistas, A02, publicación ficticia y 390 px) y 13 de regresión del editor completo. No sumar repeticiones como cobertura independiente. Capturas de escritorio/móvil inspeccionadas: corregidos un rótulo estrecho y el encabezado con acciones que comprimía el título móvil. Nuevas regresiones en `frontend/tests/hoja-preparacion.js`; la anterior `edicion-continua.js` entra explícitamente en Más opciones.

Sesión técnica solo de la cuenta ficticia existente en `.8`, sin crear cuentas ni cambiar claves. Se inicializó CSRF en el estado del corredor antes de las peticiones; un intento previo recibió 403, se conservó el resultado y no se desactivó protección alguna. Navegador técnico reabierto cuando el entorno cerró su sesión. Fechas de pruebas fijadas únicamente dentro de sus páginas. No se atribuye comodidad o aceptación a usuarios reales. Evidencia privada: `datos-locales/hojas-edicion-20261204/`. `.9` recibe únicamente el nuevo compilado; sin publicaciones ni otras escrituras operativas del agente. UAT/`.6`, conciliaciones y datos históricos sin intervención. Sin commits ni push.

## 04/12/2026 — Edición continua y revisión de publicación

Control final tras actualizar `.9`: las 33 tablas coinciden exactamente con el control actual tomado después de identificar las ediciones previas; cero escrituras operativas del agente. Portada DATOS REALES responde 200. Resultado y manifiesto privados conservados en la carpeta de evidencias de esta entrega.

Autorizados todos los cambios del recorrido propuesto. Programas próximos autenticados con acceso directo a Editar (VM/Pública); creación, importación, plantillas y reutilización quedan como opciones secundarias. VM, Pública y Predicación permiten editar varias filas seguidas y guardar el conjunto una sola vez. Se eliminaron las ramas de lectura y botones de persistencia por renglón sustituidos; selección/historial de personas y otras funciones conservados. A02 admite selección conjunta explícita, sin valores por defecto; guarda y audita mediante las reglas existentes.

Revisión sin escritura añadida a las vistas previas existentes: Django devuelve bloqueos y recomendaciones separados, reutilizando el validador A02 y serializers de publicación. Confirmación explícita después de la vista previa, validación final, permisos, concurrencia y corrección atómica conservados. Retirar/cancelar mantienen su confirmación independiente. Sin autoguardado, migraciones, dependencias nuevas o versionado paralelo.

Verificación: 184 pruebas Django del corredor completo PostgreSQL aislado, incluidas cinco nuevas de revisión; 30 frontend y TypeScript/build aprobados. Navegador ficticio `.8`: 13 comprobaciones VM (incluye corrección sin sustitución anticipada) y ocho de Pública/Predicación, guardado múltiple, selectores, bloqueos y móvil. Se corrigió el corredor para seleccionar el título único del ensayo, evitando confundir programas de intentos previos; repetición conservada. Captura de escritorio revisada y anchura a 390 px comprobada. Regresión versionada `frontend/tests/edicion-continua.js`, sin credenciales ni rutas privadas, requiere cuenta ficticia `uat_` y origen `.8`. Aceptación humana todavía pendiente.

La comparación con la postimagen del 03/12 detectó cambios operativos previos: último acceso/sesión, 225 auditorías y cambios en salidas, relaciones territoriales, apoyos, puestos y estados. Las 225 auditorías adicionales son anteriores a estos cambios de código; se conservaron íntegramente. No se declara coincidencia con aquella postimagen ni se restaura esa referencia. Evidencias y control actual privados en `datos-locales/edicion-simplificada-20261204/`. No se usaron cuentas reales para pruebas, UAT ni `.6`; sin escrituras operativas del agente, conciliaciones, publicaciones reales, commits, push o despliegue. Acceso `.9` actualizado localmente para revisión humana.

## 03/12/2026 — Carga vigente desde la cartelera original

Autorización: cargar los datos actuales de `https://puntagorda.github.io/cartelera/`; enero confirmado expresamente como 2027. Descargadas de nuevo las páginas y fuentes de Sheets, sin ejecutar sus scripts ni asumir que las instantáneas antiguas siguen vigentes. Se archivaron originales, tablas extraídas y SHA-256 en `datos-locales/actualizacion-publica-20261203/`, fuera de Git. Corte vigente elegido: 03/12/2026; no se reimportó historia anterior ni se aplicaron las 123 conciliaciones pendientes. Se conservaron seis reuniones existentes que aparecen en las fuentes, sin sustituir la Guía ni completar automáticamente borradores de noviembre.

Aplicación mediante los editores/panel existentes, protegida por preimagen y bloqueo transaccional, con respaldo previo cuyo checksum y lectura completa fueron correctos (sin nueva restauración). Resultado nuevo: siete Vida y Ministerio — 4, 11, 18 y 25/12/2026, 1, 5 y 12/01/2027 — y cuatro Públicas — 6, 13, 20 y 27/12/2026. Sus 104 actividades conservan textos, secciones y orden de la fuente; duraciones explícitas no compuestas únicamente, sin inventar tiempos ni descomponer bloques. 118 puestos nuevos, 105 vinculados por coincidencia normalizada exacta única, 13 pendientes; todos «Por definir». Se añadieron 12 apoyos vinculados. No se crearon personas ni equivalencias de nombres.

También se crearon dos Limpiezas (30/11–6/12 Grupo 3, 7–13/12 Grupo 4), cinco salidas (3–5/12), tres puntos de encuentro públicos y ocho relaciones territoriales. Un conductor pendiente. Las notas libres de salidas se guardan privadas hasta revisión; no se importaron teléfonos. Zoom de Pública se conserva donde hay enlace validado en la fuente, sin extender su política a VM o Predicación; los accesos de VM se archivaron para revisión y no se importaron. Agasajos permanece archivado sin carga por falta de modelo de calendario adecuado. Personas, grupos, pertenencias, precursores, responsabilidades y geometrías aprobadas no se sustituyeron desde listas no conciliadas.

Pruebas: dos bases PostgreSQL exclusivamente ficticias, rollback, guardado, auditoría y rechazo de repetición aprobados. Primer intento operativo revertido íntegramente por diferencias de espacios extremos que elimina el serializer; 33 tablas idénticas a preimagen confirmadas antes de reintentar. Preparación normalizada y contrato de los once programas comprobado en lectura; segundo intento confirmado con 255 auditorías. No se modificó el producto para forzar la carga. Nueva conexión de solo lectura: 33 tablas coinciden con la postimagen, once documentos recuperados y todos los borradores ocultos en API pública de reuniones, salidas y limpieza. Las 24 tablas ajenas al alcance y todas las filas anteriores de las nueve tablas afectadas permanecen intactas. No hubo publicaciones, cambios en cuentas/permisos ni intervención en UAT/`.6`.

CSV privado de 21 incidencias de identidad para esta carga, sin conciliación aplicada; algunas corresponden a puestos o apoyos todavía no definidos en la fuente. Pendientes: revisar esas identidades y puestos A02, datos no disponibles en la fuente (por ejemplo apoyo de reuniones posteriores), calendario de Agasajos y diferencias de catálogos antes de cualquier aplicación adicional. No se declara sincronización completa ni automática. La postimagen de esta carga sustituye a la del lote de noviembre como referencia operativa. Acceso real sigue en `.9:18009`, usar «Ver borradores y programas»; `.8` sigue ficticio. Sin commits, push, cambios visuales, dependencias o despliegue.

## 03/12/2026 — Acceso operativo exclusivamente local

Continuidad tras la carga real: creados los tres accesos «Cartelera Real» y modo explícito `-Operativa` del lanzador compartido. Sirven la interfaz existente en `.9:18009` contra `cartelera`, comprobando identidad completa en lectura y sin acciones de siembra/migración. Runtime/settings/URLs separados, DEBUG desactivado, estáticos locales, aviso DATOS REALES, cookies de sesión propias y correo desactivado. `.8` conserva su configuración y sigue encendido; UAT/`.6` sin intervenir. Ver [uso y separación de entornos](ejecucion-local.md).

Verificado arranque, apagado y nuevo arranque del servidor propio, escucha exclusiva `127.0.0.9`, portada/aviso, tres assets, login y estáticos Admin, cookie CSRF compatible, rechazo de POST sin token, editor anónimo 403, Host ajeno rechazado y borradores fuera de la API pública. No se inició sesión ni se simularon tareas humanas. El nombre de cookie CSRF específico propuesto inicialmente se sustituyó antes de la comprobación final por `csrftoken`, conforme al lector existente del frontend; aislamiento por host conservado. Nueva conexión de solo lectura: las 33 tablas operativas coinciden exactamente con la postimagen de la carga. No se publicaron programas ni se modificaron datos, credenciales o permisos. Sin commits, push o despliegue. Evidencia HTTP privada en `datos-locales/ejecucion-operativa/pruebas-http.json`.

## 03/12/2026 — Primera carga real autorizada, exclusivamente en borrador

El propietario pidió cargar datos reales y confirmó expresamente los programas compartidos del 22–29/11/2026 y Vida y Ministerio el viernes 27 a las 19:30. Se verificaron base/rol/propietario `cartelera` y origen local; no existían reuniones para el intervalo ni solapamiento de Limpieza. Respaldo previo PostgreSQL con checksum y lectura/descompresión completa correctos; no se realizó una nueva restauración de ese respaldo. El ejecutor acotado se probó en `cartelera_carga_test_20261203` con personas/cuenta ficticias: rollback, guardado, auditoría y rechazo de repetición aprobados.

Mediante los editores y validaciones existentes, dentro de una transacción protegida por preimagen y bloqueos, se crearon tres reuniones en borrador: Pública 22/11 (ID 14), Pública 29/11 (ID 15, incompleta según los datos disponibles) y Vida y Ministerio 27/11 (ID 16). También Limpieza 23–29/11 con Grupo 2 existente (ID 7). La Guía PDF archivada mantiene su checksum y el analizador reproduce exactamente la semana preparada: 16 actividades y 15 puestos sin participantes. Pública conserva dos programas de cinco actividades y cuatro puestos cada uno, sin fijar reglas nuevas de publicación.

Totales nuevos: tres reuniones, 26 actividades, 23 puestos (cuatro con persona y 19 pendientes), seis apoyos, una limpieza y 59 auditorías. Los 23 puestos nuevos conservan «Por definir»; los 130 históricos no se reclasificaron. Nueve vínculos personales del día 22 y uno del 29 proceden únicamente de coincidencias normalizadas exactas y únicas. Dos oradores visitantes y la referencia de audio con distinción padre/hijo no tienen correspondencia exacta: pendientes privados, sin crear personas ni asignar por aproximación. No se cargaron salidas de predicación porque no hay insumos de esas fechas; tampoco listas de otras capturas ni conciliaciones históricas.

Verificación posterior en conexión nueva, `REPEATABLE READ READ ONLY`: 33 tablas coinciden con la postimagen confirmada; los tres documentos se recuperan completos por el editor; los borradores quedan ocultos en la API pública. Las 27 tablas ajenas al alcance permanecen iguales y todos los registros preexistentes de las seis tablas afectadas se conservan íntegros. Personas, grupos, cuentas, permisos, historial y anteriores auditorías intactos. Cero publicaciones; UAT y `.6` sin intervenir. No hay cambios funcionales, migraciones, commits, push o despliegue.

Evidencia y datos personales únicamente en `datos-locales/preparacion-operativa-20261119/carga-real-20261203/`, ignorado por Git: autorización, plan, preimagen, respaldo, pruebas ficticias, postimagen y verificación. La postimagen de esta carga es la nueva referencia operativa; comparar contra la de las seis correcciones del 20/11 detectaría estas adiciones legítimas. El lanzador `.8` conserva su base ficticia: esta carga no redirige ese entorno a datos reales ni habilita un servidor operativo nuevo. Pendientes: revisar identidades no resueltas, completar Pública 29, participantes/apoyo y A02 de VM, insumos de Predicación y abrir el acceso local operativo antes de la revisión humana. Publicación independiente.

## 03/12/2026 — Reanudación y regresión de consulta pública

Se revisó el trabajo pendiente del 21/11 sin descartarlo ni aplicar cargas operativas. El lanzador comprobó el entorno ficticio `.8:18008`, compiló la interfaz y reconoció su servidor existente sin duplicarlo. Las 30 pruebas frontend (dos de Pública, 27 de formularios y una de calendario) y TypeScript pasan. El guion anónimo de Pública/apoyo/mapa vuelve a aprobar sus 15 controles, incluidos 56 territorios, 255 puntos de manzana y vistas a 390 px.

Corrección exclusiva del procedimiento de prueba: `frontend/tests/formatos-publicos.js` fija el reloj de su página al día del fixture para que el ejemplo del 22/11 no desaparezca de la ventana de consulta al avanzar la fecha real. No modifica el reloj del sistema, el servidor, las fechas guardadas ni la lógica de próxima reunión. No se repitió la auditoría integral ni la suite Django en esta reanudación. No hubo inicio de sesión, escrituras de negocio, intervención en UAT/`.6`, commits, push o despliegue.

Para revisar manualmente los ejemplos históricos, seleccionar noviembre de 2026 en «Mes / año»; ya no son programas próximos a la fecha actual. Sigue pendiente la aceptación humana de los flujos y la autorización concreta de cualquier nueva carga real. Los cambios anteriores de formato y Zoom continúan sin consolidar en Git.

## 21/11/2026 — Formatos específicos y mapa local corregido

Solicitud mediante imágenes: Pública con fecha y ocho filas (Zoom, Presidente, Canción, Discurso, Orador, Congregación, Conductor, Lector), sin extras del programa general; Audio–Video–Acomodadores con próxima reunión y siete funciones. Se implementaron proyecciones/componentes específicos, conservando modelos, editores y datos. El propietario confirmó expresamente hacer Zoom público: proyección acotada solo para Pública, sin campo crudo ni accesos de otras reuniones; edición/permisos y avisos correspondientes conservados/actualizados. No hay datos personales o credenciales reales del ejemplo en Git.

Diagnóstico del mapa `.8`: solo dos polígonos ficticios y cero puntos con coordenadas. Se incorporaron en esa base 56 geometrías y 255 puntos públicos archivados, manteniendo inactivos los territorios sintéticos y sin contactos. Manzanas visibles inicialmente, seleccionables y ocultables; región limitada y geometrías conservadas con fallo de calles. Demostración del domingo 22 con datos exclusivamente ficticios. No se cargaron nombres/programas operativos ni las listas de otras capturas.

192 pruebas completas y 36 dirigidas posteriores aprobadas (no sumar como cobertura independiente), dos nuevas pruebas frontend, 27 existentes y build; 15 comprobaciones finales de navegador y capturas escritorio/móvil. Las 33 tablas operativas permanecen idénticas; UAT y `.6` sin intervenir. [Formato, política Zoom, pruebas y pendientes](preparacion-operativa/17-formatos-publica-apoyo-mapa.md). Sitio `.8` encendido con el lanzador; pendiente autorización concreta para programa real e identidades del visitante/homónimos. Sin push ni despliegue.

## 21/11/2026 — Arranque local por doble clic

Accesos `Encender Cartelera.cmd`, `Apagar Cartelera.cmd` y `Estado Cartelera.cmd`, con `scripts/Cartelera-Local.ps1`. Configuración privada en `datos-locales/ejecucion-local/config.json`, limitada al entorno ficticio existente `.8:18008`. Comprueba Django/PostgreSQL, compila React actual, inicia oculto o reconoce el proceso propio sin duplicarlo y abre el navegador. Para detener, identifica el servidor por puerto/comando del runtime y del Python del proyecto, compatible con el alias Microsoft Store; no detiene PostgreSQL ni otros entornos. No instala, migra ni resiembra al arrancar.

Se comprobó apagado, estado apagado y nuevo arranque con respuesta HTTP 200 y aviso ficticio, manteniendo el servidor encendido al terminar. Rutas y logs privados fuera de Git; [guía de uso local](ejecucion-local.md). Operativa, UAT y `.6` sin intervenir.

## 21/11/2026 — Alcance confirmado: toda la aplicación

El propietario aclaró que «100 % implementado y funcional» comprende toda Cartelera, manteniendo la restricción de no escribir/cargar/publicar datos reales sin autorización independiente. Se reutilizó el cierre, sin reauditar arquitectura ni introducir funcionalidades ajenas. Mejora concreta: desde una propuesta de Limpieza con solapamiento se abre directamente la semana guardada con sus datos/estado/versión, sin duplicarla; error de lectura conserva formulario y permite reintento. No cambia permisos ni publica.

Suite completa actual: 188 pruebas Django en PostgreSQL aislado, sin migraciones nuevas; 27 formularios y un calendario frontend; TypeScript/Vite aprobado. Las 18 tareas por API pasan crear/guardar/reabrir/409/403; tres editores, consulta pública, 18 tareas móviles y limpieza ampliada comprobados en `.8`, con 20/85/111/14 controles respectivamente, sin presentarlos como cobertura independiente sumada. Operativa conserva sus 33 tablas; `.6`, UAT y producción sin intervenir. [Estado completo, límites y siguiente paso](preparacion-operativa/16-cierre-funcional-aplicacion.md).

Plan privado revisable preparado y sin aplicar: crear exclusivamente un borrador Limpieza 23–29, Grupo 2 existente, notas vacías, sin publicar ni tocar otros registros. Las cuentas operativas, primera carga real, aceptación humana y condiciones de producción siguen pendientes; no se declara aceptación por tests. No push ni despliegue. Rediseño pospuesto.

## 21/11/2026 — Rotación de Limpieza implementada en aislamiento

Autorización: automatizar propuesta de grupo con ancla lunes 16/11/2026 Grupo 1, ciclo natural de cinco semanas, sin escrituras operativas. Para el 23–29 corresponde Grupo 2. Django calcula y resuelve el catálogo vigente; React propone lunes/domingo y grupo solo al crear. Excepción manual independiente; registros existentes no se recalculan. Responsables leídos desde Grupo, sin duplicar nombres en Limpieza. Publicación explícita y grupo obligatorio conservados.

Se rechazan períodos nuevos incompatibles y solapamientos; historia con fechas sin modificar se conserva. Validación antes de guardar bajo coordinación transaccional panel/Admin; concurrencia comprobada con dos conexiones. Sin cambios de esquema, migraciones o dependencias. [Detalle técnico, límites y pruebas](preparacion-operativa/15-rotacion-limpieza.md).

59 pruebas Django dirigidas y 27 de formularios aprobadas; TypeScript/Vite aprobado en carpeta privada. Entorno ficticio nuevo `.8:18008`, base `cartelera_rotacion_ficticia_20261121`, rol/propietario `cartelera_validacion`, cinco grupos sintéticos. Navegador: 26 comprobaciones de flujo, siete de error inactivo y nueve de regresión versionada, con cobertura solapada. Error específico y móvil comprobados; grupo ficticio de ensayo reactivado al terminar. Catálogo real contrastado solo en lectura: Grupo 2 y responsables coinciden con la referencia aprobada; 33 tablas operativas intactas. Sin intervenir UAT/`.6`, publicar semanas reales, desplegar, push o rediseñar. SEM-01 queda resuelto sin grupo nulo; la creación de un borrador real aún requiere autorización concreta.

## 20/11/2026 — Semana 23–29 confirmada: preparación y pruebas independientes

Consulta operativa de solo lectura: cero reuniones/salidas/períodos de limpieza para esa semana; 18 responsabilidades de catálogo, sin duplicarlas. Guía local íntegra reconocida: páginas 6–7, Lamentaciones 3–5, 16 actividades y 15 puestos sugeridos sin persona, todos Por definir. Estructuras y tareas privadas preparadas fuera de la base. Fechas efectivas reales pendientes; no confundir viernes 27/domingo 29 usados en pruebas con confirmación de agenda real.

Base ficticia nueva `cartelera_semana_ficticia_20261120`, rol/propietario `cartelera_validacion`, origen loopback `.7:18007`, cookie y aviso propios; frontend/dependencias del cierre reutilizados. Cinco corridas finales de navegador: 72 comprobaciones aprobadas para VM desde PDF, Pública, Predicación, Limpieza/Responsabilidades y sustitución móvil/teclado. Guardar/Cancelar, reapertura, A02, vista previa y correcciones verificadas con participantes ficticios. No hubo aceptación humana, rediseño ni cambios de producto. `.6`, UAT y producción sin consultar o modificar. Ver [informe y pasos del administrador](preparacion-operativa/14-primera-semana-operativa.md).

Límites que requieren decisión: Limpieza exige grupo incluso en borrador; Responsabilidad permanente exige persona y no es programa semanal. Apoyo de reuniones sí se prepara desde el propio editor sin exigir las personas definitivas. No se cambiaron modelos, reglas ni permisos. La comparación final conserva las 33 tablas operativas idénticas al estado posterior a las seis correcciones: cero escrituras reales nuevas. Las 123 apariciones y 130 A02 históricos permanecen pendientes. Próximo paso: confirmar fechas/insumos y decidir sobre limpieza pendiente antes de autorizar borradores reales concretos, sin exigir que toda la historia esté resuelta.

## 20/11/2026 — Seis correcciones autorizadas, aplicadas y verificadas

El propietario aprobó humanamente las 78 identidades y la vigencia de los cinco grupos, pertenencias y diez responsables; después autorizó específicamente seis correcciones de `Persona.nombre`, respaldo, recuperación de prueba y seis auditorías. Se verificaron fuente/huellas/IDs/preimágenes, base/rol/propietario `cartelera` y `127.0.0.1:5432`. Cuenta Administrador existente atribuida a la ejecución técnica autorizada, sin simular login humano. Una transacción con bloqueos de tablas y seis filas conservó todas las demás relaciones y campos.

Respaldo custom SHA-256 restaurado en `cartelera_restore_nombres_20261120`: 33 tablas coincidentes antes de aplicar. Ocho escenarios finales del ejecutor aprobados exclusivamente con datos ficticios en `cartelera_test_nombres_20261120`; no sumar repeticiones como cobertura distinta. Verificación posterior en nueva conexión: seis nombres y seis auditorías correctos, otras 72 personas y 31 tablas intactas, auditorías anteriores conservadas, cero diferencias inesperadas. Un error privado de API de cursor después del commit se corrigió repitiendo solo lecturas; no se duplicaron escrituras.

La matriz privada conserva los 78 pares REF/Persona: seis filas aplicadas/verificadas solo para nombre y 72 sin operación requerida. Fuentes anteriores y preimágenes preservadas; [informe agregado y evidencia](preparacion-operativa/13-ejecucion-seis-correcciones.md). Sin cambios de producto, dependencias, esquema, permisos, cuentas, UAT/`.4`/`.6`, publicación, Oracle o despliegue.

Continuidad no destructiva preparada: 14 lotes para las 123 apariciones históricas aún pendientes (75 puestos, 16 conductores, 32 sin destino), copia de 130 decisiones A02 Por definir sin propuestas y tareas para cinco módulos. Semana candidata 23–29/11/2026 todavía no confirmada. Siguiente decisión: elegir semana y responsables; revisión contextual por aparición y autorización independiente para cualquier aplicación histórica, clasificación o creación. Rediseño pospuesto.

## 19/11/2026 — Etapa 4: diagnóstico operativo autorizado, sin aplicación

El usuario acepta el cierre `136ed8b` y pospone el rediseño. Se verificó Git limpio en esa referencia antes de iniciar. Luego autorizó expresamente consultas de solo lectura de `cartelera` en `127.0.0.1:5432`, rol/propietario `cartelera`. Ver [preparación operativa](preparacion-operativa/README.md). Sin cambios de producto, modelos, migraciones, permisos, cuentas, datos reales, UAT, estilos, Figma, push o despliegue.

Corte actual 19/11 22:17 -03: 78 personas activas, cinco grupos y 78 pertenencias activas; ninguna persona sin grupo/múltiple grupo ni referencia rota en las 30 relaciones comprobadas. Una cuenta sin Persona; no se crearon vínculos. Once borradores (ocho VM/tres Públicas), 110 actividades, 130 puestos (55 con persona, 75 vacíos, todos Por definir), 20 apoyos. Todas las reuniones son anteriores al día del corte; 45 duraciones pendientes y 70 actividades sin clasificar, sin nuevas obligaciones de publicación. Predicación: 25 borradores de tres semanas pasadas, 16 sin conductor, cuatro sin territorios y nueve presenciales sin lugar. 56 territorios activos, 255 puntos en 51 territorios; tres fuera de envolvente para revisión. Cero teléfonos de manzana/trabajos/campañas/restricciones. Cinco semanas de limpieza pasadas, 18 responsabilidades y diez precursores activos. Migración operativa de etiquetas `predicacion.0006` pendiente, no aplicada.

Plan de revisión nuevo `a02-20261120T011209Z` (UTC; generado 19/11 local), huella `1b189c26028f61844f8585df7ba8cf87e8172028f4d2acd1df79da830fba7dd9`: 123 apariciones (76 variantes, 37 ambiguas, ocho sin candidato, dos marcadores), con 32 sin destino dentro del total. IDs, entradas, fuentes y huella de los ocho modelos del plan histórico coinciden; no implica comparación de toda la base. 123 decisiones pendientes, cero confirmadas o aplicadas. Carpeta privada `datos-locales/preparacion-operativa-20261119`: entrega `diagnostico-02`, `plan-actual-01`, `matrices-03` (16 CSV, incluido un subconjunto de diez variantes). Propuestas vacías y autorizaciones no concedidas. Validador de archivos sin conexión, no aplicador.

Herramientas probadas con 14 pruebas dirigidas en PostgreSQL de suite aislada; lectura protegida rechaza escrituras, protege contactos, valida planes/cortes, decisiones y CSV. No se repitió la auditoría completa ni se cambió la aplicación. `.4` y `.6` disponibles, sin migraciones pendientes. `.6`: 23 tablas de negocio coinciden con su semilla; una cuenta tiene último acceso y existe un registro de sesión. No se restableció ni se inició sesión en nombre de nadie, ni se infirieron resultados humanos. UAT y producción sin intervenir. Próximo paso: revisión privada del lote de diez variantes y elección responsable de semana vigente, antes de autorizar aplicaciones concretas.

## 19/11/2026 — Cierre integral técnico y paquete de aceptación

Ampliación de cierre del 19/11: Pública completa y los 18 catálogos a 390/320 px aprobados; total 24 escenarios/724 comprobaciones de navegador. Matriz repetida con 810 solicitudes: el cambio real de día dejó accesibles solo los teléfonos de la salida correspondiente al 19. Preparación humana nueva `.6:18006` / `cartelera_aceptacion_20261119`, 14 cuentas ficticias sin accesos, cero sesiones, 56 territorios y 33 tablas UTC archivadas; respaldo y ficha vacía privados. No se iniciaron tareas humanas ni se modificó UAT. Los tres servidores técnicos permanecen locales.

Ver [cierre operativo](cierre-operativo/README.md). Protegidos y consolidados los 59 archivos de trabajo iniciales en commits locales coherentes; sin push. Recuperado `.4:18004` sin resiembra ni migraciones; 32 tablas comparadas antes/después coinciden, incluida autenticación, sesiones excluidas. Creado aislamiento adicional `.5:18005` / `cartelera_cierre_20261118`, suite `test_cartelera_cierre_20261118` y restauración `cartelera_restore_cierre_20261118`; rol/propietario comprobados, sin elevar privilegios. No se conectó UAT ni operativa.

Pruebas del 18/11: 174 Django, 28 frontend, build TypeScript/Vite, 22 escenarios de navegador / 599 comprobaciones, 18 catálogos con creación/PUT/recarga/409/403, matriz de 810 peticiones y 15 perfiles ficticios. VM completo desde Guía compatible con 15 puestos y siete apoyos, reapertura y corrección confirmada. El 19/11 se verificó nuevamente el guion versionable de tres editores; un timeout del corredor se resolvió esperando el retorno de foco del campo contextual, sin cambio de producto. Se conservan intentos fallidos y repeticiones, sin sumarlos como cobertura independiente.

Correcciones nuevas: DRF 3.18.2/Pillow 13.0.0 por avisos de seguridad, con overlay privado sin actualizar el intérprete compartido con UAT; PDF conserva las salidas breves en una misma página y permite notas extensas. Respaldo con herramienta existente y restauración ficticia: 33 tablas coincidentes, origen intacto al comparar. La copia es anterior a ensayos posteriores, no un respaldo operativo final. Diagnóstico solo de bases técnicas; las cifras reales de A02/identidades siguen históricas. Manual, protocolo de 12 sesiones y fichas vacías preparados; ninguna aceptación humana completada. Próximo trabajo: revisión con responsable VM y decisiones de datos, no nuevas funcionalidades ni alojamiento. Para producción siguen pendientes infraestructura autorizada y copia externa automática cifrada con restauración desde ese destino.

## 18/11/2026 — Informe de avance y estado

El usuario pidió una revisión completa para decidir con qué continuar. [Informe actual](estado-actual-2026-11-18.md): Etapa 3 avanzada, módulos implementados y aceptación operativa pendiente. Último avance documentado 02/11; se conservan evidencias de 170 pruebas Django y las cargas geográficas, sin repetirlas ni consultar bases hoy. TypeScript y 28 pruebas frontend aprobados en esta revisión. El entorno `.4:18004` y su API no respondieron; no se arrancaron servidores ni se intervinieron UAT/operativa. Git continúa en `68ff42f`: al inicio 26 archivos versionados modificados y 29 rutas sin versionar. Prioridad: consolidar una versión local, comprobar/recuperar entorno técnico, validar una semana de Vida y Ministerio con responsable y revisar datos; después Pública y Predicación. Sin cambios de producto, datos, permisos, commits, push o despliegue. Las cifras de carga y clasificación operativas son históricas y deben revalidarse mediante acceso autorizado antes de actuar.

## 02/11/2026 — 56 territorios públicos en el mapa técnico

Cargados límites y colores del GeoJSON público original mediante el importador existente: 56 nuevos, repetición sin cambios. Solo base `cartelera_admin_figma_20261101` (.4), con comprobación de rol/propietario y transacción. Los dos territorios ficticios se conservan inactivos, con relaciones intactas; las otras 18 tablas de negocio no cambiaron. No se cargaron manzanas, teléfonos ni datos personales. Mapa con códigos visibles, encuadre derivado de las geometrías y margen 12 %, límites de navegación y zoom mínimo responsive. Ver [informe de carga y región](implementacion/territorios-publicos-region.md). Evidencias y respaldo fuera de Git; sin cambios de backend, esquema, UAT, base operativa, despliegue o push.

## 02/11/2026 — Dirección pública y mapa como pantalla principal

El usuario confirmó que la dirección del punto de encuentro debe ser pública. Se expone en salidas presenciales, vista previa y PDF; deja de mostrarse dentro del bloque privado. Teléfonos, enlaces privados, acceso virtual, notas privadas y No llegar siguen restringidos. `predicacion.0006` actualiza solo etiquetas/ayuda (SQL no-op); aplicada únicamente a la base técnica, no a UAT/operativa. Territorios ocupa el espacio bajo la cabecera, con opciones, fichas y edición superpuestas; sin tarjetas ni pie exterior. Las imágenes de calles envían solo el origen; una tesela real respondió 200 y se añadió recuperación ante error de imagen. El generador de esquinas queda como idea futura, sin implementación ni fuente inventada. Ver [informe](implementacion/mapa-direccion-publica.md) para pruebas, alcance y evidencias privadas. Solo servidor técnico `.4` reiniciado; sin despliegue ni push.

## 02/11/2026 — Cierre de verificación funcional local

El usuario pidió dejar la aplicación completamente funcional. Se estabilizó la recuperación de cargas fallidas en Panel y los editores, con reintento solo GET y mensajes de conexión/JSON comprensibles. Sin cambios backend, esquema o permisos. Revisión actual: **167 pruebas Django, 28 pruebas frontend, TypeScript/Vite y 503 comprobaciones de navegador aprobadas**; migraciones sin cambios detectados. Incluye importación de Guía, guardado, publicación/corrección exclusivamente ficticias, seguridad, consulta pública, PDF y móvil. Se corrigieron suposiciones de semana vacía en los guiones, sin borrar ni restablecer datos. Ver [informe de cierre](cierre-funcional-local.md) para cobertura, evidencias privadas y limitaciones.

Aplicación técnica `.4:18004` y base ficticia independiente; UAT `.2`, datos operativos y conciliaciones intactos. No se atribuye aceptación humana ni preparación de producción. Pendientes: sesión con responsables, revisión de datos y puestos, dispositivos/accesibilidad real; alojamiento y copia externa siguen fuera del alcance. Sin commits ni push. Este registro actualiza el estado; las cifras de las entradas anteriores son históricas.

## 02/11/2026 — Administrador y edición por renglón

Último ajuste: corregido `ADMIN-CAMBIOS-01`, avisos falsos después de restaurar manualmente valores. `cambiosEdicion.ts` compara datos locales sin modificar payloads ni versiones del servidor; conserva cambios reales, copias y eliminaciones pendientes. También se estabilizó el retorno de foco tras guardar semanas con varias salidas. 25 pruebas frontend, 27 casos nuevos y regresiones de foco (27), vista previa (43) y errores (24), más compilación, aprobados. Guion `frontend/tests/cambios-pendientes.js`; solo se guardaron notas en un borrador ficticio y se restauraron; sin publicaciones/eliminaciones ni cambios de backend, UAT o datos reales. Detalles en el informe vigente.

Último refinamiento: corregido `ADMIN-FOCO-01`. Guardar/Cancelar devuelve el foco al lápiz del renglón; el panel espera la lista nueva y contempla filtros/creaciones. Predicación enfoca el aviso si falla el guardado. Se corrigió también el cierre del renglón al guardar desde la barra sin cambios de versión. 27 comprobaciones nuevas, regresiones de vista previa (43) y errores (24), 15 pruebas frontend y compilación aprobadas. Solo se guardaron fixtures de la base técnica; sin datos reales, backend, UAT, dependencias, eliminación de registros ni publicaciones. Detalle y limitaciones en el informe vigente; guion `frontend/tests/foco-renglones.js`.

Refinamiento posterior: corregido `ADMIN-PREVIA-01`. Vida y Ministerio perdía la opción de cancelar la actividad al volver de vista previa, aunque conservaba los cambios locales. Se reutiliza ahora el controlador del editor principal para mantener el renglón y su copia original; reuniones y predicación recuperan además el foco al volver. 43 comprobaciones de navegador sin guardados/publicaciones, 15 pruebas frontend y compilación aprobadas. Guion versionado `frontend/tests/vista-previa-renglon.js` y detalle en el informe vigente; sin cambios backend ni UAT.

Seguimiento: el usuario comunicó que la edición por renglón le resulta cómoda; no confirmó todavía el ensayo de persistencia propuesto. Autorizó continuar implementando. Se refinaron los mensajes de guardado en los tres editores para fallos de red, respuestas HTML y JSON malformado, sin afirmar que no hubo escritura cuando no llegó confirmación. 15 pruebas frontend, compilación y 24 comprobaciones de navegador aprobadas en el entorno técnico separado; sin escrituras de negocio en ese ensayo, cambios backend, reinicio UAT ni despliegue. Detalles en el apartado de refinamiento del informe.

El usuario autorizó implementar el diseño Figma `FA3hkIWhxZgdyTIvT59EwX`, usando la zona Administrador, frame `2005:88` (salidas de predicación), y después aclaró que conservar los funcionamientos tiene prioridad sobre los colores. [Informe vigente](implementacion/admin-figma/README.md). Se adaptaron los 18 catálogos y los tres editores a lectura/edición por renglón, sin cambiar backend, permisos, esquema ni dependencias. Guardar programa/semana conserva la transacción completa y las confirmaciones de corrección; no promete persistencia parcial ni autoguardado. Importación, A02, apoyo, historial y acciones existentes se conservan. Revisión humana pendiente.

167 pruebas Django y 9 frontend aprobadas; compilación TypeScript/Vite y 258 comprobaciones de navegador documentadas, incluidos los cinco anchos 1440/1280/768/390/320. Nueva base ficticia `cartelera_admin_figma_20261101`, suite separada y servidor `http://127.0.0.4:18004/`; configuración, claves y evidencias privadas bajo `datos-locales/admin-figma-20261101/`. Compilado independiente en su subcarpeta `dist`: no se sustituyó `frontend/dist` ni se inició/reinició/restableció UAT. No usar este entorno técnico como semilla limpia de aceptación. Sin datos operativos, conciliaciones, despliegue, Oracle ni push. Los cambios previos de documentación/herramientas 4C se conservaron. Los apartados siguientes son antecedentes, no restricciones de alcance posteriores a esta autorización.

## 30/10/2026 — revisión de edición y propuesta fiel al original

El usuario rechazó globalmente la experiencia de edición por trabajosa, poco amigable/estética/intuitiva frente a Excel. No atribuir tiempos, pasos aprobados ni aceptación humana no informados. Solicitó revisar puntagorda/cartelera para máxima coincidencia estética. Revisión de fuentes y capturas públicas realizada25/10 sobre master b75a1b859b2db00eadb4bd0d2802fcbd205db76e; nueve fotos locales idénticas a los blobs originales. Original separa portada azul/gris de programas cálidos con Noto Sans y bandas propias. No incluye un editor equivalente para copiar directamente.

[Comparación y propuesta](propuestas/editor-fiel-original/README.md) y [maqueta independiente](propuestas/editor-fiel-original/index.html), terminadas30/10. Hoja por programa, tema/minutos/personas en filas, apoyo compacto y estructura/clasificación en segundo nivel sin eliminar A02. Cinco actividades/personas ficticias, sin Guía oficial, scripts, API, persistencia o publicación. Revisada1280×900 y390×844 sin desborde; servidor estático propio loopback127.0.0.1:18002, separado de UAT127.0.0.2:18001. No se inició sesión ni se modificó producto/datos, permisos, dependencias o esquema. Sin reset, commits/push/despliegue. Propuesta pendiente de revisión antes de implementar: VM primero y después Pública/Predicación. Mantener la validación humana del editor actual sin aprobación; no presentar la maqueta como corrección implementada ni como editor funcional completo.

## 4C — preparación aprobada; acompañamiento listo, inicio pendiente

21/10/2026 Montevideo. Usuario aprobó preparación técnica y habilitar piloto local VM/consulta pública, sujeto a confirmar cuándo empezar. [Lista breve previa y acompañamiento](validacion-operativa/inicio-piloto-4c.md); [consignas del participante](validacion-operativa/consignas-piloto-4c.md) separadas de soluciones/expectativas del facilitador. Se comprobó únicamente disponibilidad: HEAD87c27f7, árbol limpio antes de estos cambios documentales y escucha127.0.0.2:18001. No se ejecutó la puerta completa de inicio ni tareas humanas. Revalidar línea base, credenciales, Guía, aislamiento y protecciones inmediatamente antes de la sesión confirmada; ante fallo detener, sin reset automático.

Responsable opera personalmente; registrar tiempos/ayudas/errores/recuperación/autonomía solo con resultados reales, fichas por participante/dispositivo privadas. Computadora local primero;390×844 solo simulación, teléfono físico pendiente y sin configurar acceso. Zoom/teclado/foco/lector/papel manuales pendientes. No modificar producto durante sesión ni restablecer al cierre. Sin nuevas pruebas automatizadas, cambios de producto/datos/permisos, convocatorias, despliegue, push o conciliaciones. Esperar confirmación del usuario y quién participará (responsable habitual o ensayo interno). Los apartados siguientes son antecedentes.

## Entrega 4C — preparación técnica completada; sesión humana pendiente

4B.1 aprobada. [Informe de preparación](validacion-operativa/informe-preparacion-4c.md): consolidación local2848b17,4fca422,58d4e23,d4d841f,c052d30; árbol limpio c052d30 antes de preservar. Respaldo nuevo de UAT y copia de evidencia4B/4B.1; restauración completa en cartelera_restauracion_4c_20261020 con33 tablas,32 secuencias,100 restricciones y39FK sin huérfanos, contenido e índices idénticos. Destino conservado. Rol mínimo sin ampliaciones; base operativa no abierta.

Tras aprobar puerta de identidad/propietario/cero sesiones/respaldo verificado se ejecutó exclusivamente el restablecimiento autorizado del auxiliar existente. Semilla20/10/2026 Montevideo:6 reuniones,27 partes,54 asignaciones,6 apoyos,5 salidas,8 personas,14 cuentas; contraseñas ficticias regeneradas, anteriores rechazadas y0 sesiones al cierre de comprobaciones. Perfiles, aviso UAT, HTTP real y CSRF403/403/200 aprobados; sin publicar ni preparar el programa piloto. No hubo cambios de producto/modelos/permisos/dependencias.

[Guion piloto](validacion-operativa/piloto-4c.md) y [observación vacía](validacion-operativa/observacion-piloto-4c.md): VM y consulta pública, semana9–15/11/2026, martes10/11 a19:30, títuloUAT-PILOTO-VM-01 aún inexistente. No hay resultados humanos, convocatorias ni sesión autorizada. Teléfono físico no configurado; loopback127.0.0.2:18001 exclusivamente, sin LAN/Internet. Teclado/zoom nativo/lector/papel pendientes de sesión. Esperar revisión y aprobación antes del piloto; no realizar más resets ni conciliaciones, despliegue, Oracle o push. Estados siguientes son antecedentes.

## Entrega 4B.1 — ejecutada, pendiente de revisión

4B aceptada para los escenarios evaluados. [Informe 4B.1](validacion-operativa/informe-4b1.md): AX03 errores asociados y foco conservado; DAT04 limpieza conservadora de artefactos PDF; PRINT05 notas de impresión sin aislamiento reproducido. Sin cambios de esquema, reglas o permisos. 167/167 Django PostgreSQL independiente, 11/11 extracción, 9/9 frontend, TypeScript/Vite y esquema sin cambios. Nueve semanas de Guía comparadas con estructura intacta; 24 PDF A4/Letter comprobados. GUI de inicios, retirada/cancelación, catálogos, conflicto semanal 200/409 y recuperación de red aprobada. No son resultados humanos.

4B preservada antes de editar mediante respaldo custom, preimágenes y copia de evidencias. UAT no restablecida: conserva 11 reuniones,71 partes,96 asignaciones,9 salidas,8 personas,14 cuentas y controles privados. Base operativa no abierta. Producto con cuatro archivos modificados localmente; sin commits/push. [Propuesta de preparación por sesión 4C](validacion-operativa/preparacion-4c.md) entregada sin ejecutar. Esperar revisión: 4C no autorizada, sin convocatorias ni reset. Lector, zoom nativo, móvil humano e impresión física pendientes; mensaje de red contiene Failed to fetch. Hojas humanas intactas. Sin despliegue, Oracle, conciliación o dependencias nuevas. El estado 4B siguiente es antecedente.

## Entrega 4B — técnica ejecutada, pendiente de revisión

[Informe y evidencia](validacion-operativa/informe-4b.md). 4A aprobada; usuario autorizó4B y después corrección CSRF mínima. Se rotó la única clave UAT expuesta, anterior rechazada, sin reset ni cambios de cuentas reales. Corrección exclusiva de herramientas/configuración UAT: `csrftoken` estándar, sesión propia, host loopback127.0.0.2:18001 para evitar colisiones con127.0.0.1/localhost; CSRF/permisos activos. Producto sigue29eb985 sin modificaciones de backend/frontend/deploy. Base operativa no utilizada.

16 comprobaciones técnicas del guion HTTP/ORM/documentos aprobadas,162 eventos HTTP; recorridos React de Guía VM16 actividades/15puestos, borrador/reapertura/A02/publicación/corrección, Pública4 actividades, dos modalidades de Predicación, recuperación de formulario y conflicto visible entre dos navegadores. Privados omitidos conservados, control positivo fuera de API/PDF, token/origen inválidos403, carrera200/409 y rollback incluyendo M2M/auditoría. Consulta y editores320/390/768/1280, teclado/Escape/foco e impresión virtual comprobados. No equivalen a aceptación humana ni a repetición de toda la auditoría.

Pendientes: errores del panel sin aria-describedby (Medio), residuos de extracción PDF (Medio), nota huérfana en impresión (Bajo); no se implementaron cambios del producto. Zoom nativo200% no verificable con atajos y lector no ejecutado. Subcasos no ejecutados y límites explícitos en informe. Estado conservado:11 reuniones,9 salidas,8 personas,14 cuentas; evidencia/estado/auditoría privados ignorados. Sin restablecer, conciliaciones, despliegue, Oracle, dependencias ni push. Hojas humanas intactas. Esperar revisión antes de4C y antes de corregir pendientes del producto.

## Entrega 4A — entorno ficticio preparado, 20/10/2026

Protocolo aprobado y exclusivamente 4A autorizada. [Informe reproducible](validacion-operativa/preparacion-4a.md): PostgreSQL cartelera_validacion_operativa / cartelera_validacion sin privilegios administrativos ni membresías; 14 cuentas temporales, 8 personas y controles ficticios. Configuración/credenciales ignoradas con ACL David/SYSTEM; Django loopback18001, aviso por settings de ensayo, cookies propias y correo dummy. Comprobaciones GET/perfiles/catálogos, restablecimiento y compilación TypeScript/Vite aprobados. No equivalen a aceptación; hojas No ejecutado intactas. Datos operativos sin modificaciones ni conexión a su base. Sin producto, modelos, estilos, permisos operativos o dependencias modificados; sin conciliación, despliegue o push. Esperar revisión antes de 4B/4C.

## Entrega 4: protocolo preparado, pendiente de aprobación

Usuario aceptó el cierre técnico de Entrega3 para escenarios verificados y autorizó únicamente preparar validación operativa con responsables. [Protocolo y materiales](validacion-operativa/README.md): matriz de recorridos/críticos, guion, hoja vacía de resultados/observación, registro vacío de incidencias, preparación/limpieza y puertas de producción. Basado en implementación29eb985 y permisos/modelos actuales, sin nuevas pruebas ejecutadas ni resultados humanos atribuidos.

Propuesta futura de base `cartelera_validacion_operativa`, rol propio sin privilegios administrativos, configuración separada ignorada y guardia SQL de nombre/rol antes de migrar/escribir. Compilado servido por Django local para evitar proxy al entorno operativo; perfiles de navegador separados por cookies. No usar sonda de auditoría automáticamente. Datos, cuentas, programas y publicaciones solo ficticios tras aprobar ejecución. No se ha creado/levantado ese entorno en esta preparación.

Todos los resultados observados: No ejecutado/Pendiente. Se cubren publicación/A02, borradores, correcciones, conflictos, conservación ante errores, privacidad/CSRF/rutas, teléfonos del conductor únicamente el día Montevideo, móvil/zoom nativo/lector e impresión. Catálogos activos y panel de Organización conservan su ciclo propio; no inventar borrador o corrección diferida donde no existe. Sin cambios de funcionalidades, estilos, datos, permisos, dependencias o infraestructura. Sin sesiones, invitaciones, conciliaciones, cuentas nuevas ni push. Esperar aprobación del protocolo antes de preparar entorno o ejecutar validación. PROD-01, zoom nativo, lector, revisión de datos y copia externa/restauración siguen pendientes.

## Entrega 3 implementada tras aprobación — 19/10/2026 Montevideo

Usuario aprobó diseño y ejecución secuencial: consolidación Git, VM, Pública, navegación/responsive, Predicación, editores y ajustes menores. Se crearon seis commits locales de las entregas previas, sin push (`dfff6e8` a `6c4d977`); después se implementaron los bloques visuales. [Informe completo y capturas antes/después](entrega3-implementacion-visual.md).

Componentes existentes mantenidos; nuevo PartesReunion y helper de tramos consecutivos sin mutar DTO. Bandas aprobadas, fecha dorada, excepciones/neutros y asignaciones legibles≥14px; apilado temprano en móvil o nombres muy largos. Pública conserva datos reales sin nuevo campo congregación. Más fechas mantiene todas las consultas. Predicación, permisos y privados sin cambios; portada mantiene nueve fotos/categorías. Editores conservan clasificación/guardado/publicación/conflictos/historial/búsqueda; barra estática en móvil/tablet/ventanas bajas y foco comprobado en escritorio.

164/164 Django,9/9 frontend, TypeScript/Vite, esquema sin diferencias/pendientes en base ficticia. Capturas anónimas320/390/768/1280 sin desborde/privados/edición, texto21px y ampliación CSS200% comprobados; no confundir con zoom nativo200%, cuyo control manual queda pendiente porque los atajos del navegador automatizado no cambiaron escala. Foco, historial/Escape, error400/sin guardar e impresión2páginas/14 actividades verificados. VM390:primera actividad1008→761px; página4043→3199px. Datos operativos intactos; sin permisos/modelos/dependencias nuevos, conciliación, programas reales, Oracle, despliegue ni push. Base/cuentas ficticias retiradas; evidencias ignoradas. Esperar revisión antes de validación con responsables o producción. PROD-01 Nginx/Linux y lector de pantalla siguen pendientes.

## Entrega 3: diagnóstico y propuesta visual — 19/10/2026

Usuario aceptó cierre técnico API-01/COMP-01/PERF-01; PROD-01 sigue pendiente de Nginx real Linux. Autorizó únicamente análisis y propuesta visual antes de implementar. [Informe de propuesta](entrega3-propuesta-visual.md) y [maqueta independiente](propuestas/entrega3/index.html), sin conexión al producto/API y con DTO ficticios.

Referencia original y app ficticia comparadas en390×844,768×1024,1280×900 para portada/VM/Pública/Predicación; capturas originales con posibles datos personales permanecen ignoradas. VM14 actividades conserva todo el contenido en maqueta, con cinco encabezados por tramos consecutivos; gris/dorado accesible/rojo, apertura/cierre neutros. Pública presenta los datos existentes, sin nuevo campo congregación ni inferencias. Consulta pública tiene prioridad; propuesta de compactar encabezado/filtros requiere aprobación.

Teclado real: salto al contenido, búsqueda, Escape/restauración del historial y error400 en vista previa con foco/aviso sin guardar, sin guardar/publicar. Sin desbordamiento en vistas actuales ni propuestas; letra20px de maqueta también sin desborde. No valida comodidad humana ni conformidad WCAG completa.149 huellas de backend/frontend/deploy sin diferencias; no cambios de producto, esquema, permisos, datos operativos, estilos, dependencias ni alojamiento. Plan de commits preparado, aún sin materializar; no push. Esperar revisión antes de implementar componentes. Entorno ficticio y credencial temporal retirados al finalizar; prototipo funciona abriendo HTML local.

## Entrega 2 autorizada y verificada — 19/10/2026

El usuario aceptó el cierre técnico de SEC-01/DAT-01 para los escenarios evaluados y autorizó únicamente API-01, COMP-01, PROD-01 y PERF-01. [Informe de Entrega 2](entrega2-robustez-2026-10-19.md).

API-01 devuelve400 contextual para filas nulas/tipos inválidos, conservando relaciones opcionales pendientes. COMP-01 añade el alias GET `/territorios/mapa.html` al shell existente, comprobado en1280×900 y390×844 con consulta/fragmento y sin desbordamiento. PROD-01 conserva archivo máximo10MiB y permite cuerpo multipart12MiB solo en ruta exacta de Guía;413 JSON preparado y respaldo frontend paraHTML. Integración Nginx real pendiente; no servidor externo modificado. PERF-01 elimina doble consulta M2M:2 filas10→7 SQL,22 filas50→7 SQL; mismos datos/DTO/HMAC. Test de presupuesto2/22/100.

164/164 Django y7/7 frontend, TypeScript/Vite aprobados. Migraciones sin diferencias/pendientes en base ficticia. Producción simulada conserva W005/W021 por HSTS subdominios/preload pendientes de dominio. Guía adjunta real: nueve semanas reconocidas, sin guardar programas. Sin cambios operativos, permisos, esquema, CSS, dependencias, conciliación, publicación real, Oracle, despliegue o push. Cambios anteriores preservados. No avanzar estética sin revisión; uso operativo y producción siguen sin aprobar.

## Entrega1 P0: privacidad e integridad — 19/10/2026

Usuario autorizó exclusivamente SEC-01 y DAT-01 antes de continuar validación operativa. Informe [correcciones P0](correcciones-p0-2026-10-19.md). Se confirmó evidencia en informe/matriz/campos de auditoría antes de editar. No avanzar P1/P2 sin nueva aprobación.

Política privada Predicación centralizada por permiso existente consultar_informacion_privada: editor/panel/Admin omiten campos sin permiso, rechazan envío explícito, omisión conserva. Versiones opacas cubren privados; filtros relacionados protegidos. Lugares/territorios/trabajos/restricciones usan misma política; teléfonos mantienen conductor activo asignado+telefónica publicada+hoyMontevideo, sin bypass staff/superusuario. No permisos nuevos ni concesiones operativas. Notas públicas siguen públicas; SEC-02 no modificado.

Admin recibe version_admin HMAC del registro y relaciones; rechaza formularios obsoletos antes de guardar, conserva POST y explica el conflicto. Coordinación transaccional PostgreSQL compartida con panel/editores; prueba real con dos conexiones y pruebas de inlines/M2M/cuentas. Sin columnas nuevas, migraciones, versiones paralelas o fusión. Se mantienen auditoría, C01 y A02.

156/156 tests Django aprobados (17 nuevos), PDF privado ausente con extracción, matriz657/nueve perfiles sin exposición negativa y teléfonos solo conductor del día; TypeScript/Vite y frontend1+4 aprobados. Navegador muestra conflicto y conserva datos enviados/cambio tercero. Esquema sin diferencias en base aislada. No datos/cuentas/permisos operativos, conciliación, publicación real, dependencias, CSS, Oracle, despliegue, commit o push. Reabrir formularios anteriores a la actualización. Validación humana/operativa sigue pendiente.

## Cierre técnico A02 aceptado y preparación de validación humana — 18/10/2026

El usuario considera A02 técnicamente completado para los escenarios evaluados: implementado, migración aplicada, 130 asignaciones conservadas, clasificaciones previas Por definir, reglas verificadas y pruebas automatizadas aprobadas (última suite139/139). **Validación con usuarios reales pendiente; Vida y Ministerio no está aprobado para uso operativo.** No confundir cierre técnico con aceptación de operación.

Materiales para revisión: [guion, ficha, revisión de identidades, diagnóstico y Git](preparacion-validacion-responsables.md). No se realizó sesión humana ni se dejó entorno de prueba activo en esta tarea. Antes de convocarla debe prepararse y comprobarse una base aislada con datos/cuentas ficticios.

Plan `a02-20261019T012404Z` aprobado únicamente como documento de revisión, NO sus correspondencias. Propuesta con archivos locales y ficha por aparición, sin interfaz nueva ni comando de aplicación. Identidad confirmada no autoriza creación de persona/vínculo ni modificación operativa. 123 casos:76 variantes,37 ambiguos,8 sin candidato,2 marcadores;32 sin destino físico son subconjunto. Ninguna revisión individual o correspondencia aplicada por el agente.

Consulta nueva READ ONLY:130 puestos únicos,118 VM y12 Pública;55 con persona,75 vacíos,todos Por definir. 11 reuniones borrador,91 actividades con puestos y19 sin puestos. Detalle privado fuera de Git; agregado por tipo/semana/actividad/estado/clasificación en docs/validacion/puestos-pendientes-2026-10-18.md. Las 130 clasificaciones deben revisarse; no se supone que los75 vacíos sean obligatorios ni se estima tiempo sin observación.

Git revisado antes de editar:último b8611f1,34 archivos seguidos modificados más numerosos nuevos de etapas anteriores,índice vacío. Propuesta de consolidación por entorno/backend+tests/React/preparación Linux/documentación,sin ejecutar commits ni push. Añadida exclusión frontend/output/playwright/ para una captura detectada sin seguimiento; no se borró ni publicó. Sin nuevas funcionalidades/dependencias,datos operativos,Oracle o despliegue. Esperar revisión del usuario de estos materiales antes de avanzar.

## A02 autorizado, implementado y revalidado — 18/10/2026

La aprobación adjunta más reciente autoriza únicamente el campo nullable `Asignacion.requerido`, su migración aditiva tras respaldo restaurado, reglas uniformes de publicación y preparación del plan privado de conciliación sin aplicarlo. Sustituye el estado «A02 pendiente de aprobación» de las entradas históricas inferiores. Informe vigente: [implementación A02 y revalidación](implementacion-a02-validacion.md).

0003 aplicada localmente después de prueba aislada y respaldo restaurado/verificado: 33 tablas coincidentes; 130 asignaciones conservadas y 130 requerido=NULL; participantes y estados originales intactos. Sin otras migraciones. `blank=True` habilita NULL en formularios/full_clean; misma única columna aprobada. No se clasificaron puestos reales ni se publicaron programas operativos.

Regla única Django: borrador permite los tres estados; publicar/corregir bloquea NULL y True sin persona, permite False vacío. Editor/panel/Admin usan la regla; clasificación exige permisos existentes de edición y deja auditoría anterior/nuevo por asignación, sin datos privados. React y Admin muestran Por definir/Sí/No en la actividad. Guía no infiere obligatoriedad; copia conserva clasificación y limpia personas. C01 y conflictos siguen protegidos.

139/139 tests Django; 13 nuevos de A02/migración y tres del plan; comprobación ampliada de Admin no autorizado también aprobada. Build TypeScript/Vite, calendario1/1, formularios4/4, makemigrations sin diferencias. Reensayo aislado navegador completo con PDF semana09–15/11, martes10 19:30:16 actividades/15 puestos/7 apoyos; NULL y requerido vacío bloquean; 14 requeridos asignados +uno opcional vacío publican únicamente en base ficticia. Reapertura exacta, previo público conservado durante corrección y al cancelar, sustitución confirmada, 409 sin pérdida, copia clasificada limpia, público anónimo sin privados y secreto conservado por omisión. Errores/foco/teclado/móvil verificados; no constituye prueba humana definitiva.

Plan privado presentado `a02-20261019T012404Z`, huella `f9380e614c0ac5b2a1ba1d02df5fa5fdf3227fdfe9e8479e062ff89d783b2383`, carpeta `datos-locales/planes-conciliacion/plan-20261019T012404Z/`. 123 apariciones/70 nombres fuente:76 variantes,37 ambiguas,8 sin candidato,2 marcadores,0 exactas;91 destinos existentes y32 localizadores sin fila creada. Cero confirmaciones/aplicaciones. Leer LEEME y plan, completar revision.json por aparición manteniendo plan inmutable. No hay comando de aplicación. Aplicar exige nueva autorización sobre versión/huella y revisión concreta.

Próximo paso: revisión humana de clasificaciones y plan, formato definitivo y validación con responsables; decidir posteriormente Pública/Predicación. No producción, Oracle, nuevas cuentas operativas ni conciliación automática. Respaldo local no sustituye copia externa.

Entorno ficticio retirado: base y cuatro cuentas eliminadas, credencial temporal retirada, navegador y procesos18001/15174 cerrados; Django principal reiniciado en8000. Evidencias privadas conservadas en output/validacion-vm con prefijo a02.

## Correcciones autorizadas y reensayo VM — 18/10/2026

Usuario aprobó C01, A01 y ajustes menores de foco/barra/etiquetas/catálogo, manteniendo prohibición de datos operativos, publicaciones reales, cuentas definitivas, esquema sin aprobación y producción. A02 solo si se distingue fiablemente requerido/opcional. Esa distinción NO existe en Asignacion: presentar propuesta, no bloquear todos los puestos por suposición. El texto adjunto de aprobación es la instrucción vigente, no una orden de ampliar módulos.

C01 implementado para Reunion.acceso_virtual: helper reuniones/privacidad.py usa consultar_acceso_virtual; editor/panel/Admin omiten campo sin permiso, rechazan envío explícito incluso vacío/igual, omisión conserva valor con o sin permiso. Escritura exige además permisos funcionales. Admin protege filtros URL hacia campo privado también desde partes/apoyo; auditoría sin valor/detalle privado. Versiones de reuniones usan HMAC y siguen cubriendo cambios ocultos; un token antiguo puede producir 409 seguro. Sin permisos/grupos/usuarios operativos nuevos; staff por sí solo no autoriza, superusuario mantiene semántica estándar Django. Lectura privada no concede edición.

A01: aviso enfocable recibe foco/desplazamiento al fallar; texto de actividad/campo de Django sin reglas nuevas, conserva documento. Conflictos actualizan catálogo sin reemplazar cambios; regresar actualiza lista. Guardado visible en barra. Historial restaura foco al origen con Escape/Cerrar/elegir; selectores tienen contexto accesible. Barra móvil 390×844 reducida ~288→193px, sin desbordamiento.

A02 parcial: avisos de apoyo y confirmación, sin exigir siete funciones; duraciones siguen NULL cuando se desconocen. No hay bloqueo por puestos requeridos ni excepción genérica. Propuesta docs/propuesta-puestos-requeridos.md: campo nullable Asignacion.requerido, NULL para anteriores/sugeridos, true requerido, false opcional; migración y bloqueo de NULL/publicación requieren aprobación. No aplicar esquema todavía. Conciliación solo procedimiento docs/procedimiento-conciliacion-nombres.md, ninguna identidad aplicada.

Informe actual docs/estabilizacion-vida-y-ministerio.md; informe previo conserva evidencia con enlace al vigente. 15 regresiones C01 nuevas: suite final 123/123 PostgreSQL, build TypeScript/Vite, calendario1/1 y formularios4/4; makemigrations sin cambios. Reensayo real navegador→proxy→Django→PostgreSQL ficticio: PDF semana09–15/11, martes10 19:30,16 actividades/15 puestos/7 apoyos, reapertura exacta, errores escritorio/móvil visibles con foco, lectura/editor/Admin sin permiso no obtienen secreto, guardar/corregir sin campo conserva secreto, vista previa/público anónimo sin privados. Publicación/corrección solo ficticias con confirmación y anterior visible; 409 conserva cambios y refresca catálogo; copia limpia personas/apoyo/fecha/privado.

Huella de los19 modelos operativos idéntica antes/después; no cuenta M2M autogeneradas. Entorno ficticio18001/15174/base cartelera_validacion_vm_20261018, cuatro cuentas y credencial retirados; Django principal8000 reiniciado con corrección. Sin dependencias nuevas ni cambios de modelos. La validación funcional sigue sin aprobación operativa: pendiente decisión A02, conciliación autorizada y prueba humana. No declarar producción ni continuar Pública/Predicación sin decisión.

## Cambio de enfoque: validación y estabilización — 18/10/2026

El usuario prioriza validación funcional, calidad de datos y estabilización, empezando únicamente por Vida y Ministerio. No añadir funciones importantes ni avanzar con producción. Cambios funcionales, reglas de publicación, permisos o esquema requieren propuesta/aprobación; solo se permiten correcciones menores sin alterar ese diseño. No modificar datos operativos, publicar programas reales, crear cuentas definitivas ni configurar Oracle. Después de evaluar VM decidir Pública y Predicación.

Informe entregado: `docs/validacion-vida-y-ministerio.md`; consultas/resultados reproducibles sin nombres/contactos en `docs/validacion/diagnostico-datos-2026-10-18.ipynb`. Recorrido Chromium real contra PostgreSQL ficticio desde PDF adjunto, semana 09–15/11, martes 10 a las 19:30: 16 actividades, 15 puestos, siete apoyos; guardado/reapertura, vista previa, rechazo de tema vacío/minutos 0, publicación artificial, corrección conservando versión pública y conflicto 409 con cambios locales intactos. Copia limpia participantes/apoyo/privados. No se inventaron duraciones de tres canciones/dos oraciones.

Hallazgo crítico C01: con solo los cinco permisos view del conjunto de reuniones/personas, GET editor entrega acceso_virtual aunque consultar_acceso_virtual sea falso y endpoint privado dé 403. Admin de lectura también lo muestra al activar staff en cuenta ficticia. No hubo filtración anónima ni se usaron accesos reales. Requiere acordar política uniforme y corregir lecturas/escrituras/omisión segura, no otorgar permisos privados automáticamente. NO corregido en esta evaluación.

Otros hallazgos: aviso de error/conflicto fuera de pantalla sin foco; publicación admite puestos NULL y apoyo vacío (regla no definida, requiere decisión); foco BODY al cerrar historial; lista no se refresca tras cambio externo; barra móvil 288px/844 y página larga; residuos de extracción PDF. No se realizaron cambios de componentes/reglas/permisos/esquema. No tratar el ensayo como aprobación de usabilidad humana ni producción.

Datos operativos revisados READ ONLY: 78 personas sin duplicados exactos/normalizados detectados; 123 apariciones pendientes/70 nombres fuente; 75/130 puestos vacíos; 70/110 actividades sin clasificar; 45 duraciones pendientes; 11 reuniones borrador; 25 salidas borrador, 16 sin conductor, cuatro sin territorios y nueve presenciales sin lugar. Full_clean sin errores; fechas/horas confirmadas coherentes. Filtro heurístico de privados sin coincidencias, no certificación semántica completa. Misma huella de los 19 modelos concretos antes/después; no incluye tablas M2M autogeneradas.

108/108 Django, build TypeScript/Vite, calendario 1/1 y formularios 4/4 aprobados. Base aislada `cartelera_validacion_vm_20261018`, tres cuentas, credencial y procesos 18001/15174 retirados. Evidencias locales en output/validacion-vm, ignoradas por Git. No nuevas dependencias ni despliegue. Próximo paso: aprobación de política C01/publicación y priorizar correcciones de feedback/foco antes de repetir VM; no continuar ampliaciones por inercia de instrucciones antiguas.

## Historial al seleccionar personas — 18/10/2026

SelectorPersona incorpora una ventana nativa «Historial de asignaciones» en reuniones, apoyo y predicación, incluso para puestos vacíos. Permite consultar otra persona antes de asignar, filtrar fechas (hasta 366 días) y paginar de 25 en 25. Periodo inicial: 180 días anteriores a la fecha del programa. «Asignar esta persona» cambia únicamente el formulario; consultar/cerrar no marca cambios ni guarda. Escape y foco modal nativos; diseño móvil verificado.

GET /api/personas/<id>/asignaciones/ exige sesión, view_persona y permisos de consulta/edición de la fuente. Reuniones requiere además view_parte/view_asignacion; apoyo view_apoyo. Cada área se filtra por permisos, sin exigir is_staff ni otorgar permisos nuevos. Incluye borradores/publicados/cancelados identificados; son asignaciones registradas, no constancias de realización. Campos explícitos sin contactos, notas, direcciones, enlaces ni teléfonos; no-store. No incluye puestos sin persona ni correspondencias históricas pendientes de conciliar. No reconstruye versiones anteriores de una asignación modificada.

108 pruebas Django aprobadas, TypeScript/Vite aprobado y flujo Chromium → Django → PostgreSQL ficticio verificado (consulta, Escape, puesto vacío, elección explícita, móvil, sin POST). Sin migraciones, dependencias, cambios de datos reales ni despliegue.

## Recorrido de puestos pendientes — 18/10/2026

EditorReunion incorpora «Siguiente puesto pendiente · N» en barra, oculto en vista previa. Recorre puestos con persona NULL en orden actual de actividades/puestos y enfoca directamente el select; después del último vuelve al primero. La posición se actualiza al enfocar cualquier puesto y se reinicia al crear/abrir/importar otro programa. No cuenta apoyo, no crea roles obligatorios, no asigna automáticamente ni guarda. Al completar todos queda desactivado; vaciar uno lo habilita otra vez.

TypeScript/Vite aprobado; Chromium ficticio verificó orden/ciclo, foco en select, navegación sin dirty, actualización del contador, completar/vaciar, conservación de cambios/URL y móvil sin desbordamiento ni barra sobre destino. Captura revisada. Sin backend/esquema/datos/permisos/dependencias nuevos; suite Django anterior 104 no repetida para interfaz.

## Navegación por secciones del programa — 18/10/2026

EditorReunion incorpora selector «Ir a sección» en barra de acciones: datos generales, secciones reales con número de actividades (incluidas excepcionales/sin sección) y apoyo. Abre detalles de datos/apoyo, enfoca destino y desplaza sin hash, sin descartar ni marcar cambios. El margen de salto se calcula a partir de la barra real para evitar tapar el destino, también desde Revisión rápida. Oculto en vista previa.

TypeScript/Vite aprobado; Chromium ficticio verificó navegación de programa guardado sin dirty, secciones repetidas/excepcionales, apertura y foco, conservación de título editado, ausencia de diálogos de descarte/URL intacta y móvil sin desbordamiento ni barra sobre destino. Captura revisada. Sin backend/esquema/datos/permisos/dependencias nuevos; última suite Django permanece 104.

## Importador de Guía PDF — 18/10/2026

Usuario pidió método para precargar Vida y Ministerio desde Guía adjunta `C:/Users/David/Desktop/mwb_S_202611.pdf`. Implementado upload/análisis privado en Django y selector integrado en React, semana por vez, año explícito, fecha/hora editables, roles sugeridos vacíos y posterior guardado explícito por servicio existente. No se cargaron programas reales nuevos ni se reemplazaron los importados. Advertencia y confirmación si existe programa de la semana; no es sincronización/restricción única global.

Parser especializado español: nueve semanas del adjunto (02/11/2026–03/01/2027), soporte de semanas en dos páginas, canciones/oraciones e introducción/conclusión separadas, partes con minutos y puestos sugeridos. Artículos/portada no se convierten en reuniones. Rechazo de estructura incompleta/escaneos/año incoherente; revisión humana necesaria por cortes/fuentes/textos complementarios. No inventar tiempos de canciones/oraciones ni obligatoriedad de roles. Límites 10 MB/32 páginas; no ejecutar instrucciones documentales.

Dependencia nueva justificada pypdfium2==5.14.0; wheel Linux ARM64 descargado/comprobado (ejecución ARM pendiente). Sin esquema/migraciones nuevos. Pypdf/fonttools utilizados en inspección local, no requirements. Guía de uso y límites en importar-guia.md.

Ensayo real en base ficticia confirmó usuario editor sin staff, subida PDF por proxy real, nueve semanas, martes 10/11 19:30, 16 actividades/personas vacías, vista previa, guardado de borrador y auditoría existente, aviso de duplicación cancelado y móvil sin desbordamiento. No usar interceptación Playwright route.fetch para archivos: altera el multipart; se utilizó Vite separado 15173 → Django temporal 18000.

Final: 104 tests PostgreSQL aprobados, TypeScript/Vite aprobado, sin migraciones nuevas. Base/credenciales/procesos ficticios retirados; Django principal recargado. Cantidades reales conservadas: 11 reuniones, 110 partes, 130 puestos, 20 apoyos y 25 salidas. Ninguna reunión real creada/publicada por este desarrollo.

## Selector de territorios en Predicación — 18/10/2026

SelectorTerritorios reemplaza la lista completa de casillas por resumen de elegidos, retirada individual y catálogo desplegable con búsqueda por código, filtro solo seleccionados y Limpiar filtros. Buscar nunca altera IDs elegidos. Conserva IDs fuera del catálogo visibles para revisión/retirada, sin borrado silencioso. Sin selección masiva ni nuevas reglas/permisos. Padre mantiene cambios pendientes, vista previa y guardado transaccional existentes.

TypeScript/Vite aprobado. Chromium ficticio con 56 territorios comprobó búsqueda, conservación de selección fuera del filtro, caso sin coincidencias, solo seleccionados, retirada y móvil 390px sin desbordamiento; captura revisada. Servidores locales restablecidos y API territorios 200. Sin backend/esquema/datos/dependencias nuevos; suite Django anterior 93 no repetida para interfaz.

## Revisión rápida semanal — 16/10/2026

EditorPredicacion añade resumen desplegable de fecha/hora, conductor, territorios y lugar presencial pendientes, con salto/foco directo a cada salida sin modificar URL ni descartar cambios. Telefónicas no muestran aviso de lugar. Salidas canceladas excluidas de recordatorios. No impide guardar borradores ni implementa validación de publicación nueva; Django conserva autoridad.

TypeScript/Vite aprobado. Chromium ficticio verificó salto, cambio de modalidad, actualización/desaparición de recordatorios y móvil sin desbordamiento. Sin backend/esquema/datos/permisos/dependencias nuevos; última suite Django permanece 93.

## Revisión rápida de actividades — 16/10/2026

Editor de reuniones incorpora resumen desplegable de puestos sin persona, tipos sin clasificar y duraciones sin definir (excepto informativas sin tiempo). Avisos orientativos, sin nuevas condiciones de guardado/publicación ni validación de negocio duplicada. Cada actividad tiene un botón que traslada foco y desplazamiento a su tarjeta sin cambiar hash ni disparar descarte. El resumen se recalcula al editar y se oculta si no hay avisos.

TypeScript/Vite aprobado y Chromium con datos ficticios verificó aparición/desaparición de avisos, conservación de cambios, foco en tarjeta, URL intacta y móvil sin desbordamiento. Sin backend/esquema/datos/permisos/dependencias nuevos; última suite Django sigue 93.

## Implementación retomada: búsqueda de programas — 16/10/2026

Usuario pidió continuar implementaciones; no aplicar equivalencias de identidad pendientes. EditorReunion incorpora filtros de título/fecha legible (sin tildes/mayúsculas), estado y rango de fechas en el selector de programas de Vida y Ministerio y Reunión Pública. Contador, aviso sin resultados, periodo inválido y Limpiar filtros. Filtros locales sobre los 100 registros cargados por endpoint existente; no afirmar búsqueda global histórica. Se conservan Editar/Usar como base y opciones de copia.

TypeScript/Vite aprobado. Chromium con respuestas ficticias comprobó los filtros combinados, rechazo de rango invertido, vacío y reinicio, móvil 390 px sin desbordamiento. Sin backend, esquema, datos, permisos ni nuevas dependencias. Última suite Django permanece 93, no repetida para esta interfaz.

## Conciliación preparada, sin aplicar — 16/10/2026

Reunidas 123 apariciones pendientes de identidad: 75 puestos de reuniones, 16 conductores, 17 de organización y 15 de apoyo. Corresponden a 70 nombres fuente distintos; 36 tienen candidato que solo cambia tildes/mayúsculas/espacios y 34 requieren otra revisión (uno sin candidato suficiente). Las sugerencias por similitud textual no son evidencia de identidad y no autorizan fusiones ni cambios automáticos.

Informes privados ignorados por Git en `datos-locales/carga-publica-2026-10-16/`: `conciliacion-nombres.md` (lista completa), `conciliacion-variantes-escritura.md` (36 parejas), `conciliacion-nombres.json` (cada fuente/aparición/candidatos con IDs y decisiones pendientes). Generador privado `datos-locales/preparar-conciliacion-nombres.py`. Comprobadas cobertura 123 y todas las decisiones sin aplicar. Sin cambios en personas/asignaciones/programas. Antes de resolver se requiere evidencia o confirmación de las correspondencias; no tomar sugerencias textuales como autorización para aplicarlas.

## Apoyo de reuniones — 16/10/2026

S14 CSV descargado de nuevo. Cinco fechas/tipos coinciden con reuniones existentes; cargados 20 apoyos por nombre exacto, sin publicar ni crear personas o reuniones históricas vacías. Se preservan funciones video/audio/micrófonos/plataforma/entrada/auditorio. El indicador de imágenes vacío de las cinco fechas no se interpreta como actualización del programa.

Informe privado `apoyo-importado.json` y script `datos-locales/importar-apoyo-publico.py`: 55 filas sin reunión existente, una fecha con día no reconocido («domimgo») y 15 asignaciones sin identidad exacta; 71 incidencias totales. Años ausentes se interpretan como 2026 confirmado por usuario y se comprueba el día semanal; no se corrige la fecha mal escrita automáticamente. Fuente íntegra preservada, no se descarta historia.

Simulación, aplicación transaccional, repetición y conciliación ORM aprobadas: 20 apoyos en borradores, cero reuniones publicadas. No cambios de aplicación/esquema ni nuevas dependencias. Última suite permanece 93 (no repetida para datos). Próximo trabajo: preparar conciliación de identidades y revisión de formatos/pendientes antes de publicar; no asumir que todas las fuentes quedaron totalmente migradas.

## Limpieza, responsabilidades y precursores — 16/10/2026

Usuario confirmó que la lista pública de precursores sigue vigente aunque indique fecha de referencia 01/09/2021. Se conserva fecha de fuente, no se cambia a 2026 ni se inventan altas/bajas. Cargados diez precursores regulares activos por coincidencia exacta; seis nombres pendientes.

Cargadas cinco semanas de limpieza (octubre/noviembre 2026) como borradores por grupo explícito y 18 responsabilidades activas con título «función · Titular/Auxiliar/Supervisor», conservando distinción sin esquema nuevo. Once asignaciones de responsabilidad sin identidad exacta quedan pendientes; total 17 incidencias nuevas. No se crearon personas/cuentas ni se reasignaron superintendentes/auxiliares de grupos a partir de la hoja de limpieza.

Script e informe privados `datos-locales/importar-organizacion-publica.py` y `organizacion-importada.json`. Simulación, transacción, repetición y conciliación ORM/API comprobadas. No cambio de código/esquema; última suite 93 no repetida para datos. Responsabilidades y precursores resueltos aparecen en sus consultas públicas; limpieza permanece oculta hasta publicar. Sigue pendiente apoyo de reuniones y conciliación de identidades/demás incidencias.

## Modalidad unificada — última aclaración del usuario, 16/10/2026

Usuario confirmó que virtual y telefónica son la misma modalidad. Esta decisión sustituye la separación histórica: no mantener Virtual como tercera opción. Migración predicacion0005 convierte todos los virtual a telefonica y reduce choices a presencial/telefonica; aplicada localmente tras copia privada comprobada. Se conservan fechas, horas, participantes, territorios y estados. Revertir la migración no reclasifica automáticamente telefónicas (no hay procedencia suficiente para distinguir todas).

Conciliación: 16 telefónicas y nueve presenciales, todos borradores; cero virtuales/publicación. UI y formularios Django usan solo dos modalidades. Importador/informe privado actualizados conservando modalidad original como procedencia. No se importaron teléfonos ni accesos. Acceso a números sigue solo conductor asignado + publicado + día Montevideo + territorios; sin excepción administrativa. Regresión añadida comprueba conversión y alcance del acceso.

Verificación final: 93 tests PostgreSQL aprobados, TypeScript/Vite aprobado, makemigrations sin cambios y API de salidas 200 tras reiniciar Django local.

## Predicación cargada — 16/10/2026

Fuente S01 vigente descargada de nuevo: 26 filas con fechas explícitas de 2026. Cargados 25 borradores (16 virtuales por referencia Zoom y nueve presenciales), nueve conductores por nombre exacto y 16 pendientes; 25 relaciones con territorios existentes. Una fila sin lugar/modalidad queda excluida pendiente. «Zona 3» no se convierte en territorio sin evidencia. Cero publicación, cuentas/personas nuevas, direcciones, teléfonos o accesos importados. Lugares presenciales quedan sin asignar para revisión privada.

Columna A define fecha; C define hora. Algunas fechas internas de C difieren: se comprobó que su componente horario coincide exactamente con el formato visible HH:MM y se usó A para el día, como en el sitio fuente. Incidencias registradas en informe privado. No convertir Zoom/virtual en telefónica por suposición.

Script `datos-locales/importar-predicacion-publica.py` y fuente/informe en carpeta privada ignorada. Simulación, aplicación transaccional, repetición y conciliación ORM aprobadas. No cambió código de aplicación/esquema; no se repitieron las 92 pruebas previas para esta carga. Siguen pendientes apoyo, limpieza, responsabilidades, precursores, identidades y publicación revisada.

## Reunión Pública cargada — 16/10/2026

Cargados tres borradores de Reunión Pública del 11/18/25 de octubre de 2026 a las 10:00, desde la tabla pública conservada el 16/10. Doce actividades (presidente informativo, canción, discurso con congregación del orador y bloque conductor/lector sin tema inferido), seis puestos con persona por nombre exacto y seis pendientes. Canciones incompletas y duraciones se mantienen como en fuente; no inventar contenido de estudio. Tres accesos virtuales excluidos. Sin personas/cuentas nuevas ni publicación.

Script privado `datos-locales/importar-reunion-publica.py`, original e informe con IDs/filas/hash en la carpeta de carga ignorada. Simulación, aplicación transaccional y repetición comprobadas; conciliación ORM de fechas/10:00/estado/actividades/puestos/acceso vacío aprobada. Totales: 11 borradores, 110 actividades, 55 puestos con persona y 75 pendientes. No hubo cambios de código de la aplicación/esquema. Pendientes apoyo/predicación/limpieza/responsabilidades/precursores y conciliación de identidades. Suite previa permanece 92; no repetida para esta carga de datos.

## Horarios confirmados — 16/10/2026

Usuario confirma entre semana 19:30 y fines de semana 10:00. Actualizados únicamente los ocho borradores importados de Vida y Ministerio, incluido martes excepcional 10/11, a 19:30; retirada la nota del marcador 00:00. Ninguno publicado. Informes privados de importación actualizados. Editor ofrece 19:30 para un nuevo programa entre_semana y 10:00 para publica, ambos editables; especial queda sin hora predeterminada. Reunión Pública no está importada todavía. Esta confirmación sustituye las notas anteriores de hora no relevante/pendiente.

## Primera carga pública autorizada — 16/10/2026

Usuario autorizó usar el sitio actual para comenzar a completar datos locales, revocando para esa carga la prohibición previa de datos reales. No amplía autorización a despliegue, contactos privados ni publicación automática. Confirmó año 2026, martes excepcional 10/11 correcto y hora no relevante.

Cargados 56 territorios, 255 manzanas, 78 personas sin contactos/cuentas, 5 grupos y 78 pertenencias. Vida y Ministerio: 8 borradores, 98 actividades, 49 puestos con coincidencia exacta y 69 pendientes conservados con nombre original en informe privado. Hora 00:00 es marcador por campo obligatorio; nota visible aclara que no es el horario real. Ocho accesos virtuales excluidos. Tipo de reunión se mantiene entre_semana incluso el martes excepcional. No inferir alias ni completar tiempos/roles obligatorios.

Copia privada previa y fuentes/hashes/informes ignorados por Git. Importador de manzanas añadido y verificado; 92 tests PostgreSQL aprobados. API y Chromium verificaron mapa/grupos. Ver `carga-publica-inicial.md` para cantidades, límites y pendientes. Las afirmaciones históricas de «base sin datos operativos» ya no describen el estado vigente.

## Mensajes de validación — 16/10

`errorFormulario` conserva posiciones en respuestas DRF anidadas: «Actividad 2 · Puesto 1 · Participante» y «Salida 3 · Territorios». Omite objetos vacíos sin renumerar los elementos e informa varios problemas en líneas separadas; mensajes generales/detail y conflictos conservan su texto. CSS de alertas en editores respeta saltos de línea. No se duplican reglas de negocio ni se inventan requisitos.

Cuatro regresiones de respuestas representativas en `npm run test:formularios`, aprobadas; TypeScript/Vite comprobados. Solo presentación frontend, sin backend, esquema, datos reales, dependencias ni alojamiento.

## Acciones accesibles en programas largos — 16/10

Reuniones (Vida y Ministerio/Reunión pública) y Predicación mantienen estado de guardado y acciones en una barra sticky dentro del editor. Los mismos botones y handlers existentes; no duplica acciones ni validaciones. Se desactiva sticky con altura de ventana <=35rem para no cubrir el formulario en móvil horizontal. Estilos de alto contraste y margen de desplazamiento para actividades/datos generales.

TypeScript/Vite aprobados. Chromium con respuestas ficticias comprobó desplazamiento en reunión con nueve actividades y semana con ocho salidas, escritorio 1280x900, móvil 390x844 sin desbordamiento y posición estática a 844x390. Captura móvil revisada. Servidores locales reiniciados; API pública de reuniones responde 200 a través de Vite/Django/PostgreSQL. No hubo escrituras operativas, backend, migraciones ni despliegue. Suite Django anterior: 89; no repetida para CSS/agrupación JSX.

## Selección de participantes — refinamiento del 14/10

Componente compartido SelectorPersona en puestos de reuniones, apoyo, conductor y auxiliar de predicación. Sustituye el filtro global de reuniones por búsquedas independientes desplegables junto a cada campo. Ignora mayúsculas y tildes, mantiene la asignación actual aunque no coincida o esté inactiva; las demás personas inactivas no son opciones nuevas. Buscar no modifica el documento; seleccionar sí utiliza el guardado y las validaciones existentes. Cerrar búsqueda restablece las opciones sin alterar el valor.

TypeScript/Vite aprobados; Chromium con respuestas ficticias comprobó búsqueda sin tilde, independencia de puestos, caso sin resultados, conservación de asignación inactiva, apoyo, conductor/auxiliar y móvil de 390 px sin desbordamiento. Captura revisada visualmente. Sin dependencias, backend, esquema, datos reales ni despliegue; última suite Django permanece 89 pruebas, no repetida para este cambio de interfaz.

## Refinamiento de navegación — continuación del 14/10

Protección compartida `useCambiosPendientes` para reuniones, predicación y formularios de Administración/contextuales. App consulta el aviso antes de cambiar de sección, incluidos Atrás/Adelante; cancelar restaura la URL y conserva el editor. El cierre de sesión se confirma antes del POST para evitar terminar la sesión aunque se cancele la navegación. Recargar/abandonar utiliza el aviso nativo del navegador. Sin autoguardado ni recuperación tras cierre forzado.

TypeScript/Vite aprobados. Chromium con respuestas ficticias comprobó Atrás cancelado, enlace cancelado, cierre de sesión sin POST al cancelar, conservación de campos, salida confirmada y protección beforeunload; reuniones, predicación y formulario contextual de limpieza. No se modificó backend/esquema/datos ni se repitió la suite Django (último resultado: 89 pruebas). README y uso-aplicacion actualizados para sustituir instrucciones antiguas del panel separado y de publicación directa desde Admin.

## Corrección de experiencia — última instrucción del 14/10

Usuario rechazó separar cartelera y edición. Implementado un único recorrido: páginas públicas con acciones de edición visibles por permisos tras login, editores/formularios dentro de la misma sección y URL, retorno a consulta actualizada. Entrada de sesión conserva sección. Administración adicional solo para encargados (Es personal); editores no necesitan is_staff, usan permisos/grupos funcionales. No cambiar cuentas reales automáticamente.

Permisos API desacoplados de is_staff para edición autorizada; no personal con view_persona solo para resolver nombres no puede leer contactos en catálogo genérico sin add/change de personas. Mapas operativos por permisos, sin exigir administración. Teléfonos siguen solo conductor telefónico asignado en el día, sin bypass administrativo. Sin cambios de esquema/datos reales/despliegue.

Verificados 89 tests, TypeScript/Vite y navegador con base temporal: público sin controles, editor no staff corrige reunión y limpieza en la propia página, bloqueado en Administración, encargado con panel adicional; predicación contextual y móvil sin desbordamiento. Guía vigente docs/editores-integrados.md; las instrucciones anteriores de comenzar en Panel quedan sustituidas.

## Implementación autorizada — 14/10/2026

Resultado final: 88/88 pruebas PostgreSQL, TypeScript/Vite/calendario y coherencia de migraciones aprobados. Ensayos reales de navegador con base ficticia retirados; base principal 19 modelos de dominio / 0 registros operativos / 1 cuenta. Sin commit/push ni despliegue. Copia previa local privada comprobada. Guía actual y limitaciones en docs/editores-integrados.md.

Usuario dijo «Implementa todo», autorizando las extensiones y desarrollo pendientes localmente. Ya no esperar aprobación técnica de modelos/editores descritos antes. Se mantienen prohibiciones de datos reales/despliegue/Oracle y de inventar reglas obligatorias de formatos. Orden de trabajo: Vida y Ministerio, después Reunión Pública y Predicación.

Implementados editores completos React, servicios transaccionales/versionados, persistencia de tipos/duraciones/puestos vacíos, publicación/corrección/retiro/cancelación explícitos; guardas en panel antiguo/Admin. Telefónica y TelefonoManzana con conductor+territorios+fecha Montevideo, sin excepción de superusuario para lectura. Campania y FK opcional en historial; vista de campaña en mapa. Guía vigente: docs/editores-integrados.md. Migraciones locales aplicadas tras copia privada comprobada; grupos actualizados con permisos acotados, sin nuevos usuarios ni datos operativos.

Ensayo de navegador con base PostgreSQL temporal ficticia verificó creación/reapertura/vista previa/publicación/corrección de reuniones, borrador y publicación semanal, móvil, teléfonos desde Mi ficha y campaña en mapa. Datos operativos originales intactos. Ver resultados finales en la guía; no confundir ensayos con validación humana de formatos definitivos ni producción lista.

## Vigencia de teléfonos confirmada — 14/10/2026

Usuario eligió solo el día de la salida. Regla global según America/Montevideo, 00:00 inclusive hasta día siguiente 00:00 exclusive; comparar fecha local Django con Salida.fecha. Sin campos nuevos de vigencia. Acceso únicamente a conductor/telefónica/territorios asignados; comprobar cada consulta y caducidad de pantalla abierta. Esta respuesta resuelve la pregunta temporal, no aprueba por sí sola el modelo TelefonoManzana ni las migraciones/editor aún pendientes. Documentación actualizada, sin código/esquema/datos.

## Continuación 14/10: propuesta telefónica pendiente

Preparada docs/propuesta-predicacion-telefonica.md, sin implementación: reutilizar Salida/Territorio/Manzana, añadir telefonica conservando virtual sin reclasificación, proponer TelefonoManzana privado y acceso por salida/conductor/territorios. Se identifican cambios necesarios en enlaces antiguos, PDF y mantenimiento/Admin para que permisos generales no permitan consultar números. Pregunta de vigencia enviada al usuario; no asumir respuesta. Modelo, política de acceso detallada y migración siguen pendientes de aprobación; no se modificaron esquema ni datos.

## Aclaración vigente: modalidad telefónica y acceso a números

Usuario precisa: salida/grupo presencial con esquina/dirección y territorios; salida telefónica con territorios y acceso a números únicamente para su conductor asignado. La asignación presencial NO habilita teléfonos. Servidor debe validar cuenta/persona/conductor/modalidad telefónica/territorios/manzanas y vigencia pendiente, sin excepciones por permisos generales o auxiliar. Esquema actual presencial/virtual: telefónica aún no existe; no renombrar virtual ni reclasificar por suposición. Documentado en docs/mapa-territorios.md, sin código ni migraciones en esta aclaración.

## Privacidad de teléfonos por asignación — última decisión

Usuario establece que las listas de teléfonos solo podrán verlas los conductores asignados. Validación obligatoria en Django por cuenta/persona/conductor/territorio; no basta permiso privado general, personal o auxiliar. Pendiente definir ventana temporal antes de implementar, evitando acceso indefinido por historial. Listas futuras aún sin modelo. Revisar también enlaces_telefonos existentes: hoy el permiso privado general no verifica asignación y deberá ajustarse antes de usar esos enlaces conforme a esta regla. Esta entrega registra política, no implementa todavía esa restricción.

## Mapa autorizado — 13/10/2026

Usuario pidió mapa sin Google y vistas por asignaciones/trabajo/campañas. Implementado localmente Leaflet/OpenStreetMap reutilizando Territorio, Manzana, Salida.territorios y TrabajoTerritorial. Colores públicos por territorio; vistas operativas de salidas publicadas por periodo y último trabajo conocido restringidas a personal con los tres permisos de consulta del dominio. Sin esquemas nuevos ni importación de datos reales. Detalle/configuración/límites en docs/mapa-territorios.md.

Usuario propone teléfonos por manzana e historial. Diseño documentado: TelefonoManzana privado a evaluar, historial en TrabajoTerritorial consultado desde territorio/manzana; no duplicarlo en Territorio ni inferir ejecución de planificación. Manzanas actuales tienen puntos, no polígonos; campañas y teléfonos no implementados. Sigue pendiente aprobación de la extensión de actividades/puestos de reuniones: esta autorización del mapa no autoriza sus migraciones ni editores.

## Última tarea: propuesta de persistencia, sin implementación

Usuario aprobó diseño visual flexible de Vida y Ministerio y duraciones positivas/pendientes/información sin tiempo. Exige recuperar tipos, secciones/orden, roles y puestos pendientes sin deducirlos de texto. Autoriza analizar extensión mínima, **no modificar esquema ni aplicar migración ni implementar editor**. Plantilla/roles/canciones/duraciones obligatorias se definirán con referencia real actualizada, sin cargar datos reales.

Entregable: docs/propuesta-persistencia-actividades.md. Recomienda Parte.tipo_actividad explícito, Parte.duracion_minutos nullable positiva (ya aprobada conceptualmente), Asignacion.persona nullable para conservar puestos vacíos; sin nuevos modelos. Compatibilidad: partes anteriores sin_clasificar y duración NULL, asignaciones intactas. Pendiente aprobación del modelo/migración propuesta. Revisar consumidores públicos/Admin/otros endpoints para NULL y conservación de metadatos; no deducir tipos, borrar puestos ni retirar publicados automáticamente.

## Instrucción más reciente: especificación de Vida y Ministerio

Usuario aprobó pantallas específicas, guardado explícito/transaccional, vista previa, validación Django, conflictos del conjunto, duración opcional y conductor opcional para borradores. Aprobó vacío/plantilla/base con limpieza de variables y originales intactos. **No implementar todavía ni modificar esquema:** primero aprobar formato detallado de Vida y Ministerio; después Reunión Pública y Predicación, nunca simultáneamente.

Publicado permanece visible durante edición en navegador; corrección requiere confirmación y guardado atómico. No guardar borrador sobre publicado ni retirarlo automáticamente: retiro separado con permisos/confirmación/auditoría, sin versionado paralelo. Responsables autorizados podrán quitar componentes de borradores, sin borrar personas ni obtener permisos generales de eliminación. Revisar también escrituras existentes/Admin para impedir elusión cuando se implemente.

Preparada docs/especificacion-vida-y-ministerio.md: pantalla, campos, actividades/roles, canciones/oraciones, tiempos, apoyo, validación, estados, copia, excepciones y ejemplo ficticio. Pendientes: formato/obligatoriedad, salas paralelas, semana/referencia, retiro/cancelación y persistencia de tipos/puestos vacíos, inexistentes en modelos actuales. Solo documentación; sin código, migraciones, datos reales ni alojamiento. Esperar aprobación antes de implementar.

## Estado vigente — 12 de octubre de 2026

Cartelera Digital de Punta Gorda. Leer este documento, README.md, etapa-3-implementacion.md y decisiones-alojamiento.md antes de continuar. Esta versión sustituye las instrucciones históricas de esperar autorización para Etapa 3.

## Autorizaciones y límites

- Etapas 1 y 2 aprobadas. El usuario autorizó desarrollar la aplicación completa y reconstruir funciones sin fuentes accesibles. Etapa 3 funcional implementada localmente.
- Programas y nombres públicos; datos sensibles restringidos por Django. Cada persona consulta su ficha básica, grupo y asignaciones.
- No se importaron datos operativos. La migración histórica sigue pendiente y no debe iniciarse por la preparación de alojamiento.
- Oracle Cloud Always Free es la opción principal: una VM Ubuntu ARM64 A1, Nginx, Gunicorn, PostgreSQL local y systemd. **No crear recursos, contratar servicios ni desplegar sin aprobación.**
- Región, dominio y almacenamiento externo de copias quedan pendientes. Uso principal desde Montevideo; presentar alternativas regionales/capacidad antes de elegir. Mantener independencia de proveedor.
- Sitio actual https://puntagorda.github.io/cartelera/ intacto. Repositorio privado https://github.com/DavidVaaa/Cartelera, rama main; trabajo local actual sin publicar.

## Arquitectura y prioridad

Un repositorio backend/frontend/docs, Python/Django/DRF/Django ORM, React/TypeScript/Vite, PostgreSQL incluso en pruebas. Sesiones Django y CSRF bajo un origen HTTPS. Zona horaria America/Montevideo.

Prioridad: simplicidad y mantenimiento por personas con conocimientos básicos. El usuario autorizó después un panel React para todas las tareas habituales, con lista, Editar y Crear nuevo, orientado a quienes hoy usan Excel. Django Admin conserva configuración avanzada. Reutilizar formularios y reglas Django; no duplicar lógica de negocio. No microservicios, JWT, Docker obligatorio, Kubernetes, Redis, Celery ni SDK Oracle. La lógica y los permisos viven en Django. Tailwind/shadcn continúan pospuestos; CSS sencillo.

## Estado funcional

Cuatro aplicaciones Django: congregación (personas/grupos/precursores), predicación (salidas/exhibidores/territorios/manzanas/trabajos/restricciones), reuniones (partes/asignaciones/apoyo) y organización (limpieza/responsabilidades). Modelos, migraciones y Admin disponibles. Grupos/permisos se preparan con configurar_permisos; no asignarlos automáticamente a usuarios.

API de consulta paginada, fechas limitadas, campos públicos explícitos y acceso privado por permiso. Ficha vinculada estrictamente a request.user. Programas PDF sin datos privados. Importador GeoJSON con simulación por defecto y aplicación explícita; no se ejecutó con fuentes reales. Mapa SVG de geometrías, sin callejero ni navegación.

/panel/ es funcional dentro del compilado React: 17 tareas con creación/edición, búsquedas, borrador/publicación y campos privados separados. /admin/ conserva cuentas, permisos, vínculos de fichas y geometrías avanzadas. Ver panel-de-trabajo.md.

## Entorno local y credenciales

Windows en C:/Users/David/Desktop/Cartelera. Python 3.13.14 en backend/.venv, Node 22.19.0, PostgreSQL 16.15 en C:/Program Files/PostgreSQL/16. Servicio postgresql-x64-16, localhost:5432.

Usuario personal Administrador creado a solicitud del usuario. Credenciales en backend/.env y archivos backend/.env.administrador y backend/.env.postgres-admin, ignorados por Git. No mostrar sus contenidos ni copiar secretos al alojamiento. No modificar servidores de otros proyectos.

Desarrollo: Vite localhost:5173 y Django localhost:8000. Consultar instalacion.md para iniciar si no están activos. No asumir que los procesos de una sesión anterior siguen ejecutándose.

## Preparación de producción

Consultar despliegue.md, copias-seguridad.md y verificacion-produccion-local.md. deploy contiene build/release/start, cargador privado de env, generador Nginx, plantillas y unidades systemd. Gunicorn escucha localhost; Nginx sirve dist/staticfiles y dirige api/admin/cuenta. El dominio se configura mediante CARTELERA_DOMAIN, DJANGO_ALLOWED_HOSTS y DJANGO_CSRF_TRUSTED_ORIGINS. Plantillas Nginx deben generarse, no instalarse directamente.

Copias: diseño diario, cifrado antes de transferencia, retención configurable y restauración mensual. Script/timer locales preparados; proveedor externo todavía sin integración. **No considerar preparada producción hasta disponer de copia externa automática y al menos una restauración desde ese destino.**

## Verificación realizada

55 pruebas Django aprobadas en Windows y Ubuntu local con PostgreSQL; TypeScript/Vite y collectstatic aprobados. Nginx/Gunicorn local comprobado con HTTPS artificial. Dependencias Python descargadas para Linux ARM64/Python 3.12; ejecución ARM real pendiente.

Copia PostgreSQL, checksum, cifrado GPG con claves artificiales, descifrado y restauración en base temporal de Ubuntu: 31 tablas comparadas y migraciones comprobadas. Artefactos privados en datos-locales ignorado por Git. No confundir estos ensayos con almacenamiento externo operativo ni disponibilidad Oracle verificada.

El 12/10/2026 se comprobó también login/Admin, cookies Secure, CSRF, persistencia y logout por HTTPS Nginx/Gunicorn sobre la base restaurada. Cluster, procesos y claves artificiales retirados; PostgreSQL Windows intacto.

Corrección funcional posterior: Mi ficha muestra cancelación de reuniones en partes/apoyo y las ordena juntas por fecha/hora. Suite de esa corrección 56/56 aprobada; TypeScript/Vite y revisión Chromium móvil con respuestas artificiales aprobados. No hay cambios de esquema ni datos reales.

Calendario React: Hoy y periodo inicial usan America/Montevideo; fechas civiles y navegación de meses independientes de la zona del equipo. Regresión de cuatro zonas, bisiestos y cambios de año en `frontend/tests/calendario.mjs`; comando `npm run test:calendario`. Compilación verificada.

## Siguiente trabajo permitido

Continuar desarrollo y verificaciones locales de etapas aprobadas. Mantener documentación vigente, resolver errores concretos y preservar componentes existentes. No reiniciar arquitectura ni adelantar migración/depliegue. Antes de crear infraestructura presentar región/capacidad, dominio temporal/definitivo, alternativas gratuitas de copias con límites, costos y propuesta concreta para aprobación.

## Panel autorizado e implementado — 12/10/2026
El usuario pidió todas las tareas, lista/Editar y Crear nuevo para usuarios de Excel. Implementado con ModelForms Django y permisos existentes, CSRF, no-store e historial Admin; sin borrado ni cuentas nuevas automáticas. Conflictos de edición rechazados con 409. Suite actual 68/68 aprobada, pruebas de crear/editar las 17 tareas y recorrido Chromium con base aislada. Base artificial retirada. Falta validar comodidad con responsables y siguen pendientes datos reales y despliegue.

## Diseño y visibilidad — 12/10/2026

Portada adaptada al sitio actual: columna centrada, categorías y tarjetas fotográficas. Nueve imágenes públicas del sitio de referencia se guardan en frontend/src/assets/portada; no hay carga de datos operativos. Visitantes no ven ficha, borradores, panel ni estado técnico; por petición posterior se añadió un pequeño Iniciar sesión en la cabecera. Editores usan el enlace privado /cuenta/ingresar/?next=/panel/; ficha y borradores se muestran según sesión/permisos. Las rutas privadas escritas directamente muestran Página no disponible sin autorización; permisos/CSRF del servidor siguen activos. Chromium verificó visitantes, usuario con ficha y editor con identidades artificiales solo en navegador, sin escrituras; imágenes y móvil 390 px revisados. TypeScript/Vite y calendario aprobados.

## Subpáginas y acceso — 12/10/2026
Usuario pidió volver a mostrar Iniciar sesión discreto y suspender la subpágina pública de Exhibidores. Portada y acceso directo de Exhibidores ocultos, sin borrar modelos/datos ni la tarea administrativa. Primera adaptación visual de las nueve consultas públicas: colores/cabeceras por sección, programas, asignaciones laterales en escritorio, grupos en columnas y filtros de fechas compactos con Mes/año. Browser con respuestas artificiales verificó nueve consultas en escritorio/móvil, ausencia de desbordamientos/excepciones y periodo mensual correcto. TypeScript/Vite y calendario aprobados. No se migraron datos ni se desplegó. Los accesos virtuales de la referencia no se copiaron a la app y siguen restringidos.

## Programas como base — 12/10/2026

Usuario confirmó conservar formatos con algunos cambios y usar el programa anterior como base. Los cambios exactos de cada formato están pendientes de su respuesta. Implementado Usar como base en reuniones/salidas, con nueva fecha y borrador obligatorio; reuniones copia sus partes/orden/secciones/textos sin personas ni apoyo. El formulario limpia contactos y acceso privado. Original intacto; permisos extra de partes y transacción. Suite actual 73/73 aprobada; TypeScript/Vite y ensayo de botón/formulario Chromium con respuestas artificiales aprobados. Aún no hay editor integrado de todas las partes en una única pantalla; se usan las tareas de partes/asignaciones existentes. No se añadieron modelos/migraciones ni datos reales.
