# Editores integrados, teléfonos y campañas

Implementación local autorizada por «Implementa todo» el 14/10/2026. Sustituye el estado de propuesta pendiente de los documentos anteriores. Existe una carga pública parcial local; sin recursos cloud, despliegue ni cambios al sitio publicado. Estado vigente de estabilización y autorización privada en el [informe de correcciones](estabilizacion-vida-y-ministerio.md).

## Preparar programas

### Interfaz unificada — corrección posterior del 14/10

La edición cotidiana se inicia **en cada página de la cartelera**, conservando cabecera, sección y URL. Al iniciar sesión aparecen Editar y las acciones de crear/consultar borradores según permisos. Reuniones abren el registro elegido dentro de su página; predicación abre su semana en esa misma sección. Limpieza, grupos/integrantes, personas, precursores, responsabilidades y territorios reutilizan formularios contextuales sin menú administrativo. Manzanas, historial y campañas se gestionan desde Territorios. El inicio de sesión regresa a la sección desde la que se inició.

El modo de edición es compacto: tema/duración/participantes visibles; datos generales, formato y apoyo desplegables. Guardar mantiene las reglas de borrador/publicación; regresar muestra la consulta actualizada. No se guardan cambios al pulsar volver con modificaciones pendientes sin confirmar descarte.

**Editor:** cuenta con grupos/permisos de la tarea, sin necesitar Es personal. Puede editar en la cartelera; no ve Administración ni accede a Django Admin. El permiso view_persona usado para seleccionar nombres no permite abrir el catálogo completo con contactos si no tiene permisos de mantenimiento de personas.

**Encargado:** cuenta marcada Es personal, con permisos de gestión correspondientes. Tiene la misma cartelera editable y además el enlace Administración para gestión general y configuración avanzada. Es personal no concede automáticamente todos los permisos ni acceso general a listas telefónicas; esa restricción por conductor/día sigue intacta. No se modificaron perfiles reales en esta corrección.

Esta organización sustituye las instrucciones históricas siguientes que iniciaban la edición desde Panel de trabajo. El panel de encargados enlaza a las páginas para la edición diaria y conserva las tareas generales de gestión.

Iniciar sesión con cuenta de personal y permisos funcionales; en Panel de trabajo elegir **Preparar Vida y Ministerio**, **Preparar Reunión Pública** o **Preparar Predicación semanal**. Las tareas individuales y Admin siguen disponibles para borradores y configuración. Una cuenta no obtiene permisos por ver un botón; Django valida cada operación.

### Reuniones

Una pantalla reúne fecha/hora/título/notas, referencia semanal para Vida y Ministerio, actividades, tipos, secciones, puestos y apoyo. Vida y Ministerio ofrece apertura, tres secciones y cierre; Reunión Pública ofrece apertura, discurso y estudio/cierre. Secciones y roles son editables y admiten excepciones. Los controles y guardado compartidos evitan duplicar reglas, manteniendo entradas específicas por tipo.

Crear vacío o desde plantilla flexible. La plantilla aporta las secciones disponibles, no un programa oficial ni cantidades/canciones/roles/duraciones obligatorios. Agregar actividades y puestos, elegir personas por nombre, dejar puestos pendientes, ordenar con Subir/Bajar y guardar todo junto. La referencia semanal se almacena como parte informativa del encabezado, no se duplica en notas ni requiere un campo adicional.

Al reabrir se recuperan tipos, secciones/orden, puestos con y sin persona, texto y minutos. Cada Parte tiene tipo explícito y duración nullable positiva. Las partes antiguas quedan sin_clasificar y duración pendiente, sin inferencias. Una Asignacion representa un puesto; persona NULL significa pendiente. No se crean Personas ficticias para ese estado.

Duraciones enteras positivas, información sin tiempo y horarios derivados. Minutos desconocidos interrumpen el cálculo siguiente; no se tratan como cero ni se fija un total obligatorio. Django calcula horarios de consulta/vista previa; el editor muestra una estimación reactiva. Campo principal = tema o referencia principal; texto adicional = referencia/detalle. No hay tres campos independientes tema/referencia/descripción ni soporte de salas simultáneas.

Vista previa usa únicamente campos públicos. Publicar valida fecha/hora/título y actividades identificables; no inventa roles/canciones obligatorios. Guardar borrador admite contenidos, puestos y duraciones pendientes; fecha/hora/título y nombres de roles siguen siendo necesarios para persistir un documento válido.

### Reutilización

En el editor, Usar como base crea una copia en memoria sin IDs, nueva fecha por completar, participantes vacíos y datos privados limpios; conserva estructura, roles, hora y minutos. Opciones desmarcadas permiten conservar temas/referencias/notas públicas o canciones. No publica ni cambia el original. El flujo anterior de base también limpia temas/textos y conserva puestos pendientes, tipos y duraciones; no conserva textos automáticamente como antes.

### Predicación

Semana lunes-domingo; salidas con fecha/hora/modalidad/lugar/conductor/auxiliar/territorios/notas y privados aparte. Presencial necesita punto de encuentro al publicar; telefónica no requiere ese lugar. Ambas necesitan conductor y territorios al publicar. Borradores admiten conductor/lugar/territorios pendientes; fecha y hora son necesarias para guardar la fila.

Guardar, previsualizar o publicar todo el periodo de forma atómica. Filas existentes omitidas no se borran: eliminación requiere IDs explícitos, permiso específico y estado borrador. Se conserva el orden cronológico al reabrir, sin un modelo ProgramaSemanal. La pantalla muestra estados individuales; no hay estado semanal persistido.

Usar semana de base agrega nuevas salidas conservando día relativo/hora/modalidad/lugar; limpia participantes, territorios, notas y privados. Territorios/notas públicas solo se conservan mediante selección explícita. También puede duplicarse una fila como estructura sin participantes ni privados. No cambia la semana de origen.

Las modalidades vigentes son presencial y telefónica. La aclaración posterior del usuario unificó virtual y telefónica; esa conversión local y la carga parcial se documentan en continuidad. No se debe ofrecer virtual como tercera modalidad.

## Publicados, retirada y conflictos

Publicado permanece visible mientras se edita en navegador. **Publicar corrección** exige confirmación y sustituye atómicamente el contenido validado. No hay Guardar borrador sobre publicado. Retirar a borrador y Cancelar son acciones independientes con permisos/confirmación, que no guardan los demás cambios pendientes. Cancelación conserva registro y aviso público.

Quitar componentes persistidos de publicados está bloqueado; retirar primero a borrador si hace falta cambiar la estructura mediante eliminaciones. Cambiar participantes cubiertos se admite mediante corrección; no vaciar un puesto publicado silenciosamente. Admin/panel anterior no editan directamente publicados/cancelados; usar las acciones integradas.

Versiones If-Match cubren todo el conjunto, incluidos hijos, puestos vacíos y relaciones. Un conflicto rechaza sin sobrescribir; el navegador conserva los cambios hasta que el usuario decida descartarlos. Se bloquean brevemente tablas del dominio y luego filas, en orden común con el panel anterior, para incluir escritores de Admin/panel y evitar interbloqueos. Predicación no añade un contenedor semanal. Adecuado para poco tráfico; revisar granularidad si aumenta la concurrencia. No sustituye un historial paralelo ni la coordinación al editar borradores desde Admin.

Sin autoguardado ni versionado paralelo: cerrar una corrección sin confirmar pierde los cambios. Auditoría estándar registra autor/operación, no versiones completas recuperables. Las plantillas funcionales definitivas y su comodidad deben validarse con responsables sobre una referencia actualizada.

Permisos acotados nuevos: reuniones.quitar_componentes_borrador, reuniones.retirar_programa, predicacion.quitar_salidas_borrador y predicacion.retirar_salidas. configurar_permisos los asigna a sus grupos funcionales, sin permisos generales delete ni cambios de usuarios. No se borran Personas al quitar puestos.

## Teléfonos por manzana

TelefonoManzana guarda manzana, número como texto, observaciones privadas y activo. Territorio se obtiene de la manzana, sin duplicarlo. Solo la cuenta vinculada a Persona activa que sea conductor de una salida telefónica publicada **hoy en America/Montevideo** puede consultar números activos de sus territorios activos. Auxiliar, personal, permiso privado y superusuario sin asignación no dan acceso a la lista.

Mi ficha ofrece Consultar teléfonos asignados solo para salidas elegibles. El servidor revalida cada consulta y devuelve no-store. La pantalla elimina datos al cambiar de día, al ocultarse o ante rechazo; reconsulta autorización periódicamente mientras está abierta. Sin localStorage ni impresión pública de números. Datos ya vistos/copiados no pueden revocarse retroactivamente; la interfaz puede tardar hasta el próximo refresco en reflejar un cambio de conductor durante el mismo día, pero toda consulta nueva se verifica en servidor.

Enlaces telefónicos antiguos se excluyeron del endpoint privado general y de los formularios habituales de territorio. Su columna se conserva sin migrar documentos externos: esos enlaces no garantizan revocación por fecha/asignación.

Admin de teléfonos también limita filas/manzanas a las asignaciones telefónicas vigentes; su __str__ no contiene números para evitar filtrarlos al historial. Cargar/corregir desde Admin requiere además permisos de mantenimiento, sin lecturas generales para administradores no asignados. No hay importación masiva ni teléfonos reales cargados. Para una carga operativa futura se debe acordar el responsable/procedimiento dentro de esta política estricta.

## Historial, campañas y mapa

**Campañas.** En Administración → Campañas → Crear nuevo, indicá el inicio y el fin. El nombre es opcional. Todas las salidas publicadas de esas fechas, incluidas ambas, pertenecen a la campaña activa en todo el territorio. Si coinciden dos campañas, se muestran ambas a quien tenga `view_campania`. Editar el período o desactivar la campaña actualiza las vistas y exportaciones sin cambiar el trabajo registrado.

**Después de la salida.** En Predicación o Mi ficha, el conductor o auxiliar con una cuenta vinculada a su ficha activa puede elegir **Registrar trabajo** desde la hora de inicio local de la salida publicada. Para una salida anterior, ajustá el período de consulta.

1. Marcá cada territorio completo o las manzanas efectivamente realizadas. El resto queda sin informar.
2. Podés agregar una nota por territorio. Se añade a las anteriores. Solo la leen quienes tienen el permiso de información privada.
3. Elegí **Guardar trabajo**. Para corregirlo, usá **Revisar trabajo**. Si otra persona ya lo cambió, cerrá y volvé a abrir el registro para ver la última versión.

La asignación por sí sola no crea historial. Cada salida admite un registro por territorio. El guardado es conjunto y queda auditado. Este formulario no borra registros anteriores. Si cambió la distribución de las manzanas registradas o la fecha, consultá al encargado antes de volver a editar. El acceso a teléfonos sigue limitado al conductor el día de la salida telefónica.

**Seguimiento.** En el mapa operativo, Campañas especiales diferencia territorios sin registro, con trabajo parcial y con un registro de territorio terminado dentro del período. Varias salidas parciales no se suman automáticamente como un territorio terminado.

**Exportación.** En Administración → Trabajo territorial, elegí Desde y Hasta y pulsá **Descargar CSV para Excel**. El intervalo inicial cubre los últimos 30 días. Se aplica el límite habitual de 366 días entre fechas. Las notas se excluyen de forma predeterminada. Si tenés permiso y las incluís, tratá el archivo como privado. Los registros históricos sin salida vinculada tienen vacías las columnas Salida y Hora.

La migración `predicacion.0010_trabajo_por_salida` agrega el vínculo opcional y la restricción de unicidad. Conserva las relaciones de campaña antiguas como datos históricos. La cobertura actual se calcula por fechas.

- GET/PUT `/api/salidas/<id>/trabajo/` con sesión. Para guardar se requiere CSRF y la versión recibida en `If-Match`.
- GET `/api/trabajos/exportar/?desde=AAAA-MM-DD&hasta=AAAA-MM-DD` con permisos del catálogo de trabajo. El parámetro opcional `notas=1` exige el permiso privado.

## Endpoints

- GET/POST `/api/editores/reuniones/`; GET/PUT `/api/editores/reuniones/<id>/`.
- POST `/api/editores/reuniones/previsualizar/` no persiste.
- GET/POST `/api/editores/predicacion/?desde=...&hasta=...` (periodo máximo siete días).
- GET `/api/salidas/<id>/telefonos/`, sesión y asignación específica.

Escrituras con sesión y CSRF; versión If-Match en actualizaciones. Serializadores administrativos usan IDs, públicos conservan nombres y excluyen puestos sin persona. Los campos públicos de horarios/duración/tipo se añadieron sin exponer privados. No registrar datos de teléfonos en auditoría textual.

## Migraciones locales

Copia privada previa en datos-locales/copias con catálogo pg_restore comprobado. Aplicadas reuniones.0002; predicacion.0002, 0003 y 0004. Añaden campos de actividad, persona nullable en puesto, conductor nullable en borrador, modalidad telefónica, teléfonos y campañas. Sin interpretar textos ni alterar estados de programas existentes.

Retroceder después de utilizar tipos/duraciones/campañas pierde esa información; volver a persona/conductor no nullable requiere resolver NULL antes, nunca inventar personas ni borrar pendientes automáticamente. Copia local no sustituye respaldo externo ni preparación de producción.

## Verificación final del 14/10

- 88/88 pruebas Django/PostgreSQL aprobadas; CSRF, permisos, IDs ajenos, guardado completo, conflictos de hijos, puestos pendientes, teléfonos, campañas y compatibilidad del panel.
- TypeScript/Vite y pruebas de calendario aprobados; makemigrations --check --dry-run sin cambios y migrate --check aprobado.
- Chromium con servidor y PostgreSQL temporal real: guardar/reabrir/previsualizar/publicar Vida y Ministerio, corregir sin retirar publicado, crear Reunión Pública, guardar borrador semanal sin conductor y publicar tras completarlo. Copia conserva puestos/duración y deja intacto el origen; móvil 390 px sin desbordamiento. Consulta/ocultación de teléfonos en Mi ficha y campaña en mapa verificadas; público sin métricas ni teléfonos.
- Capturas ficticias en output/playwright, ignoradas por Git. Base/cuenta temporal y credenciales de ensayo retiradas. Base local de trabajo: 19 modelos de dominio, cero registros operativos y una cuenta local; sin carga real.

Limitaciones: ensayo humano de comodidad y formatos definitivos pendiente; sin salas paralelas ni versiones de trabajo persistentes sobre publicados. Sigue pendiente carga real autorizada, integración externa de copias y despliegue. Cambios en copia local de trabajo, sin commit/push en esta entrega.
