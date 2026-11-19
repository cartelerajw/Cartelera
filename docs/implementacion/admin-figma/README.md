# Administrador: edición por renglón y conservación funcional

Implementación local iniciada el **01/11/2026** y verificada el **02/11/2026**, America/Montevideo. Base Git: `68ff42f`. Lista para revisión técnica y humana; no constituye aceptación operativa ni autorización de producción.

Revisión integral posterior: [cierre funcional local del 02/11](../../cierre-funcional-local.md), con 167 pruebas Django, 28 frontend y 503 comprobaciones de navegador aprobadas. Incluye recuperación de carga y distingue los pendientes operativos de la verificación técnica.

El usuario aclaró durante el trabajo: **«Me interesa principalmente que se conserven los funcionamientos, no los colores»**. Por tanto, se priorizaron campos, acciones, contratos, validaciones y una edición explícita comprensible. No se declara una reproducción píxel a píxel ni se considera obligatorio sustituir los colores actuales.

## Referencia inspeccionada y alcance

[Archivo Figma](https://www.figma.com/design/FA3hkIWhxZgdyTIvT59EwX/?node-id=2002-2): página `2002:2`, «Escritorio · versión final». El canvas distingue «VISTA PÚBLICA» de «VISTA ADMINISTRADOR».

La referencia **Administrador → Grupos de Predicación** es el frame **`2005:88`, `02-predicacion`, 1440×2400**, dentro de la zona Administrador. Representa **salidas**, no el catálogo de grupos de publicadores. Este último corresponde a `2005:1003`, `09-publicadores`. La distinción se conserva en el código.

Se obtuvieron contexto de diseño y captura de la referencia, Reunión Pública (`2005:668`), Limpieza (`2005:861`), publicadores (`2005:1003`) y el icono editar (`2006:7`). El contexto completo de Vida y Ministerio (`2005:356`) no terminó de responder; se inspeccionó su estructura de nodos y se conservó su hoja funcional existente. No se presenta ese intento incompleto como una extracción completa del frame.

Patrón observado: hoja blanca, fechas destacadas, contenido por salida/actividad, etiquetas de rol junto a sus valores, lápices y triángulos de selección. Las dimensiones del escritorio orientan la adaptación; no se utilizan coordenadas absolutas para formularios reales. Se reutilizan Noto Sans y los assets existentes. Los SVG de lápiz y selección se descargaron de Figma y se guardan localmente, sin URLs temporales en ejecución.

No se editaron archivos de Figma. Sus nombres de personas, direcciones y textos de ejemplo **no se importaron a la base de datos**. No existe un módulo Agasajo en el backend actual: no se inventó a partir de esa pantalla de la maqueta.

## Inventario y trazabilidad

Antes de editar se revisaron rutas, componentes, metadatos de formularios, modelos relacionados, permisos y acciones de los editores. Fuentes principales: `backend/config/{urls,panel,editor_reuniones,editor_predicacion}.py`, formularios Django, `Consulta.tsx`, `App.tsx`, los editores y componentes de selección.

El panel tiene **18 tareas**. Todas adoptan el mismo contenedor de lectura/edición en el lugar del registro, sin quitar campos. La API continúa definiendo el catálogo, sus opciones y los permisos de cada operación.

| Pantalla/tarea | Referencia Figma | Adaptación implementada | Riesgo / contrato conservado |
|---|---|---|---|
| Salidas y conductores | `2005:88` | Editor semanal: fecha lateral, resumen, lápiz y selección; formulario de una salida por vez | Guarda el periodo completo; corrección de publicados confirmada |
| Campañas | Patrón de la referencia | Catálogo por renglón; fechas y territorios del servidor | Conserva relaciones y múltiples territorios |
| Turnos de exhibidores | Sin frame funcional específico | Patrón compartido del catálogo existente | Se conserva la tarea administrativa; no se reactiva su página pública |
| Vida y Ministerio | `2005:356` | Hoja por secciones; lectura y edición de una actividad por vez | Conserva Guía, A02, historial, apoyo y publicación |
| Reunión Pública / reuniones especiales | `2005:668` / adaptación | Lectura de actividades, lápiz, controles específicos y selector buscable | Mantiene sus campos y guardado del programa |
| Reuniones, catálogo general | Adaptación de reuniones | Renglón con todos los metadatos existentes | Las restricciones de publicados siguen en Django |
| Partes del programa | Adaptación de reuniones | Renglón con reunión, orden, sección, tipo, tema, texto y duración | No se infiere tipo por título ni posición |
| Personas asignadas a partes | Adaptación de reuniones | Parte, rol, persona y clasificación existentes | Necesario/Opcional/Por definir conservan sus valores |
| Audio, video y acomodadores | `2005:790` / patrón | Catálogo por renglón; apoyo del programa conserva su bloque | No se inventan funciones obligatorias |
| Personas | Sin ficha específica completa | Renglón y formulario completo; campos privados según API | Se conserva el vínculo a cuentas y sus restricciones |
| Grupos | `2005:1003` | Nombre, responsables y activo dentro del renglón | No se confunden con las salidas de predicación |
| Integrantes de grupos | `2005:1003` / adaptación | Grupo, persona y activo | No elimina personas ni historiales |
| Semanas de limpieza | `2005:861` | Fechas, grupo, notas y estado en el renglón | Publicar conserva confirmación y validación |
| Precursores | `2005:1195` / patrón | Persona, tipo, fecha de referencia y activo | No altera altas/bajas existentes |
| Responsabilidades | `2005:1234` / patrón | Título, persona, activo y notas | Conserva cardinalidad actual; no inventa auxiliares nuevos |
| Lugares de encuentro | Adaptación de la referencia | Nombre, activo, dirección y enlace | No altera política de datos públicos/privados |
| Territorios | `2005:230` / adaptación | Código, color, activo y enlace autorizado | Mapa y geometrías conservan su implementación |
| Puntos de manzanas | Adaptación territorial | Territorio, etiqueta y coordenadas | No incorpora editor cartográfico nuevo |
| Trabajo territorial | Adaptación territorial | Territorio, fecha, terminado, manzanas, notas y campaña | Dependencias y validación en formulario Django |
| Direcciones No llegar | Adaptación territorial privada | Renglón privado con campos existentes | Permiso privado comprobado por servidor |

Las filas de reuniones/partes/asignaciones/apoyo de esta tabla corresponden a cuatro tareas; Vida y Ministerio y Reunión Pública son los dos editores integrados adicionales. No se contabilizan como nuevos módulos.

La consulta pública, el mapa, Mi ficha, teléfonos del conductor y el estado del sistema no se reemplazaron. Las entradas contextuales de limpieza, personas, grupos, territorios, precursores y responsabilidades usan el mismo `Panel`, por lo que heredan el nuevo patrón. **Django Admin sigue siendo la configuración avanzada existente**, sin cambios de templates, cuentas, permisos o geometrías.

## Arquitectura y archivos

| Archivo | Responsabilidad |
|---|---|
| `frontend/src/components/RenglonAdministrativo.tsx` | Contenedor de lectura/edición, lápiz y botón de selección accesibles; no guarda datos por sí mismo |
| `frontend/src/components/SelectorOpciones.tsx` | Select nativo y selección múltiple con opciones entregadas por Django; búsqueda en catálogos extensos |
| `frontend/src/lib/useRenglonPrograma.ts` | Estado de una actividad abierta; copia local para Cancelar, incluida restauración del orden |
| `frontend/src/components/Panel.tsx` | Reutiliza su formulario dentro del registro, mantiene creación, filtros, paginación, reutilización y errores |
| `frontend/src/components/EditorPredicacion.tsx` | Un formulario de salida activo, resumen de las restantes, cancelación y persistencia semanal existente |
| `frontend/src/components/EditorReunion.tsx` | Acciones transaccionales, renglones de Pública/Especial, acceso rápido a puestos y selector buscable compartido |
| `frontend/src/components/HojaVidaMinisterio.tsx` | Presentación semanal y actividad activa; conserva estructura, revisión A02, apoyo y datos restringidos |
| `frontend/src/styles/admin-figma.css` | Estilos limitados a herramientas administrativas; adaptación en escritorio y móvil |
| `frontend/src/main.tsx` | Importación del stylesheet administrativo |
| `frontend/src/assets/admin-figma/{editar,desplegar}.svg` | Iconos originales locales, con dimensiones intrínsecas conservadas |
| `frontend/tests/admin-renglones.js` | Regresión reutilizable en navegador de los 18 catálogos, cancelación, error Django y persistencia |
| `frontend/tests/admin-componentes.js` | Prueba de componente de selector extenso, teclado y cancelación, sin escrituras |

No se modificaron backend, modelos, migraciones, permisos, URLs, dependencias ni contratos HTTP. La reindentación de las ramas de los editores explica parte del tamaño del diff; revisar también ignorando espacios.

## Comportamiento funcional

### Catálogos

- Lectura inicial con valores y etiquetas resueltas desde los catálogos del servidor. Los campos privados no se incorporan al resumen general.
- Un solo renglón en edición. Los demás permanecen legibles con lápices deshabilitados mientras se prepara el actual.
- El lápiz abre el formulario completo existente, incluyendo campos opcionales y privados autorizados. El foco pasa al primer control.
- Guardar realiza el mismo `PUT` con CSRF e `If-Match`; creación conserva `POST`. La lista se actualiza después de una respuesta satisfactoria, sin recargar toda la página.
- Un error 400/403/409 o de conexión mantiene la edición y sus valores. Los errores de campo siguen asociados a sus controles.
- Cancelar descarta cambios locales y pide confirmación si corresponde. Buscar/paginar/crear otro registro no descarta silenciosamente el renglón activo.
- No se añadió eliminación general ni edición masiva. Usar como base conserva su lógica anterior.

### Reuniones y predicación

La API actual guarda **programas completos**: reunión con actividades/asignaciones/apoyo o periodo semanal con salidas. No existe un endpoint de actividad/salida aislada con la misma garantía transaccional del editor.

Por eso los botones se llaman **Guardar programa / Guardar semana**, o **Publicar corrección del programa / de la semana** cuando ya hay publicados. El texto explica que incluye otros cambios pendientes del conjunto. **No se promete persistencia independiente de una sola actividad** ni se modifica el backend para simularla. Esta adaptación conserva seguridad e integridad y es importante en la revisión humana.

- Los demás renglones se muestran en lectura. El triángulo de una persona entra en edición y abre la búsqueda correspondiente; no es un adorno ni guarda por sí solo.
- Cancelar restaura los valores de la actividad y su orden mientras está abierta. En una salida nueva sin guardar, la retira únicamente del documento local.
- Temas, referencias, duraciones, roles, puestos vacíos, ayudantes, clasificación, apoyo y textos privados autorizados se mantienen.
- La clasificación agrupada A02 y los controles complementarios de Vida y Ministerio se conservan; mientras se edita una actividad se termina o cancela ese renglón antes de utilizar esos controles. No se creó una nueva edición masiva.
- La búsqueda e historial se reutilizan desde `SelectorPersonaIntegrado`, también en Reunión Pública. Se conservan inactivos previamente asignados, sin ofrecerlos como asignaciones nuevas.
- Los triángulos de `details` siguen indicando expansión; los selectores usan controles nativos o el combobox existente, con opciones reales.
- Vista previa, importación, plantilla flexible, usar anterior como base, duplicar estructura, quitar componentes autorizados, publicación, retirada y cancelación siguen disponibles.
- No hay autoguardado. La versión pública no se sustituye mientras se escribe o previsualiza. Una corrección publicada continúa requiriendo confirmación.

## Entorno y protección de datos

Se creó **exclusivamente para este trabajo**:

- Base `cartelera_admin_figma_20261101`, propietario `cartelera_validacion`, con fixtures sintéticos nuevos: 14 cuentas temporales y 8 personas ficticias.
- Suite Django en `test_cartelera_admin_figma_20261101`, con el mismo propietario. No usa bases operativas ni la base de aceptación.
- Servidor técnico **`http://127.0.0.4:18004/`**, limitado a ese loopback, con aviso «PRUEBAS ADMIN FIGMA — DATOS FICTICIOS — BASE INDEPENDIENTE» y cookie de sesión propia.
- Compilado en `datos-locales/admin-figma-20261101/dist`. **No se sustituyó `frontend/dist`, que puede utilizar UAT. No se inició, reinició, restauró ni resembró UAT.**
- Configuración, cuentas, sesiones, guiones técnicos y logs privados en `datos-locales/admin-figma-20261101/`, ignorado por Git y con acceso local restringido. No se publican claves, hashes, tokens o sesiones.

La herramienta de mantenimiento se conectó a `postgres` solo para crear las dos bases nuevas con el rol existente. No se alteraron atributos del rol ni permisos de cuentas UAT. La preparación y la suite comprueban el nombre de base y usuario antes de operar.

La Guía utilizada es la copia local ya verificada de `mwb_S_202611.pdf`; SHA-256 `900859a7801085f21ce4aab6941ee9291e8aff86462a6a2dcc83ad7b9ebfed89`. Semana ficticia de prueba: reunión del 10/11/2026. No se inventaron contenidos oficiales ni se importaron personas de Figma.

## Verificaciones ejecutadas

| Verificación | Resultado y alcance |
|---|---|
| Django + PostgreSQL aislado | **167/167 aprobadas**; `suite.log` |
| Migraciones | `makemigrations --check --dry-run`: **No changes detected** |
| Frontend existente | **1 calendario + 8 formularios aprobadas** |
| TypeScript y Vite | `npm run build -- --outDir .../dist` aprobado; no dependencias añadidas |
| Catálogos | **152 comprobaciones**: 18 tareas, todos los campos de metadatos presentes, un formulario activo, Cancelar sin escrituras, error 400 y persistencia después de recargar |
| Componentes | **4 comprobaciones**: filtro extenso, conservación de selección, elección por teclado, cambios pendientes y Cancelar sin escrituras |
| Tres editores | **20 comprobaciones**: lectura, cancelación, duración inválida, historial, guardado, conservación de puestos/tipos, vista previa, corrección semanal e información pública |
| Seguridad de integración | **11 comprobaciones**: 200/409 entre editores, conservación del cambio local, CSRF 403, fallo de red, sesión ausente, lectura sin lápices y denegación a usuario sin permisos |
| Responsive y teclado | **45 comprobaciones**: lectura/edición de grupos, predicación, Vida y Ministerio y Pública en 1440/1280/768/390/320; sin desbordamiento; Escape, opciones activas, salida del selector, iconos y Cancelar con reordenamiento |
| Guía y publicación | **13 comprobaciones**: nueve semanas disponibles, 16 actividades y 15 puestos importados, borrador, A02, publicación, preview y corrección confirmada con conservación de estructura |
| Creación y acceso público | **13 comprobaciones**: acceso rápido al puesto pendiente, cancelar salida nueva sin persistirla, guardar/publicar semana nueva y consulta anónima de ocho secciones sin herramientas administrativas |

Los catálogos del componente extenso se simulan **solo en la prueba**, mediante una respuesta interceptada que nunca se guarda. No son opciones codificadas en la aplicación ni sustituyen las pruebas contra PostgreSQL. Los otros recorridos de persistencia, errores y permisos usan el servidor real del entorno ficticio.

Los guiones de navegador se ejecutaron mediante Playwright CLI y Edge en perfiles independientes. No se atribuyen resultados, velocidad o satisfacción a usuarios reales. No se ejecutó la sesión humana P01–P12.

Durante el trabajo se ajustaron esperas y localizadores del ensayo —contenedor de reuniones, filtro de persona, estado de `details` y comparación de títulos entre lectura/edición—. No se confunden estos errores del guion con defectos del producto. Se corrigieron también el acceso rápido a puestos en lectura, la acción contractual `borrador` desde el renglón de reuniones, la restauración del orden al cancelar y la visibilidad de cambios pendientes del panel.

## Evidencias visuales y diferencias

Archivos locales en `output/playwright/admin-figma-20261101/`, **fuera de Git**:

- `figma-predicacion.png`: export de `2005:88`, referencia original. Contiene textos de la maqueta; no se versiona ni se usa como imagen de la aplicación.
- `predicacion-lectura-{ancho}.png` y `predicacion-edicion-{ancho}.png`.
- `grupos-lectura-{ancho}.png` y `grupos-edicion-{ancho}.png`.
- `vida-lectura-{ancho}.png`, `vida-edicion-{ancho}.png` y equivalentes `publica-*`.
- Anchos: 1440, 1280, 768, 390 y 320. Las capturas de edición pueden reflejar el scroll/foco del control activo; no se utilizan para declarar diferencias porcentuales entre documentos de distinta altura.

Se inspeccionaron capturas de escritorio y móvil. La referencia coloca fechas y datos en dos bloques; esa organización se mantiene en predicación y se apila en móvil. La hoja de reuniones mantiene secciones y roles, sin convertirse en un CRUD genérico. Los controles conservan objetivos táctiles y foco visible, aunque ocupan más espacio que los triángulos pequeños de la maqueta.

Diferencias intencionales: navegación actual, aviso ficticio, filtros y herramientas de preparación, botones transaccionales y operaciones secundarias que Figma no describe completamente. Los catálogos extensos se adaptan al patrón de renglón con pares etiqueta/valor, en lugar de crear una tabla horizontal con todos los campos y desbordamiento en móvil. Los colores actuales y preferencias de contraste se conservan donde resultan compatibles con los componentes reutilizados, según la aclaración del usuario.

| Aspecto | Referencia | Resultado / diferencia conservada |
|---|---|---|
| Fecha de salida | Bloque lateral de 140 px | 140 px en escritorio; 84 px en tablet; cabecera apilada en móvil |
| Alto de salida | Ejemplos de 220 px | Alto automático: no recorta notas, errores ni campos privados autorizados |
| Espaciado | 18 px entre fecha y contenido; 16 px entre salidas | Se conserva ese orden de magnitud en escritorio; se reduce en móvil |
| Cabecera de hoja | Franja degradada de 18 px | Catálogos con franja de 5 px; los editores conservan su cabecera y navegación existente |
| Tipografía | Noto Sans; roles pequeños | Noto Sans local; etiquetas y objetivos táctiles mayores para la edición real |
| Lápiz y triángulo | Iconos pequeños junto al dato | SVG originales dentro de botones de al menos 44 px; no decorativos |
| Ancho y posición | Frame 1440 px y hoja de 1240 px en predicación | Layout fluido dentro del contenedor existente; sin copiar posiciones absolutas |
| Datos y acciones | Ejemplos estáticos | Datos Django, permisos, errores, borradores, confirmaciones e historial |
| Color | Fondo cálido, beige y negro | Se mantienen también colores existentes en controles y Administrador; no es criterio principal tras la aclaración del usuario |

Estas diferencias son explícitas: no se presenta esta entrega como una réplica gráfica exacta del frame.

No se declara igualdad visual de todos los frames ni una comparación visual automatizada con contenido idéntico. Los datos de prueba y los de la maqueta son distintos.

## Cómo probar localmente

1. Usar **http://127.0.0.4:18004/**. Debe mostrarse el aviso de base ficticia independiente. Esta URL no es UAT ni producción.
2. Entrar personalmente con una cuenta temporal de este entorno. Sus credenciales están únicamente en `datos-locales/admin-figma-20261101/credenciales.json`. `uat_coordinacion` permite revisar el Administrador completo; las cuentas de módulos permiten comprobar las restricciones. No usar contraseñas de UAT suponiendo que son las mismas.
3. En Predicación, abrir «Editar semana y borradores». Pulsar lápiz o triángulo, editar, Cancelar o guardar explícitamente la semana. En periodos publicados, revisar la confirmación de corrección.
4. En Administración, elegir una tarea. Verificar lectura de los demás registros, Guardar/Cancelar del activo y mensajes de error. No se necesita Django Admin para esas ediciones habituales.
5. En reuniones, abrir un borrador o importar la Guía. Editar una actividad, asignar participantes, clasificar puestos y preparar el apoyo. Revisar la vista previa antes de publicar un programa **ficticio**.

Si el servidor técnico se detuvo, desde la raíz del repositorio: `backend/.venv/Scripts/python.exe datos-locales/admin-figma-20261101/entorno.py servir`. No ejecutar `preparar` de nuevo ni restablecer UAT. El compilado ya está separado. Para recompilar: `npm run build --prefix frontend -- --outDir ../datos-locales/admin-figma-20261101/dist`.

Los dos guiones versionados de navegador requieren una página autenticada del entorno ficticio; sus comentarios y guardas impiden dirigirlos accidentalmente a otro origen. Los wrappers locales que cargan sesiones están en la carpeta privada. No se añadió una plataforma CI ni una biblioteca de componentes nueva.

## Git, límites y próximos pasos

- Persisten cambios previos de documentación de 4C y sus herramientas. No se mezclaron ni sobrescribieron. La implementación de este trabajo es frontend, iconos, pruebas e informe.
- No se hizo push, despliegue, configuración de Oracle, migración de información real, conciliación, modificación operativa o creación de cuentas definitivas.
- Propuesta de consolidación: un commit frontend/componentes/editores y otro de pruebas/informe. Selección explícita de rutas; excluir `datos-locales/`, `output/`, sesiones, backups y evidencias personales. No se requiere incluir los cambios anteriores de 4C.
- El usuario indicó **«Me resulta cómoda; continuemos con la validación»** respecto de la edición por renglón. Se registra esa valoración, sin atribuirle pruebas de persistencia, tiempos, revisión móvil o aprobación operativa que no comunicó. Esas verificaciones humanas continúan pendientes; no se afirma que sea más rápido que Excel sin medirlo.
- Teléfono físico, lector de pantalla con operador, zoom nativo y pruebas exhaustivas entre navegadores quedan pendientes. Las pruebas responsive y de teclado no los sustituyen.
- Los errores de **guardado** se refinaron el 02/11 como se detalla abajo. Los mensajes de carga/reutilización y otras pantallas no se declaran revisados exhaustivamente por esa mejora.
- Los bloques complementarios de los programas no se transformaron en modelos independientes ni en nuevas operaciones de guardado parcial. No se promete autoguardado, edición masiva o versionado paralelo.
- El entorno técnico conserva los registros de los ensayos: **no es una semilla limpia para aceptación humana**. Preparar una sesión humana debe tener su propio control de entrada, sin reset automático.

La siguiente decisión corresponde a la revisión humana de esta interacción. No se extiende el alcance hacia producción ni se cambia la política de datos o permisos por motivos visuales.

## Refinamiento del 02/11/2026: recuperación de errores

Tras la valoración de comodidad del usuario y su instrucción de continuar implementando, se resolvió el pendiente de mensajes técnicos de guardado:

- `comprobarRespuestaEdicion` y `mensajeErrorEdicion`, en `frontend/src/lib/api.ts`, centralizan los avisos de los tres editores. No alteran validaciones ni contratos HTTP.
- Una respuesta HTML, incluso con HTTP 200, no se interpreta como confirmación de escritura. HTML 401/403 recibe un aviso de acceso; JSON malformado y fallos de conexión reciben un aviso en español sin mostrar fragmentos técnicos o contenido de la respuesta.
- Se indica que los cambios permanecen en pantalla y que debe comprobarse el resultado antes de reintentar. Una conexión interrumpida no permite asegurar que el servidor no llegó a guardar; no hay reintento automático que pueda duplicar una creación.
- Los errores JSON de campos, permisos y conflictos siguen sus rutas anteriores. Las validaciones de Django permanecen específicas; el renglón no se cierra ante el error.
- Se añadieron **6 pruebas** en `frontend/tests/formularios.mjs`: red, JSON malformado, HTML de acceso, HTML de error/éxito aparente, preservación de JSON y mensajes específicos. Resultado actual: **14/14 formularios y 1/1 calendario**; TypeScript/Vite aprobados.
- **24 comprobaciones nuevas de navegador**: cuatro fallos en cada uno de Panel, Vida y Ministerio y Predicación, comprobando aviso y retención del renglón/valores. Se interceptaron únicamente escrituras de este ensayo; no se enviaron modificaciones de negocio al servidor. Evidencia local: `datos-locales/admin-figma-20261101/refinamiento-errores.log`.
- No se repitió la suite Django para este cambio de mensajes frontend. Las 167 pruebas indicadas arriba pertenecen a la implementación anterior; el backend no cambió.

Se compiló exclusivamente en el directorio técnico separado. UAT, datos reales, permisos y dependencias permanecen fuera del alcance. Sin commits nuevos, push ni despliegue en este refinamiento.

## Refinamiento del 02/11/2026: volver de vista previa sin perder Cancelar

**ADMIN-PREVIA-01 — defecto confirmado de interfaz, prioridad media.** En Vida y Ministerio se reproducía este recorrido: abrir una actividad, cambiar su tema, solicitar vista previa y volver a editar. El tema local se conservaba, pero el renglón regresaba a lectura y desaparecía Cancelar. No se había guardado ni publicado; se perdía la copia de deshacer de la actividad porque su controlador se desmontaba con la hoja durante la vista previa.

Corrección mínima:

- `HojaVidaMinisterio` utiliza el controlador de renglón que ya existe en `EditorReunion`, en lugar de mantener otro controlador dentro de la hoja. La copia original y el índice activo sobreviven al cambio de vista, sin añadir otro estado de negocio ni versionado.
- Al volver, el renglón continúa abierto y Cancelar puede restaurar el tema, puestos y orden anteriores. El documento completo sigue guardándose únicamente mediante las acciones explícitas existentes.
- `EditorReunion` y `EditorPredicacion` devuelven el foco al renglón activo al regresar; si no hay uno abierto, lo devuelven a las acciones de trabajo. Se conserva la separación entre edición y presentación pública.

Regresión versionada: `frontend/tests/vista-previa-renglon.js`. **43 comprobaciones aprobadas en navegador**: Vida y Ministerio y Pública, en borrador y publicados; salidas existentes y nuevas; dos viajes de vista previa por caso; cambios locales presentes, renglón y foco conservados, Cancelar operativo y documento del servidor sin modificaciones. También se verificó el retorno de foco sin un renglón activo. El ensayo cuenta las peticiones y confirma ausencia de guardados y publicaciones: los POST utilizados son exclusivamente de previsualización.

Se repitieron **14 pruebas de formularios y 1 de calendario**, además de TypeScript y Vite, con resultado satisfactorio. Logs y reproducción anterior en `datos-locales/admin-figma-20261101/previa-*.log` y `previa-reproduccion-antes.json`, fuera de Git. No se repitió Django porque no cambió el backend. No se modificaron UAT, bases operativas, permisos, esquema o dependencias. Compilado solo en el entorno técnico independiente.

## Refinamiento del 02/11/2026: continuar desde el mismo renglón

**ADMIN-FOCO-01 — defecto confirmado de accesibilidad, prioridad media.** Al cancelar una actividad, el control enfocado desaparecía y el foco quedaba en `BODY`. Guardar desde la barra una actividad sin cambios también podía dejar abierto el renglón: su versión no cambiaba y el cierre dependía de ese cambio.

Se implementó:

- `frontend/src/lib/focoEdicion.ts`: retorno de foco después del render a un control visible y habilitado, con desplazamiento mínimo y margen para la barra fija. No activa botones ni guarda datos.
- `useRenglonPrograma`: Cancelar devuelve el foco a la posición original, incluso después de reordenar; Guardar desde el renglón devuelve el foco al lápiz. `EditorReunion` contempla también guardar desde su barra, incluso sin cambios de versión, y solo cierra tras respuesta satisfactoria.
- `Panel`: identificadores estables por tarea/registro y retorno de foco después de que la **lista nueva esté renderizada**. Guardar o Cancelar vuelve al registro; cancelar una creación vuelve a Crear nuevo. Si un cambio hace que el registro salga del filtro, se enfoca el resultado de la operación. Los paneles contextuales mantienen su cierre existente, sin intentar enfocar controles de un panel desmontado.
- `EditorPredicacion`: Cancelar vuelve al lápiz o, para una salida nueva sin guardar, a Agregar salida. Guardar busca el ID persistido en la respuesta para enfocar su posición actual; ante una creación múltiple sin destino inequívoco vuelve a Agregar salida. Un error mantiene la edición y enfoca el aviso.
- `RenglonAdministrativo` admite un identificador opcional; no se modificaron campos, opciones, permisos, reglas ni contratos.

Guion versionado: `frontend/tests/foco-renglones.js`. **27 comprobaciones aprobadas** con servidor real y datos ficticios: Guardar/Cancelar, creación, registro que sale del filtro, retorno desde la barra, reordenamiento cancelado, retomar edición con Enter y fallo de conexión. Se guardaron/restauraron valores de prueba y se crearon registros **solo en la base técnica**; no se eliminaron registros ni se publicaron programas en este ensayo. El error de conexión se simula únicamente en la petición de ese caso.

Se repitieron las **43 comprobaciones de vista previa** y las **24 de recuperación de errores**, todas aprobadas. También **14 pruebas de formularios + 1 de calendario**, TypeScript y Vite. Evidencias privadas: `foco-regresion.log`, `foco-previa-regresion.log`, `foco-errores-regresion.log`, `foco-formularios.log`, `foco-calendario.log` y `foco-build.log` en la carpeta técnica. No se repitió Django para estos cambios de foco frontend.

UAT, compilado `frontend/dist`, backend y dependencias permanecen sin cambios por este refinamiento. Sin despliegue, push ni cuentas operativas nuevas. La revisión humana y la accesibilidad con lector de pantalla físico siguen pendientes.

## Refinamiento del 02/11/2026: avisos de cambios pendientes exactos

**ADMIN-CAMBIOS-01 — defecto confirmado de interfaz, prioridad media.** En Panel y Predicación, escribir y restaurar manualmente el valor original seguía mostrando «Cambios sin guardar». El aviso dependía de haber utilizado un control, en vez de comparar los datos que quedaban en edición.

Corrección:

- `frontend/src/lib/cambiosEdicion.ts` centraliza representaciones **locales de comparación**, no versiones de servidor ni firmas de seguridad. Los valores que se envían a Django no se transforman ni se filtran mediante estas funciones.
- Panel utiliza los metadatos de controles existentes: el mismo ID numérico/textual de un select representa la misma opción; los conjuntos de casillas no dependen del orden de selección. Al restaurar texto o casillas se elimina el aviso falso. Una copia «Usar como base» continúa siendo una creación pendiente.
- Predicación compara sus filas contra la última carga o guardado **confirmado**, incluyendo eliminaciones locales pendientes. Cancelar un renglón no oculta cambios de otro; quitar un duplicado aún no guardado puede devolver la semana a su estado original.
- Reuniones compara de forma consistente las tres vías de carga/guardado. `19:30` y `19:30:00` son equivalentes para el aviso; segundos y fracciones distintos de cero se conservan. Siguen detectándose cambios de duración, participantes, notas, clasificación, orden y campos adicionales.
- No se recortan espacios de textos ni se redondean números para compararlos. Por definir, Opcional y Necesario continúan siendo estados distintos. No se añade autoguardado ni se evita la validación al pulsar Guardar/Publicar sin cambios.

Pruebas añadidas: **10 pruebas unitarias** en `frontend/tests/formularios.mjs`, con resultado **24/24 formularios + 1/1 calendario**. Incluyen precisión, fracciones de segundo, orden de filas frente a conjuntos de territorios, inmutabilidad y campos adicionales. TypeScript/Vite aprobados.

Guion de navegador: `frontend/tests/cambios-pendientes.js`, **27 comprobaciones aprobadas**. Se verificaron restauración manual, controles equivalentes, navegación protegida ante cambios reales, creación vacía, copias pendientes, cambios en otro renglón, retirada local sin eliminar en servidor, actualización de la base tras guardar y reuniones abiertas directamente desde la cartelera. Los guardados de notas se realizaron en un borrador ficticio y restauraron su valor anterior; no se publicaron programas ni se enviaron eliminaciones.

Las regresiones detectaron también un retorno de foco demasiado temprano al guardar una semana con varias salidas. El controlador de renglón y Predicación ahora programan ese retorno **después del render** que cierra la edición y habilita los controles, en vez de hacerlo dentro de la respuesta de la petición. Se reutiliza `finalizar` desde la barra de reuniones y su renglón. Las regresiones de foco (**27**), vista previa (**43**) y errores (**24**) se repitieron con resultado satisfactorio.

Evidencias privadas: `cambios-regresion.log`, `cambios-foco-regresion.log`, `cambios-previa-regresion.log`, `cambios-errores-regresion.log`, `cambios-formularios.log`, `cambios-calendario.log` y `cambios-build.log`, bajo `datos-locales/admin-figma-20261101/`. No se repitió Django para estos cambios frontend. El entorno técnico conserva sus fixtures de ensayo; UAT, datos operativos, backend, esquema, permisos y dependencias no se modificaron. Sin despliegue ni push.

## Refinamiento del 02/11/2026: encontrar los errores de guardado

**ADMIN-ERROR-FOCO-01 — defecto de accesibilidad confirmado por inspección, prioridad media.** Panel devolvía el foco al botón que inició el guardado incluso cuando Django rechazaba los datos o fallaba la conexión. En formularios largos el resumen podía quedar fuera de la pantalla.

- El resumen de errores ahora recibe foco después de terminar la petición y habilitar el formulario. No se reintenta el guardado ni se cierran los valores locales.
- Los mensajes de campos conocidos incorporan botones con sus etiquetas reales para ir al control mediante clic o Enter. Los errores generales o de campos desconocidos siguen siendo texto. Las selecciones múltiples admiten foco programático sin añadir una parada al recorrido de Tab.
- Se reutilizan los estilos y las descripciones accesibles existentes. No cambian las reglas de validación, los mensajes del servidor, contratos, permisos ni persistencia.

`frontend/tests/errores-panel.js`: **9 comprobaciones de navegador aprobadas**: error de campo, conservación del valor, salto mediante Enter, descripción accesible, conflicto general, ausencia de enlaces inexistentes, error de red, móvil 390×844 y cuatro escrituras interceptadas. No se enviaron cambios de negocio. Las etiquetas se toman de los metadatos reales; el guion no presupone que el campo se llame visualmente «Nombre».

Se repitieron **24 comprobaciones de recuperación de errores** de Panel, reuniones y Predicación; **24 pruebas de formularios + 1 de calendario**, TypeScript y Vite, con resultado satisfactorio. También se revisaron hooks, controles de teclado y reutilización según la habilidad React. No se repitió Django para este cambio frontend. Las pruebas no sustituyen una sesión con lector de pantalla ni la aceptación humana.

Logs privados `errores-panel-{browser,regresion,build,unit,calendario}.log` en la carpeta técnica ignorada. Compilado exclusivamente en `datos-locales/admin-figma-20261101/dist`. Sin modificaciones de UAT, registros operativos, backend, esquema o dependencias; sin despliegue, commits ni push.

## Refinamiento del 02/11/2026: explicar los resultados de búsqueda

**ADMIN-BUSQUEDA-01 — mejora de claridad, prioridad media.** El selector largo del panel conserva la opción asignada al filtrar. Sin explicación, una búsqueda sin coincidencias parecía devolver esa opción como resultado.

`SelectorOpciones` muestra ahora un estado con la cantidad de coincidencias (excluyendo las selecciones conservadas que no coinciden) y explica cuándo se conserva la selección actual. La búsqueda ignora espacios exteriores, además de acentos y mayúsculas como antes. Limpiar la búsqueda restaura todas las opciones. No modifica la selección ni los valores enviados a Django. El estado queda asociado mediante `aria-describedby` tanto a la búsqueda como al selector, preservando las descripciones anteriores. No cambia el selector integrado de participantes de reuniones, que ya ignoraba espacios exteriores.

`frontend/tests/busqueda-opciones.js`: **11 comprobaciones aprobadas** en escritorio y móvil 390×844, usando un catálogo sintético interceptado de 60 personas. Incluye cero coincidencias, explicación de conservación, ausencia de desasignación, asociación accesible, acentos y espacios, conteo exacto, elección y limpieza. Ninguna escritura llega al servidor. El catálogo sintético no se carga en la base.

Regresiones: **4 comprobaciones** del selector extenso y teclado; **9** del resumen de errores. **24 pruebas de formularios**, TypeScript y Vite aprobados. No se repitieron calendario ni Django para este cambio de presentación. Evidencias privadas `busqueda-{browser,componentes,errores,unit,build}.log` bajo la carpeta técnica ignorada.

Solo se compiló el entorno independiente `.4`; sin modificar UAT, datos operativos, backend, permisos, dependencias o esquema. Sin despliegue, commits ni push. La accesibilidad comprobada automáticamente no sustituye la revisión con lector de pantalla ni la aceptación humana.

## Refinamiento del 02/11/2026: continuar después de asignar desde historial

**ADMIN-HISTORIAL-01 — mejora de interacción, prioridad media.** Se verificó que Cerrar sin asignar ya devuelve el foco al botón Consultar historial. Sin embargo, Asignar esta persona seguía ese mismo recorrido y dejaba abierta la lista, aunque la elección ya había terminado.

`SelectorPersonaIntegrado` reutiliza ahora `elegir` al asignar desde el historial: actualiza la selección local, cierra diálogo y desplegable y devuelve el foco al combobox después de desmontar el diálogo nativo. Cerrar sin asignar conserva su funcionamiento anterior. No hay guardado automático ni nuevas consultas, permisos o reglas de asignación.

`frontend/tests/historial-seleccion.js`: **11 comprobaciones aprobadas** en 1280×900 y 390×844. Incluyen cierre sin elección, foco conservado, cierre de diálogo/lista al asignar, nombre visible, continuación con teclado y Cancelar edición restaurando la persona original. Todas las escrituras se bloquean; no se crearon ni modificaron asignaciones guardadas. Se usaron exclusivamente personas ficticias existentes.

Regresión de vista previa: **43 comprobaciones aprobadas**, sin escrituras ni publicaciones. **24 pruebas de formularios**, TypeScript y Vite aprobados. No se repitieron calendario ni Django para este ajuste frontend. Logs privados `historial-{browser,previa,build,unit}.log` bajo la carpeta técnica ignorada. La primera reproducción confirmó el retorno anterior al botón Historial; se conserva en `historial-repro.js`.

Compilado solo en el entorno independiente `.4`; UAT y datos operativos intactos. Sin cambios de backend, esquema, dependencias o permisos, sin despliegue ni push. No se atribuye aceptación humana a estos ensayos técnicos.
