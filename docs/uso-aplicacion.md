# Uso de la aplicación local

## Preparar como una hoja — 05/12/2026

Al abrir un programa se muestra **Preparar programa** (o **Preparar semana**). VM utiliza filas con tema, minutos y participantes; Pública muestra sus datos propios; Predicación presenta las salidas en tabla. Escribir modifica el documento local y Tab continúa al campo siguiente. **Guardar cambios** guarda el conjunto sin publicar. Para ajustar estructura, roles, tipos, notas, información restringida, reordenación u otras funciones, abrir **Más opciones**: los cambios permanecen al volver a la hoja.

Los apoyos están en su bloque desplegable. **Confirmar publicación** continúa siendo una acción independiente, con validaciones de Django. Las correcciones de publicados conservan la versión visible hasta confirmar.

**Agregar actividad** lleva el cursor al tema nuevo; **Agregar participante**, al selector correspondiente. La referencia o detalle permanece editable aunque esté vacío o ya hayas completado el tema. En Predicación, **Agregar salida** lleva el cursor a la hora de la fila nueva. Estas acciones preparan cambios locales: usá **Guardar cambios** para conservarlos.

En la entrada de reuniones, **Esta semana y próximos programas** incluye los programas de la semana actual aunque la reunión haya pasado. Los anteriores siguen disponibles en la búsqueda completa. No existe sincronización automática con Excel o Sheets ni pegado de rangos completos de una planilla; la hoja es una interfaz sobre los mismos datos de Django.

En Predicación, esperá a que termine Guardar o Revisar antes de cambiar de semana o volver al programa. Esos controles se habilitan al finalizar la operación. Si cambiás de semana con ediciones pendientes, cancelar la confirmación conserva lo que estabas preparando; aceptar descarta los cambios locales y abre la otra semana. Elegir otro día de la misma semana conserva el documento sin pedir descarte.

## Recorrido simplificado — 04/12/2026

1. Iniciar sesión y entrar en Vida y Ministerio o Reunión Pública. **Programas próximos** muestra los programas futuros, incluidos borradores, con **Editar**. Los visitantes no ven ese bloque. Crear/importar/reutilizar e históricos siguen disponibles como opciones secundarias.
2. Modificar temas, minutos y participantes directamente, pasando de una actividad a otra sin guardados intermedios. Predicación también permite editar varias salidas seguidas. **Guardar cambios** guarda el documento completo; no publica. **Descartar cambios** recupera lo guardado, previa confirmación cuando corresponde.
3. Pulsar **Revisar para publicar**. La revisión de Django muestra los bloqueos y una vista previa. **Corregir este pendiente** lleva al tema, selector de participante o salida correspondiente. Las duraciones pendientes se muestran como recomendaciones.
4. Solo después de revisar, pulsar **Confirmar publicación**. El servidor vuelve a validar datos, permisos y conflictos. Para publicados, se confirma la corrección; la versión anterior sigue visible hasta completar esa operación. No se guarda una segunda versión paralela en el servidor.

La revisión no sustituye la validación transaccional final: un cambio concurrente u otra condición del servidor puede impedir publicar. Retirar y cancelar siguen siendo acciones independientes y confirmadas. No hay autoguardado. La aceptación con responsables continúa pendiente; los ensayos técnicos utilizan datos ficticios.

Actualización de seguridad19/10: los campos privados de Predicación solo aparecen con el permiso privado específico; su ausencia no significa que estén vacíos. Guardar otros cambios autorizados por omisión los conserva. En Django Admin, un formulario obsoleto no guarda y mantiene lo enviado para revisión: abre la versión actual en otra pestaña antes de reintentar, sin fusionar automáticamente. Ver [Entrega P0](correcciones-p0-2026-10-19.md).

Estado: Etapa 3 en validación y estabilización local. Existe una carga pública parcial, con programas en borrador y datos por conciliar. No hay despliegue nuevo ni aprobación de uso operativo.

## Acceso y publicación

Abre http://127.0.0.1:5173/. Los programas y nombres publicados son públicos. Pulsa **Iniciar sesión** en la cabecera: al entrar vuelves a la misma sección. Si tienes permisos aparecen **Editar**, **Nuevo programa**, **Preparar semana** o **Agregar**, según la página. La edición se realiza dentro de esa sección, conservando el diseño de la cartelera. Los visitantes no ven estos controles. Los encargados disponen además de **Administración**; la configuración avanzada de cuentas y permisos sigue en Django Admin. Consulta la [guía de editores](editores-integrados.md). Se conserva la cuenta local `Administrador`; su contraseña permanece en el archivo privado local.

Los programas de salidas, reuniones, exhibidores y limpieza empiezan como **Borrador**. Solo **Publicado** y **Cancelado** aparecen en la consulta pública. En los editores integrados puedes guardar un borrador incompleto, consultar la vista previa y publicar cuando Django valide el programa. Una corrección mantiene visible el contenido publicado hasta confirmar y guardar su sustitución. Retirar y cancelar son acciones independientes; cancelar conserva el programa. Exhibidores continúa oculto de la cartelera pública.

Los cambios se guardan explícitamente. Si intentás cambiar de sección, usar Atrás o Adelante, cerrar sesión, recargar o abandonar la página con cambios pendientes, se pide confirmación. Cancelar conserva el formulario.

### Recuperar cambios después de una interrupción

En **Vida y Ministerio**, **Reunión Pública** y **Predicación**, el mensaje **Copia en este dispositivo** indica que hay una copia local cifrada. Si se interrumpe la edición, abrí la misma sección con la misma cuenta, congregación, permisos y navegador. Elegí **Recuperar cambios**, revisá el programa y guardalo cuando esté listo. La copia está disponible durante siete días. Guardar el programa completo o confirmar el descarte de los cambios retira la copia.

Cada sección muestra sus propias copias. En Reunión Pública se conserva el nombre del orador invitado. El acceso virtual, incluido Zoom, queda fuera de la copia. Al recuperar una reunión existente se mantiene el acceso guardado en el servidor. Si otra persona modificó el programa, podés consultar la copia sin reemplazar la versión actual. Si el navegador bloquea el almacenamiento, el editor te avisa.

En **Predicación** se recupera la semana completa, incluidas las salidas nuevas sin terminar y los borradores que habías marcado para quitar. Revisá las bajas antes de guardar la semana. Si elegís **Guardar salida**, la copia conserva los cambios pendientes en las demás filas. Las notas privadas, los teléfonos y el acceso virtual quedan fuera de la copia. Al recuperar se mantienen los valores guardados en el servidor. Si estabas editando desde Administración, buscá la copia en **Predicación**.

### Revisar coincidencias de horario

Cuando completás la fecha, la hora y los participantes, los editores de reuniones y Predicación avisan si una persona con ficha tiene otra reunión, una salida de predicación o un turno de Exhibidores coincidente. Incluyen las funciones de apoyo. Los avisos son orientativos y permiten seguir editando. El nombre de un invitado escrito a mano no identifica una ficha.

Si faltan duraciones se comprueba el intervalo que cubren los minutos conocidos. Si no hay minutos definidos, solo se comprueba el inicio. Una salida de predicación aporta su hora de inicio porque no tiene hora de fin.

En **Predicación**, el aviso aparece junto al conductor o auxiliar afectado. El resumen permite ir a la salida. Se comparan hasta 200 filas de la semana, incluidas las que estás preparando. Si cambiás una hora o quitás una fila, se usa lo que ves en la hoja. Dos salidas del mismo día coinciden solo si comienzan a la misma hora. Se omiten las canceladas.

En reuniones, un error de guardado o conflicto lleva el foco al aviso y conserva tus cambios. El aviso identifica actividad/campo cuando Django dispone de ese detalle. Un conflicto actualiza la lista disponible, pero no reemplaza lo que estás preparando: decide si conservarlo o descartar y reabrir la versión nueva. El mensaje de guardado correcto aparece en la barra de acciones.

En Reunión Pública, el tema y el orador se completan sobre el mismo discurso, en cualquier orden. Si un programa anterior utiliza «Conferenciante» o «Conductor del estudio», sus participantes aparecen en los campos correspondientes y pueden sustituirse conservando sus puestos y clasificaciones.

El propietario autorizó publicar Zoom de Reunión Pública: su enlace e identificación aparecen en esa tabla cuando están configurados como un acceso Zoom válido. El texto completo del campo de acceso y los accesos de entre semana siguen restringidos. Editar ese campo conserva el permiso específico; sin él puedes guardar otros cambios sin borrarlo. El apoyo pendiente muestra avisos; no se exigen automáticamente todas las funciones.

Podés guardar borradores con participantes pendientes. Al publicar, Django indica qué actividad y rol faltan cuando un puesto ya marcado como necesario está vacío. Los demás puestos pueden quedar sin asignar, incluidos los incorporados desde la Guía. Reutilizar un programa conserva los requisitos del original y limpia los participantes por defecto.

Si Django rechaza un formulario, los errores anidados indican la posición correspondiente, por ejemplo **Actividad 2 · Puesto 1 · Participante** o **Salida 3 · Territorios**. Varios problemas aparecen en líneas separadas. Corrige los campos y vuelve a guardar; las reglas de validación permanecen en el servidor.

En reuniones y predicación, la barra de acciones mantiene a mano el estado de guardado, la vista previa y los botones de guardar/publicar mientras recorres un programa largo. En ventanas de poca altura vuelve a su posición normal para dejar espacio al formulario. Los botones y confirmaciones conservan el mismo funcionamiento.

Para asignar personas en reuniones, apoyo o predicación, usa el desplegable o pulsa **Buscar por nombre** junto al puesto. La búsqueda ignora mayúsculas y tildes y solo filtra ese campo. Si no hay coincidencias se indica sin borrar lo ya asignado. **Cerrar búsqueda** restaura la lista. Una persona inactiva ya asignada permanece identificada como tal; las otras inactivas no se ofrecen para nuevas asignaciones. Buscar no guarda ni cambia participantes: elige una persona y guarda explícitamente el programa.

Usa los campos marcados **públicos** únicamente para información que puede leer cualquiera. Teléfonos, direcciones, enlaces de ubicación, restricciones y acceso virtual tienen campos privados separados. No pegues claves o direcciones en notas públicas, nombres de lugares o títulos. El nombre público de un lugar debe ser una referencia que no revele su dirección privada.

## Preparación de información

Para precargar Vida y Ministerio, abre **Nuevo programa → Precargar desde la Guía (PDF)**. Analiza el archivo, elige semana/fecha/hora y revisa el contenido antes de llevarlo al editor. No se asignan personas ni se guardan programas automáticamente. Consulta [importación de la Guía](importar-guia.md) para los pasos y limitaciones.

Dentro del editor de reuniones, **Revisión rápida** reúne las actividades con puestos sin asignar, tipo sin clasificar o duración sin definir. Pulsa una actividad para ir directamente a su tarjeta sin abandonar el formulario. Son recordatorios orientativos: no añaden obligaciones de duración o formato y se actualizan mientras editas.

En la barra del editor de reuniones, **Ir a sección** permite saltar a datos generales, a la primera actividad de cada sección del programa y al apoyo. Incluye las secciones excepcionales que añadas. Los bloques plegados se abren al elegirlos; navegar no modifica el programa ni descarta tus cambios. El selector se oculta durante la vista previa.

**Siguiente puesto pendiente** lleva el foco directamente al siguiente participante sin asignar y muestra cuántos puestos de actividades quedan vacíos. Al llegar al final vuelve al primero; al completarlos todos se desactiva. No asigna personas ni guarda automáticamente. El apoyo se prepara por separado en su bloque; el contador no establece roles obligatorios.

En Predicación, **Revisión rápida** permite encontrar salidas con fecha/hora, conductor o territorios pendientes, y lugar de encuentro sin seleccionar si son presenciales. Cada entrada lleva a su salida dentro de la misma semana. Las canceladas no generan estos recordatorios; los borradores se pueden guardar incompletos y Django comprueba la publicación.

Cada salida muestra un resumen de sus territorios elegidos. Abre **Buscar y seleccionar territorios** para buscar por código o ver solo los seleccionados. Filtrar o limpiar filtros no cambia la asignación. Puedes quitar un territorio desde el resumen; los cambios se conservan únicamente al guardar el programa. Un territorio fuera del catálogo permanece visible para revisión, sin retirarse automáticamente.

En **Ver borradores y programas**, de Vida y Ministerio o Reunión Pública, puedes buscar por título o fecha, elegir Borradores/Publicados/Cancelados y acotar desde/hasta. La búsqueda ignora tildes y mayúsculas; **Limpiar filtros** restaura la lista. Los filtros actúan sobre los 100 programas más recientes cargados por el editor; para el histórico completo utiliza Administración. Las opciones Editar y Usar como base conservan su funcionamiento.

En Predicación existen dos modalidades: **Presencial** y **Telefónica**. Los términos anteriores «virtual» y «telefónica» describen la misma modalidad y se unificaron como Telefónica. Esto no cambia los permisos de números ni publica los borradores importados.

Utiliza las acciones de cada sección para el trabajo habitual. Administración y Django Admin quedan disponibles para los encargados según sus permisos; algunas configuraciones avanzadas solo se realizan allí.

1. **Personas:** registra nombres, conserva homónimos como personas distintas y desactiva a quienes ya no están vigentes. Teléfono y correo son privados. No crees cuentas automáticamente para cada persona.
2. **Grupos:** elige superintendente y auxiliar; añade integrantes. Desactiva una pertenencia anterior en vez de borrarla. Esta lista representa composición actual y pertenencias anteriores conocidas; no inventa fechas de cambios.
3. **Lugares y territorios.** Elegí el uso de cada lugar al crearlo. El nombre y la dirección son públicos y el enlace es privado. Los códigos de territorio son texto, incluido «Aislado». Cada manzana se identifica por territorio y etiqueta.
4. **Salidas y conductores:** completa fecha con año, hora, modalidad, lugar si es presencial, conductor, auxiliar opcional y territorios. Los teléfonos de una salida pueden conservar valores de esa asignación sin sobrescribir la ficha personal. Los editores pueden consultar borradores en la sección de conductores.
5. **Exhibidores:** crea un turno de un solo día con inicio anterior al fin, lugar y participantes. Publica cuando esté listo.
6. **Reuniones:** desde Vida y Ministerio o Reunión pública abre **Nuevo programa** o **Editar**. Prepara fecha, hora, partes, duraciones, puestos, participantes y apoyo en una sola pantalla. Los puestos sin persona se conservan en borrador. Usa la vista previa antes de publicar. Puedes comenzar vacío, desde una plantilla flexible o desde otro programa, sin modificar el original.
7. **Limpieza:** registra grupo y periodo de semana. La consulta incluye semanas que se solapan con las fechas elegidas.
8. **Precursores y responsabilidades:** registra la información vigente y la fecha de referencia de la lista de precursores. Desactiva registros anteriores sin inventar periodos que no se conocen.
9. **Trabajo territorial y No llegar:** registra fecha conocida, estado y manzanas del mismo territorio. Las notas, restricciones y enlaces documentales se consultan solo con permiso privado.

Las relaciones con personas, lugares y territorios usados están protegidas frente a borrados. Los grupos de editores creados por el proyecto no reciben permisos de eliminación. El superusuario puede realizar operaciones adicionales; úsalo para administrar cuentas y permisos, no como cuenta habitual de todos los editores.

### Lugares de Predicación y de Exhibidores

En **Administración → Predicación y mapa**, abrí **Lugares de Predicación** o **Lugares de Exhibidores**. Solo aparecen las listas que podés consultar. Cuando tenés permiso para crear en una sola actividad, el formulario la selecciona automáticamente. Si podés crear en las dos y el mismo punto sirve para ambas, elegí **Ambas actividades** y guardalo una sola vez. Los lugares que crees al preparar un turno quedan asignados a Exhibidores.

Los puntos **Compartidos** se pueden elegir desde cualquiera de las dos actividades. Si tenés acceso a ambas listas, también podés revisar **Todos** y **Por clasificar**. Este último filtro reúne los puntos anteriores sin referencias a salidas ni turnos. Para habilitarlos, editá cada uno, elegí su **Uso** y guardá.

Para cambiar el uso, clasificar un punto pendiente o editar un lugar compartido necesitás **Editar** en ambas actividades. Cambiar el uso o desactivar un lugar conserva su vínculo con los programas anteriores. Las nuevas salidas y turnos solo ofrecen los lugares activos de esa actividad y los compartidos.

## Pendientes en Administración

Al entrar en **Administración**, elegí un contador o **Ver todos** y filtrá por área. El resumen incluye hoy y los próximos días hasta completar el período elegido de 7, 30 o 90 días. Se abre con 30 días. Las semanas de limpieza y los anuncios que empezaron antes y siguen vigentes también aparecen.

- **Necesitan reemplazo** cuenta las tareas del período elegido para las que alguien indicó que no puede participar. Abrí **Ver respuestas** para identificar la persona y la tarea. Si tenés permiso para editar el programa publicado, **Gestionar reemplazo** te lleva al editor. Elegí el reemplazo y guardá el cambio.
- **Por confirmar** cuenta las tareas sin respuesta de personas con cuenta activa vinculada cuando faltan 48 horas o menos para que empiece la actividad. Este plazo se mantiene aunque elijas 30 o 90 días.
- **Borradores** cuenta cada programa, salida, turno o anuncio que podés editar. **Abrir borrador** te lleva al registro correspondiente.
- **Puestos sin cubrir** incluye puestos de reunión necesarios o por definir, salidas sin conductor y lugares libres según el cupo de cada turno de Exhibidores. Se tienen en cuenta las sustituciones. No se exigen los puestos opcionales, los apoyos sin definir ni un auxiliar para cada salida.
- **Avisos pendientes** cuenta un mensaje por persona y programa. Agrupa las partes y apoyos de una misma reunión. Incluye cambios, bajas y retiros pendientes. En Exhibidores se cuentan por separado los recordatorios y los avisos de lluvia.
- **Contactos por revisar** identifica casos de reuniones y salidas sin ficha, sin un contacto válido o sin autorización. Coordiná estos casos por separado.

Los dos primeros contadores corresponden a reuniones y sus apoyos, salidas de Predicación y turnos de Exhibidores publicados que todavía no empezaron. Si una persona tiene dos tareas, cada una cuenta por separado. Los casos **Sin cuenta** se coordinan directamente desde **Ver respuestas** del programa.

Cada programa ocupa una sola fila en **Ver todos**, aunque tenga varios tipos de pendientes. Al volver del editor o cerrar los avisos o las respuestas se actualizan los datos. Usá **Actualizar pendientes** para consultar cambios recientes. Solo aparecen las tareas que permiten tus permisos. Consultar el resumen no publica programas ni envía mensajes.

## Avisos de asignaciones

En Vida y Ministerio, Reunión Pública y reuniones especiales, cada persona recibe un mensaje con todas sus partes y apoyos. En Predicación, el conductor y el auxiliar tienen un mensaje individual por salida, con su función, horario, modalidad, punto de encuentro presencial y territorios publicados. Se usa exclusivamente el contacto autorizado en **Personas**. No se incluyen teléfonos de la salida, documentos privados, notas ni accesos virtuales.

El envío se hace desde WhatsApp o desde tu aplicación de correo. No hay envíos automáticos. La persona asignada puede recibir el mensaje aunque no tenga cuenta en Cartelera.

1. En **Administración → Personas → Editar → Información privada**, comprobá el teléfono o el correo. En **Avisos de asignaciones**, elegí el canal que la persona autorizó. La opción inicial es **Sin avisos**. Para retirar la autorización, volvé a elegir esa opción. Si cambia el destino, guardá la ficha y elegí nuevamente el canal una vez confirmado con la persona.
2. Publicá el programa y elegí **Revisar avisos**. En reuniones, buscá el botón en el programa guardado, en la lista de próximos programas o en **Audio · Video · Acomodadores**. En **Salidas de predicación** aparece junto a cada salida y en el editor semanal. Al importar o guardar un borrador nuevo no se generan avisos. Si estás editando una corrección, confirmá la publicación antes de avisar.
3. Elegí a la persona, leé el texto y pulsá **Preparar aviso**. Verificá el destinatario y pulsá **Abrir WhatsApp** o **Abrir correo**. Al abrir se vuelven a comprobar los permisos, la asignación y el contacto autorizado. Si la persona retiró la autorización, el aviso se detiene. Confirmá el envío en la aplicación elegida. Si cambiás de pestaña o pasa un minuto, prepará el aviso otra vez para volver a ver el contacto.
4. Después del envío, marcá **Ya avisé**. Podés usar **Deshacer marca** si te equivocaste. La marca permite coordinarse con otros responsables. No confirma recepción, lectura ni asistencia.

**Por revisar** incluye casos sin contacto válido, autorización o ficha. Coordiná por separado con los oradores invitados escritos a mano. Las vacantes quedan fuera. Los avisos de Exhibidores y su opción de avisar a través de otra persona mantienen su propio funcionamiento.

Al cambiar la hora o las tareas, revisá los nuevos avisos para las personas afectadas. Si alguien ya avisado deja de tener asignaciones, aparece una baja. La cancelación o el retiro del programa permite avisar a quienes tenían una marca vigente. Un programa retirado se puede volver a abrir desde **Ver borradores**. La fecha del aviso de retiro es la que se había comunicado, aunque el borrador haya cambiado.

En Predicación, si cambiás el punto de encuentro, la modalidad o los territorios, revisá el aviso de cambio. Si reemplazás al auxiliar, la marca del conductor se mantiene. Para informar el retiro de una salida, buscala en **Borrador para conductores** o en el editor semanal. Si hay avisos de retiro pendientes con canal autorizado, resolvelos antes de quitar esa salida.

Para delegar los avisos, en **Administración → Roles y permisos → Permisos especiales** elegí el permiso del área que corresponda. Los dos requieren **Ver** en Personas y son independientes de la edición y publicación.

- **Puede avisar asignaciones de reuniones y consultar el contacto autorizado** requiere además **Ver** en Reuniones, Partes del programa, Personas asignadas a partes y Audio, video y acomodadores.
- **Puede avisar asignaciones de predicación y consultar el contacto autorizado** requiere además **Ver** en Salidas y borradores para conductores.

## Historial de cambios

En **Administración → Congregación → Historial de cambios**, los superusuarios con acceso administrativo pueden consultar quién guardó, publicó o modificó un registro. La lista empieza por los cambios más recientes y muestra la hora local de la congregación.

1. En **Usuario o registro**, escribí el usuario que hizo el cambio, el nombre actual de la cuenta o del rol afectado o un identificador como `#123`. Para encontrar también las partes, asignaciones y apoyos que registraron el número de reunión, elegí **Reuniones** en **Área**.
2. Combiná **Acción** (alta, modificación o eliminación) con **Desde** y **Hasta**. Las fechas incluyen ambos días y corresponden al momento del cambio. Pulsá **Buscar**.
3. Abrí **Ver detalles** para consultar los campos afectados, los permisos concedidos o quitados y los cambios de rol, cuando estén disponibles. **Limpiar filtros** vuelve al historial completo.

La vista incluye reuniones, predicación, exhibidores, tareas de organización, usuarios y roles. Cada semana importada desde la Guía se muestra una sola vez. Los registros anteriores y los de configuración avanzada pueden tener menos información. Los nombres de cuentas y roles son los actuales. Si el registro se eliminó, queda su número. El historial es de consulta y omite las contraseñas, las notas, los enlaces de acceso y los nombres de los participantes.

## Usuarios, roles y permisos

Con una cuenta de superusuario activa y con acceso administrativo, abrí **Administración → Congregación**. También podés buscar «usuarios» o «roles» en el buscador de tareas.

Para saber quién puede publicar reuniones, abrí **Usuarios** y elegí **Reuniones** y **Puede publicar**. Podés combinar esos filtros con el nombre de la cuenta, la persona o el rol. Los filtros por programa o acción solo incluyen cuentas activas que cumplen los requisitos del editor.

Con **Permisos** junto al usuario podés ver qué puede hacer en Reuniones, Predicación, Exhibidores, Limpieza, Agasajo y Anuncios. El resumen distingue la publicación de programas nuevos de la publicación de programas existentes. Desplegá **Faltan permisos** para revisar una configuración incompleta o **Permisos asignados y su origen** para identificar qué aporta cada rol y qué se otorgó individualmente. Al editar la cuenta, el resumen refleja tu selección antes de guardar.

En **Editar rol**, consultá **Usuarios con este rol**. Podés buscar una tarea o mostrar solo las filas con permisos marcados. Filtrar conserva la selección. Antes de guardar, abrí **Revisar permisos** para ver las casillas que cambiaron y qué usuarios ganarían o perderían acciones en los editores de programas. Si otro rol o un permiso individual conserva la acción, no se indica como perdida.

- En **Usuarios**, creá una cuenta o elegí **Editar**. Podés buscar por usuario, nombre de persona o rol. Elegí la ficha por su nombre y número, asigná uno o varios roles y guardá. Una cuenta sin ficha también puede iniciar sesión. Al editar, dejá las dos contraseñas vacías para conservar la actual.
- En **Personas → Cuenta**, abrí el usuario vinculado. Si todavía no hay vínculo, podés seleccionar una cuenta existente sin ficha o crear una para esa persona. Las fichas externas, trasladadas u ocupadas no están disponibles para vínculos nuevos. Una ficha inactiva conserva su vínculo previo y no se puede elegir para uno nuevo.
- En **Roles y permisos**, elegí **Crear rol** o **Editar**. La matriz corresponde a los grupos de permisos de Django. Los grupos de predicación, los nombramientos y las listas de habilitados se mantienen por separado. Las casillas suman permisos entre todos los roles y los permisos individuales de la cuenta. Al guardar un rol, el cambio afecta a todos sus usuarios.
- Para usar un rol como punto de partida, pulsá **Duplicar** junto a su nombre. Revisá el nombre sugerido, ajustá las casillas y pulsá **Crear copia**. El nuevo rol queda sin usuarios. Se copian los permisos de la matriz y los especiales que dejes marcados. Los permisos de configuración avanzada quedan fuera de la copia. El original y sus usuarios conservan sus permisos.
- **Cuenta activa** controla el ingreso, sin borrar el historial ni la ficha. **Acceso a Administración** habilita el panel según los permisos asignados. La gestión de superusuarios, permisos individuales y permisos fuera de la matriz sigue en **Configuración avanzada**. El editor integrado conserva esos permisos.

En **Roles y permisos → Territorios y lugares**, configurá por separado **Lugares de Predicación** y **Lugares de Exhibidores**. Para elegir un punto al preparar una salida o turno alcanza con **Ver** en la fila correspondiente, además de los permisos del programa. Para agregar puntos nuevos, marcá **Crear**. Para modificar los existentes, marcá **Editar**. En estas filas, quitar **Ver** desmarca las demás acciones. Los permisos generales anteriores aparecen marcados en ambas filas. Si restringís una actividad, revisá también los demás roles y permisos individuales de la cuenta.

**Publicar** permite publicar y modificar lo ya publicado en reuniones, salidas, turnos de exhibidores, limpieza, agasajo y anuncios. Para preparar reuniones sin publicarlas, otorgá **Ver** en Personas y **Ver**, **Crear** y **Editar** en Reuniones, Partes del programa, Personas asignadas a partes y Audio, video y acomodadores. Revisá que ningún otro rol ni permiso individual conceda la publicación. Retirar programas, quitar componentes de borradores y consultar información privada tienen permisos específicos. **Eliminar** concede el permiso de eliminación de Django, sujeto a las restricciones de cada registro.

Si dos responsables cambian los mismos datos, actualizá la lista y revisá la versión vigente antes de volver a guardar. Las cuentas, los vínculos y los roles pertenecen a la congregación activa.

### Roles iniciales

Desde `backend`, ejecutar después de las migraciones:

```powershell
.\.venv\Scripts\python.exe manage.py configurar_permisos
```

El comando crea los roles que faltan y conserva la configuración de los existentes. La opción `--restablecer` reemplaza los permisos personalizados de los cinco grupos base por los predeterminados. El comando no asigna usuarios ni concede superusuario. Al actualizar una instalación, la migración de publicación conserva el acceso previo de quienes ya podían crear o cambiar cada tipo de programa, tanto por rol como por permiso individual.

| Grupo de permisos | Acceso |
|---|---|
| Catálogos | Ver, crear y editar personas, grupos, pertenencias, lugares, territorios y puntos de manzana. |
| Predicación | Ver, crear y editar salidas, exhibidores, trabajo territorial y restricciones. Publicar salidas y turnos de exhibidores. Retirar salidas y quitarlas de borradores. |
| Reuniones | Ver, crear y editar reuniones, partes, asignaciones y apoyo. Publicar y retirar programas y quitar componentes de borradores. |
| Organización | Ver, crear y editar limpieza, responsabilidades y precursores. Publicar limpieza. |
| Consulta privada | Consultar direcciones/documentación privada de predicación y acceso virtual de reuniones en React. No habilita edición ni acceso a borradores. |

Los editores trabajan con una cuenta activa y permisos funcionales; no necesitan **Es personal**. La lectura de nombres para seleccionar participantes no concede por sí sola acceso al catálogo completo de contactos. Reserva **Es personal** para encargados con acceso a Administración y Django Admin; ese atributo no concede por sí solo permisos funcionales. Los permisos privados se conceden por separado. Las listas de teléfonos por manzana tienen una regla más estricta: solo el conductor asignado a una salida telefónica publicada puede consultarlas el día de esa salida, según Montevideo, sin excepción por ser administrador.

## Contraseña y recuperación del acceso

Solo el administrador da de alta las cuentas, las vincula con Personas y asigna los roles. No hay registro público. Si ya tenés una cuenta activa, podés usar estas opciones aunque todavía no tengas una ficha vinculada.

- En **Mi ficha → Cambiar contraseña**, escribí tu contraseña actual y repetí la nueva en los dos campos. La sesión sigue abierta en este dispositivo. En los demás tendrás que volver a ingresar.
- Antes de olvidar la contraseña, entrá en **Mi ficha → Código de recuperación** y confirmá tu contraseña actual. Guardá el código en un lugar seguro. Se muestra una sola vez y no debés compartirlo. Generar otro código o cambiar la contraseña invalida el anterior.
- Si olvidás la contraseña, elegí **Iniciar sesión → Olvidé mi contraseña**. Ingresá tu usuario, el código y una contraseña nueva. Volvé a iniciar sesión y generá otro código para la próxima vez.

Si se desactiva tu cuenta o cambia su vínculo con Personas, el código queda anulado. Generá otro cuando vuelvas a ingresar.

Si no guardaste el código o lo perdiste, pedile ayuda al administrador. Una vez confirmada tu identidad, puede restablecer la contraseña de tu cuenta en **Administración → Congregación → Usuarios → Editar**. Las cuentas de superusuario se gestionan desde **Configuración avanzada**. No hace falta crear otra cuenta. La recuperación no envía mensajes al teléfono ni al correo de la ficha.

## Ficha individual

Cada cuenta se vincula con una sola persona y cada ficha admite una sola cuenta. El vínculo también se puede editar en **Configuración avanzada → Personas → Cuenta para su ficha** con los permisos para cambiar personas y usuarios de Django. La persona que consulta su propia ficha puede hacerlo sin acceso administrativo.

En **Mi ficha**, la persona ve su nombre, teléfono, correo, grupos activos y asignaciones publicadas del periodo, además de responsabilidades vigentes. El servidor obtiene la identidad desde la sesión. Cambiar un nombre o ID en la URL no permite leer la ficha de otra persona. Si no hay vínculo o la persona está inactiva, se muestra que la ficha no está disponible.

En **Mi ficha → Avisos de asignaciones**, elegí WhatsApp o correo electrónico, revisá el destino y pulsá **Autorizar avisos**. Solo aparecen los medios válidos de tu ficha. Para retirar la autorización, elegí **Sin avisos** y pulsá **Dejar de recibir avisos**. Los responsables de reuniones y Predicación preparan los avisos manualmente. Guardar tu preferencia no envía mensajes ni cambia tus datos de contacto. Si necesitás corregirlos, pedíselo al administrador.

Las asignaciones de partes y apoyo aparecen juntas por fecha y hora. Si la reunión está cancelada, se conserva la asignación con el aviso **Reunión cancelada**; los borradores permanecen ocultos.

### Confirmar una asignación

Si tenés tareas por responder en el período elegido, **Mi ficha** muestra cuántas son y cuándo empieza la próxima. Elegí **Ver pendientes** para reunir las partes de reuniones, apoyos, salidas y turnos de Exhibidores por fecha y hora. La lista incluye todo el período que estás consultando, incluso si faltan más de 48 horas para una actividad.

Cuando se guarda tu respuesta, la tarea sale de la lista. Elegí **Ver ficha completa** para revisar o cambiar lo que respondiste. Si falla la conexión, usá **Actualizar ficha** para comprobar qué se guardó. Esta vista es personal y no aparece al consultar fichas desde Grupos.

En **Mi ficha**, buscá la tarea publicada y elegí **Confirmar participación** o **No puedo participar**. Si no podés participar, la aplicación te pide confirmar la decisión. Podés usar **Cambiar respuesta** hasta que empiece la reunión, la salida o el turno, según la hora de la sede.

Respondé por cada tarea por separado. Por ejemplo, podés confirmar una lectura y pedir un reemplazo para Audio en la misma reunión. También podés responder por tus asignaciones de Predicación y Exhibidores. Solo la persona con la cuenta vinculada puede responder desde su propia ficha.

### Consultar las respuestas de un programa

Si tenés permiso para hacer el seguimiento, abrí el programa publicado y elegí **Ver respuestas**. El resumen cuenta tareas y muestra primero las que **Necesitan reemplazo**. También distingue las **Pendientes**, las **Confirmadas** y las personas **Sin cuenta** activa vinculada, con quienes conviene coordinar directamente. Usá **Actualizar** para ver las últimas respuestas.

Si cambia el horario o se reasigna una tarea, la persona asignada deberá responder de nuevo. Indicar que no podés participar deja la tarea visible para que el responsable gestione el reemplazo. Responder no modifica el programa, no envía mensajes ni registra asistencia.

## Consulta y accesibilidad

- La portada pública contiene nueve consultas agrupadas; Exhibidores queda oculto temporalmente por decisión del usuario. Ficha personal aparece después de entrar; borradores solo con su permiso. Panel y estado técnico se muestran a personal autenticado, sin accesos visibles para visitantes.
- Filtra por fechas, hoy, próximos siete días o mes. Las consultas permiten hasta 366 días; para recorrer más historia, consulta periodos sucesivos. Las listas tienen páginas de 50 registros, sin eliminar los anteriores.
- Las reuniones ofrecen **Siguiente reunión**, omitiendo borradores y canceladas. La hora local de negocio es America/Montevideo.
- **Hoy**, el periodo inicial y los cambios de mes usan el calendario de Montevideo, incluso si el dispositivo está en otra zona horaria. Las fechas del programa no cambian por viajar o cambiar la configuración del equipo.
- **Letra grande** y **Alto contraste** guardan solo preferencias visuales en el navegador.
- Predicación tiene **Descargar PDF** con todo el periodo filtrado, no solo la página visible. El PDF es público y excluye los campos privados. Otras secciones pueden imprimirse desde el navegador; los paneles privados se excluyen de esa impresión.
- El mapa utiliza Leaflet y OpenStreetMap, con límites y puntos de territorios. Los responsables autorizados disponen de vistas por asignaciones, último trabajo registrado y campañas. Planificar una salida no demuestra que se haya trabajado el territorio; el historial se registra por separado. Consulta [mapa y límites](mapa-territorios.md).
- Las rutas locales antiguas principales se conservan como entradas a las secciones correspondientes. `datos-publicadores.html?nombre=...` requiere ahora una sesión y siempre muestra la ficha propia.

## Geometrías

En Admin puede introducirse la geometría GeoJSON de cada territorio. Para una colección, existe un comando específico con comprobación sin escritura por defecto:

```powershell
.\.venv\Scripts\python.exe manage.py importar_territorios ..\datos-locales\territorios.json
```

Acepta `FeatureCollection` con códigos de texto en `properties.codigo` o `properties.name`, y geometrías `Polygon` o `MultiPolygon` de coordenadas longitud/latitud. Color opcional en `color` o `fill`, como `#163f5c`. Rechaza códigos repetidos y geometrías inválidas. Informa cantidades y SHA-256 del archivo.

Después de revisar el archivo completo, comprobar copia/restauración y contar con autorización de importación real:

```powershell
.\.venv\Scripts\python.exe manage.py importar_territorios ..\datos-locales\territorios.json --aplicar
```

Aplica en una transacción, actualiza por código y conserva enlaces privados y estado activo existentes. Repetir el mismo archivo no duplica territorios. No importa hogares, lugares, manzanas, programas ni restricciones. Conserva el original fuera de Git y el informe de la ejecución. **No se ejecutó sobre fuentes reales en esta entrega.**

## Mantenimiento y límites

Para verificar la protección de edición con datos ficticios: abre un programa, modifica un campo y prueba volver a la portada, Atrás y Cerrar sesión. Cancela cada aviso y comprueba que el campo conserva su valor y la sesión permanece abierta. Después confirma salir y verifica que vuelves a consulta. Repite en Predicación y en un formulario de otra sección; comprueba también el aviso al recargar. Los navegadores pueden limitar los avisos nativos, especialmente si se cierra una aplicación móvil de forma forzada: guarda explícitamente antes de salir.

Sigue [instalación](instalacion.md), [mantenimiento](mantenimiento.md) y [despliegue](despliegue.md). La comprobación técnica está en el enlace **Estado del sistema** del pie de página.

Las fuentes históricas todavía necesitan exportaciones completas y conciliación antes de importar. Conductores, exhibidores y ficha personal se diseñaron desde cero con autorización del usuario; no se afirma equivalencia de datos con sus fuentes antiguas. No hay sincronización automática con Sheets, inventario de campañas supuesto, edición GIS avanzada ni estadísticas de actividad personal.

Antes de publicar falta elegir alojamiento/dominio y verificar HTTPS, WSGI, archivos estáticos y permisos en ese entorno. El sitio actual no se ha modificado.

## Subpáginas: primera adaptación visual
Cabeceras y colores por sección, tarjetas de programas y asignaciones más legibles. Vida y Ministerio presenta las asignaciones en una columna lateral en escritorio y apiladas en móvil. Los grupos distribuyen integrantes en dos columnas en escritorio y una en móvil.

En consultas con fechas, Mes / año permite elegir un mes completo. Hoy, próximos siete días y navegación mensual siguen disponibles; las fechas exactas y el historial están bajo Elegir fechas o consultar el historial. Se mantienen impresión, PDF de predicación y permisos privados. Exhibidores no aparece en portada ni abre su consulta pública; su configuración y datos se conservan para reactivarlo.

## Consultar asignaciones antes de elegir una persona

Junto a cada selector de participantes, apoyo, conductor o auxiliar aparece **Historial de asignaciones**. Abre la ventana, elige una persona y consulta fechas, actividad, función y estado del programa. Puedes cambiar el periodo (máximo 366 días) y recorrer sus páginas. La consulta inicial abarca los 180 días anteriores a la fecha del programa.

**Asignar esta persona** completa el puesto; después debes guardar el programa. **Cerrar** o Escape no cambia la asignación. Solo se muestran áreas autorizadas por tus permisos, sin contactos ni información privada. Incluye borradores y canceladas identificadas; no certifica que la actividad se haya realizado. Los cambios sin guardar y los puestos todavía sin persona no aparecen. Tampoco reconstruye asignaciones anteriores reemplazadas ni nombres históricos pendientes de conciliar.
