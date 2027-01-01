# Cartelera Digital · Auditoría funcional

**31 de diciembre de 2026** · [Versión f5e8a31](https://github.com/cartelerajw/Cartelera/commit/f5e8a316593a10bc20dfdb4cf148fec15cac4d50) · [Pruebas y publicación](https://github.com/cartelerajw/Cartelera/actions/runs/53038995511)

## Conclusión

Cartelera ya permite preparar, revisar y publicar programas, consultar asignaciones y coordinar avisos de Exhibidores. **La mejora con más utilidad inmediata sería preparar avisos individuales desde cada programa publicado**, empezando por las reuniones. El responsable podría revisar un solo mensaje por persona y distinguir a quién le falta avisar. Una persona puede tener teléfono o correo en su ficha aunque no tenga cuenta.

Antes conviene corregir dos problemas que reprodujimos con datos ficticios. El editor abierto desde Apoyo puede pedir el catálogo de otra clase de reunión. Además, una ficha inactiva puede seguir apareciendo en la lista pública de un grupo. Ambos casos se detallan abajo.

[Abrir el ejemplo de avisos](ejemplo-avisos.html) · Abrí el archivo HTML en el navegador. Probá la publicación, el cambio de horario, la cancelación y el borrador. Funciona sin conexión, con nombres ficticios. No envía mensajes ni guarda datos.

## Dos problemas confirmados

### 1. Apoyo abre algunos borradores con el catálogo equivocado

**Cómo se reproduce.** Crear un borrador de cada tipo. Entrar en **Audio · Video · Acomodadores → Ver borradores** y editar cada fila. Comparar el tipo de la reunión que responde el servidor con el tipo de catálogo que solicita el editor.

| Acceso | Borrador elegido | Catálogo solicitado | Resultado |
| --- | --- | --- | --- |
| Apoyo | Pública | Vida y Ministerio | Incorrecto |
| Apoyo | Especial | Vida y Ministerio | Incorrecto |
| Apoyo | Vida y Ministerio | Vida y Ministerio | Correcto |
| Reunión Pública | Pública | Pública | Correcto |
| Vida y Ministerio | Vida y Ministerio | Vida y Ministerio | Correcto |

El documento conserva su tipo original. La discrepancia afecta al catálogo y a las funciones que se activan según el tipo, como los avisos de horario y la copia de recuperación. La prueba se detuvo antes de guardar. No se observó una conversión de los datos.

**Corrección propuesta.** Al abrir un registro existente, tomar el tipo de la fila y verificarlo contra el documento. Usar el tipo de la sección para un alta nueva. Probar también el regreso al listado y que una Pública o Especial nunca intente crear una copia de Vida y Ministerio.

Evidencia en [Consulta, apertura de borradores](../../frontend/src/components/Consulta.tsx#L487), [Editor de reuniones, catálogo](../../frontend/src/components/EditorReunion.tsx#L196) y [validación de copias](../../frontend/src/lib/copiasReunion.ts#L16).

### 2. Un integrante inactivo puede seguir apareciendo en Grupos

**Cómo se reproduce.** En una base descartable se preparó un grupo activo con dos pertenencias activas, una vinculada a una persona activa y otra a una inactiva. La consulta sin sesión a `/api/grupos/` devolvió ambos nombres. El teléfono y el correo de prueba quedaron excluidos. Esto acredita un caso posible en el código. No se examinó si hay casos así en datos reales.

**Corrección propuesta.** Para presentar los integrantes actuales, validar que tanto la pertenencia como la ficha estén activas. Conservar el vínculo histórico. Revisar por separado los nombres de encargados, precursores y responsables antes de aplicarles la misma regla. Para avisos, resolver siempre la ficha por identificador en la congregación actual.

Evidencia en [serialización del grupo](../../backend/config/serializers.py#L190), [consulta de grupos](../../backend/config/cartelera.py#L228) y [prueba sobre pertenencias conservadas](../../backend/config/test_panel.py#L709).

## Qué ofrece cada área y hasta dónde llega

La columna central describe el código vigente. La última columna distingue límites y ampliaciones posibles. Una ampliación es una propuesta, no una falla detectada.

### Reuniones e importación

| Área | Disponible | Límite o mejora |
| --- | --- | --- |
| Vida y Ministerio | Hoja de preparación, revisión, vista previa, publicación y corrección. Avance por puestos, siguiente pendiente, siguiente borrador, copia local cifrada y avisos de horarios. | El avance se refiere a las partes y excluye los apoyos. Los avisos son orientativos. La copia local excluye el acceso virtual. |
| Reunión Pública | Discurso, orador local o invitado, estudio, apoyo, imágenes y acceso Zoom según el formato permitido. | Falta extender la recuperación y los avisos al editor de Pública. El nombre de un orador externo escrito a mano carece de identificador de contacto. |
| Reunión especial | El servidor reconoce el tipo y el listado mixto de Apoyo permite acceder a sus borradores. | Falta una entrada propia de preparación equivalente a las otras dos reuniones. Corregir primero la apertura desde Apoyo. |
| Audio, video y acomodadores | Asignación por función, lectura del programa, puestos de apoyo en Mi ficha. | Incluir los apoyos al preparar el aviso individual y evitar duplicados si una persona tiene también una parte. |
| Selección de participantes | Búsqueda, requisitos por puesto, historial de reuniones, apoyo y salidas según permisos. Puestos necesarios, opcionales o por definir. | Una vacante impide publicar por ese motivo solo cuando está marcada como necesaria. El historial del selector no incluye turnos de Exhibidores. No hay agenda personal de ausencias entre áreas. |
| Guía de actividades | PDF en español con texto extraíble, revisión por semana, carga individual o en lote, aviso de semanas sin programa, prevención de duplicados semanales y recuperación de la respuesta del lote. | Hasta 10 MB y 32 páginas. Sin lectura de escaneos por OCR. Genera borradores sin responsables, sin inferir la obligatoriedad de cada puesto. |
| Excel y CSV | Plantillas, revisión de filas y creación de borradores para Vida y Ministerio, Pública, Predicación y Exhibidores. | Hasta 200 filas y 512 KB. La revisión vence a los 30 minutos. En reuniones, el control de la planilla usa fecha y hora, mientras que la Guía compara la semana. |
| Publicación | Revisión individual, correcciones, retiro y cancelación según el módulo. Selección de hasta 50 borradores en las seis áreas publicables. | El aviso debería tomar el resultado publicado por cualquiera de las vías, incluidas la publicación por lote y la administración avanzada. |

Referencias en [editor de reuniones](../../backend/config/editor_reuniones.py), [cruces de horarios](../../backend/config/coincidencias.py), [avance](../../backend/config/test_avance_reuniones.py), [selector e historial](../../backend/config/historial_asignaciones.py), [Guía](../importar-guia.md), [planillas](../planillas.md) y [publicación por lote](../../backend/config/panel.py#L1039).

### Predicación, Exhibidores y territorios

| Área | Disponible | Límite o mejora |
| --- | --- | --- |
| Predicación | Edición semanal o de un borrador individual, revisión rápida, horarios, conductor, auxiliar, territorios, lugar, publicación y PDF. Control de versión al guardar. | Una salida tiene hora de inicio sin duración. Se puede advertir una coincidencia conocida, pero para calcular todo el intervalo hace falta definir cuándo termina. Falta recuperación local tras un cierre imprevisto. |
| Borrador para conductores | Consulta separada con permiso de lectura de salidas. | Es material en preparación. No debe generar un aviso de asignación confirmada. |
| Lugares de encuentro | Entradas y permisos separados para Predicación y Exhibidores. Se conservan los lugares compartidos y los pendientes de clasificación. | Cambiar de uso o editar un lugar compartido requiere permisos de ambas actividades. Evitar crear otra agenda duplicada de lugares. |
| Exhibidores | Series, edición en lote, vacantes, sustituciones, seguimiento de asistencia, avisos de lluvia y recordatorios por WhatsApp. Admite un intermediario de contacto. | El responsable revisa, envía y marca «Ya avisé». La marca es manual. La opción «Avisar a través de» pertenece a Exhibidores. No extenderla a otras actividades sin autorización. |
| Mapa y campañas | Consulta, planificación, actividad e historial según permisos. Edición de límites, división, fusión, traslado de manzanas, revisión de solapes y deshacer. | La comprobación de apertura aisló las conexiones externas. No se evaluaron la cartografía real ni la calidad visual de calles o colores. |
| Trabajo territorial | Conductor y auxiliar autorizados pueden registrar trabajo desde una salida publicada iniciada. Hay exportación y consulta protegida de notas. | El trabajo realizado y las restricciones de visita pertenecen a otro circuito. Excluirlos de los avisos. |
| Predicación telefónica | Consulta restringida de teléfonos de manzanas para el conductor y el día de la salida telefónica publicada. | Esos números y los teléfonos privados de una salida no son la agenda de participantes. Nunca utilizarlos para notificaciones de asignaciones. |

Referencias en [Predicación](../../backend/config/editor_predicacion.py), [permisos de lugares](../../backend/predicacion/permisos_lugares.py), [coordinación de turnos](../../frontend/src/components/CoordinacionExhibidores.tsx#L95), [contactos](../../backend/config/editor_exhibidores.py#L245), [límites](../../backend/config/editor_limites.py), [trabajo](../../backend/predicacion/trabajo.py) y [teléfonos](../../backend/predicacion/telefonos.py).

### Congregación y organización

| Área | Disponible | Límite o mejora |
| --- | --- | --- |
| Personas y otras congregaciones | Ficha con identidad propia, procedencia, teléfono privado, correo privado y vínculo opcional a una cuenta. | El teléfono es texto libre. Falta registrar medio preferido y autorización para avisos. No se sabe solo por el número si usa WhatsApp. |
| Nombramientos, habilitados y requisitos | Catálogos, asignación de nombramiento en lote, listas de personas habilitadas y requisitos por puesto. | Estar habilitado para una tarea no dice si la persona está disponible ese día. |
| Grupos e integrantes | Encargados, integrantes, edición del conjunto y acceso protegido a las fichas individuales. | Ver hallazgo 2. Una pertenencia activa y una ficha activa son condiciones distintas. |
| Precursores y responsabilidades | Listas activas, tipo y referencia de precursores, tareas y responsables con notas. | Una responsabilidad permanente carece de una fecha de ejecución que permita programar un recordatorio. |
| Limpieza y agasajo | Rotación por grupo, calendario, excepciones, borradores y publicación. | Hay filas calculadas en memoria. No equivalen a una publicación explícita. Definir primero si se avisa al encargado o a los integrantes. |
| Anuncios | Publicación con vigencia, texto y documento, vista de bajas y publicación por lote. | La publicación de un anuncio y la comunicación de una asignación individual requieren destinatarios y permisos distintos. |
| Mi ficha | Grupos, salidas, Exhibidores con sustituciones, partes, apoyos y responsabilidades. Se excluyen borradores. Se conservan reuniones canceladas con su estado. | Falta confirmar o declinar una asignación, configurar avisos y exportar al calendario. Las rotaciones de grupo no figuran como tareas personales. |
| Traslados entre congregaciones | Solicitud, aceptación, rechazo y cancelación. Se desactiva el origen al concretar el traslado. | Al crear una ficha de destino no se copian los contactos. Invalidar avisos pendientes de la sede anterior. |

Referencias en [Persona](../../backend/congregacion/models.py#L71), [traslados](../../backend/congregacion/traslados.py), [Mi ficha](../../backend/config/cartelera.py#L337), [rotaciones calculadas](../../backend/organizacion/rotacion.py#L21) y [organización](../../backend/organizacion/models.py).

### Administración y funciones transversales

| Área | Disponible | Límite o mejora |
| --- | --- | --- |
| Portada, consulta y accesibilidad | Secciones por actividad, consulta por fechas, impresión en vistas compatibles y opciones de accesibilidad. | Los controles dependen del rol. Las pruebas de apertura no sustituyen una revisión de accesibilidad con lectores de pantalla. |
| Usuarios y roles | Cuentas vinculadas a Personas, roles duplicables, filtros por programa y acción, permisos efectivos y su origen, vista previa de impacto por usuario. | Mi ficha carece de un flujo propio de cambio de contraseña. Django Admin ofrece su propia vía para personal autorizado. |
| Historial de cambios | Superusuarios administrativos pueden buscar por autor, registro, acción, fecha y área. Hay detalles de programas, asignaciones, permisos y roles. | El historial tiene cobertura selectiva. No ofrece restauración de versiones ni una bitácora de entrega de mensajes. |
| Panel de trabajo | Buscador de tareas, preparación por programa, vistas de borradores y permisos diferenciados de creación, edición, publicación y retiro. | Falta una lista inicial de pendientes entre áreas. Aprovechar las revisiones existentes y enlazar al editor correspondiente. |
| Estado y sedes | Comprobación del servicio, base y sesión administrativa. Contexto de congregación y zona horaria por sede. | El éxito de las comprobaciones de servicio no certifica las copias de seguridad ni la restauración de producción. No se ensayó una restauración en esta auditoría. |

Referencias en [inicio administrativo](../../frontend/src/components/InicioAdministracion.tsx), [accesos](../../backend/config/accesos.py), [historial](../../backend/config/historial_cambios.py), [permisos](../../backend/config/permisos.py), [sedes](../../backend/config/instancia.py) y [estado](../../backend/config/views.py).

## Avisos de asignaciones · Propuesta de primera versión

1. **En Personas**, elegir «Sin avisos», «WhatsApp» o «Correo». Guardar la autorización por canal y permitir retirarla. Mantener sin avisos automáticos las fichas existentes. Si cambia el destino, volver a confirmarlo.
2. **Al publicar**, mostrar «Revisar avisos» a quien tenga permiso específico. El envío será una acción separada. Permitir volver después desde el programa publicado y mostrar cuántos avisos quedan pendientes.
3. **Preparar un mensaje por persona y reunión** con sus partes y apoyos, día y hora de la congregación. Mostrar los casos sin medio válido o autorización como «Por revisar». No adivinar el contacto de un invitado por su nombre. Una cuenta de acceso solo es necesaria para consultar Mi ficha.
4. **Revisar el destinatario y el texto**. En la primera versión, abrir el canal elegido con el mensaje listo y enviar manualmente. Marcar «Ya avisé» después de enviar. Abrir WhatsApp o redactar un correo no confirma envío, entrega, lectura ni asistencia.
5. **Si hay una corrección**, actualizar únicamente los avisos afectados. Si cambia el responsable ya avisado, proponer un aviso de baja al anterior y uno de asignación al nuevo, sin compartir sus datos entre sí. Si se cancela o retira, eliminar los avisos originales pendientes y revisar a quién hay que comunicarle el cambio.

> Hola, Mateo. Para la reunión de Vida y Ministerio del martes 2 de marzo a las 19:30 tenés la lectura de la Biblia y la oración final. Si no podés participar, avisame. ¡Gracias!

**Canales posibles.** Para empezar se puede reutilizar el mecanismo manual de Exhibidores y preparar un correo en el dispositivo. El correo automático requeriría configurar un servicio de envío, por ejemplo mediante [el soporte de correo de Django](https://docs.djangoproject.com/en/5.2/topics/email/). Para iniciar conversaciones automáticas mediante WhatsApp Business Platform se requiere configurar la plataforma, obtener autorización del destinatario y usar plantillas aprobadas de acuerdo con la [política de WhatsApp Business](https://business.whatsapp.com/policy). Antes de automatizar habrá que revisar condiciones y costos para la cuenta concreta.

### Reglas de implementación y pruebas de aceptación

| Situación | Resultado esperado |
| --- | --- |
| Importación, vista previa, guardado de borrador, conflicto o publicación revertida | Cero mensajes. Generar pendientes solo después de confirmar la publicación en la base. |
| Una persona con dos partes y un apoyo | Un mensaje individual con sus tres tareas. Identificar por sede y ficha, nunca por el nombre mostrado. |
| Ficha inactiva, trasladada, sin canal, con baja solicitada, teléfono ambiguo o invitado en texto libre | Bloquear el envío. Volver a comprobar el destino vigente al abrir cada aviso. |
| Un editor sin permiso de avisos, un cambio de rol o un programa de otra sede | El servidor deniega la consulta. No descargar la agenda completa ni incluir contactos en el historial general. |
| Corrección o cancelación durante la revisión | Descartar el texto obsoleto y solicitar una nueva revisión. Conservar la referencia de las personas ya avisadas. |
| Reintento, dos pestañas o publicación por lote | Evitar pendientes repetidos por sede, programa, persona, cambio relevante y canal. Una edición ajena a la asignación no exige otro mensaje. |
| Seguimiento de avisos | Registrar responsable, momento, tipo de aviso y estado. Omitir datos privados, credenciales, destinatarios ajenos, enlaces de acceso y texto completo del mensaje. |
| Fallo del canal | Mantener el programa publicado. Mostrar el aviso como pendiente o fallido. Nunca deducir asistencia a partir del envío. |

### Orden recomendado

1. Corregir los dos hallazgos y cubrir ambos con pruebas de regresión.
2. Probar los avisos revisados en Vida y Ministerio, Pública y apoyos. Después ampliar a conductor y auxiliar de Predicación. Mantener la coordinación específica de Exhibidores.
3. Extender a Pública la recuperación y las coincidencias, y reunir pendientes por área en Administración. Para Predicación, usar solo intervalos horarios conocidos.
4. Evaluar la automatización del canal preferido tras validar con responsables la utilidad, los destinatarios y la frecuencia.

## Verificación y límites de esta revisión

- La [ejecución 45](https://github.com/cartelerajw/Cartelera/actions/runs/53038995511) pasó la compilación, la revisión de migraciones y **448 pruebas Django**. Finalizaron correctamente los trabajos de verificación y producción. En el equipo local pasaron **94 pruebas de interfaz** y ambas comprobaciones de TypeScript.
- Playwright con Chromium abrió 20 rutas de la aplicación en tres condiciones. Se probó a 390 px sin sesión y con administrador ficticio, y a 1280 px con ese administrador. Las 60 aperturas cumplieron la visibilidad prevista, sin errores detectados de JavaScript o de la API ni desbordes horizontales. Las siete rutas restringidas de la muestra permanecieron ocultas al visitante.
- Las rutas incluyeron inicio, anuncios, predicación, exhibidores, territorios, Vida y Ministerio, Pública, Apoyo, limpieza, agasajo, grupos, precursores, responsabilidades, Mi ficha, conductores, sistema, panel, usuarios, roles e historial. Las aperturas comprueban la navegación inicial. La cobertura de edición se apoya además en las pruebas automatizadas y la revisión del código.
- Se probaron por separado cinco aperturas de borradores según la tabla del primer hallazgo. En PostgreSQL descartable se comprobaron la visibilidad de la ficha inactiva y el ciclo de Mi ficha. Una parte y un apoyo publicados aparecieron, la cancelación conservó su estado y el paso a borrador ocultó ambos. Sin sesión, Mi ficha respondió 403.
- El [ejemplo interactivo](ejemplo-avisos.html) se probó a 320, 390 y 1280 px. Se verificaron agrupación, cambio de canal entre personas, bloqueo de los dos contactos sin habilitación, marcas reversibles, cambio de hora, cancelación y ausencia de avisos en borrador. No generó solicitudes de red.
- En [Cartelera Real](https://cartelera-real-alpha.vercel.app/) se comprobó por lectura el despliegue `dpl_G9UfW25uNZvkjuZnSWucVnVzu2ew` en estado Ready. Coincidieron los seis archivos JS y CSS del inicio, Accesos e Historial con la compilación local. El servicio respondió 200 y los tres endpoints de permisos, accesos e historial respondieron 403 sin sesión. No se iniciaron sesiones de usuarios reales ni se consultaron sus fichas.
- La auditoría no modificó el código de la aplicación, las reuniones, los usuarios ni el despliegue. Los dos hallazgos quedan documentados para su corrección. El ejemplo es una simulación aislada sin conexión a la aplicación o a servicios de mensajería.
