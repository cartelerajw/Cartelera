# Editor integrado de Vida y Ministerio Cristianos

Especificación funcional para revisión — 12/10/2026. **No autoriza todavía implementación.** Todos los ejemplos, personas, temas, números de canción y duraciones de este documento son ficticios; no constituyen un programa oficial ni reglas de formato.

## 1. Estado de las decisiones

**Actual:** comprobado en los modelos y flujo existentes. **Aprobado:** decisión explícita del usuario, todavía no implementada en este editor. **Propuesto:** comportamiento recomendado para este formato. **Pendiente:** requiere aprobación funcional.

| Estado | Elementos |
| --- | --- |
| Actual | Reunion con fecha/hora/tipo/título/notas/imágenes/acceso privado/estado; Parte con orden/sección/título/texto; Asignacion con rol/persona; Apoyo con siete funciones y una persona por función. Panel separado por registros, permisos/CSRF, auditoría y conflictos por registro. |
| Aprobado | Una pantalla específica; guardado explícito y transaccional; vista previa; validación de publicación en Django; conflicto sobre el conjunto; duración opcional estructurada; creación vacía/plantilla/base; copia que limpia datos variables; publicado visible hasta confirmar corrección; retiro separado; eliminación autorizada de componentes de borradores. |
| Propuesto | Distribución visual y catálogo de actividades siguientes; semana lunes-domingo derivada de fecha; formularios compactos por actividad; minutos enteros; acciones y mensajes descritos. |
| Pendiente | Partes y orden definitivos, roles y contenidos obligatorios, canciones/oraciones, duración total o límites, salas paralelas, excepciones y persistencia de tipos/puestos vacíos personalizados. |

La duración todavía no existe en el modelo. Aprobarla no supone que se haya añadido. Las tres secciones centrales aparecen documentadas en S05; esa evidencia no hace obligatoria ninguna parte, rol, duración o cantidad de actividades.

## 2. Entrada y estructura visual

Desde Panel de trabajo → Vida y Ministerio: lista de programas con fecha, título, estado, Editar, Vista previa y Usar como base. Crear programa abre las opciones Vacío / Plantilla / Anterior como base. No seleccionar silenciosamente el último publicado como origen.

Una vez abierto, la persona prepara toda la reunión en esta pantalla:

```text
VIDA Y MINISTERIO                            Borrador
Semana 19–25 octubre · Reunión jueves 22/10/2026
Cambios sin guardar / Último guardado confirmado

[ Encabezado: fecha, hora, título, referencia, notas ]

APERTURA
  Presidencia · Canción inicial · Oración · Introducción

TESOROS DE LA BIBLIA
  Actividades con tema, minutos y personas por rol
  [Agregar actividad]

SEAMOS MEJORES MAESTROS
  Actividades con tema, minutos, estudiante y ayudante
  [Agregar actividad]

NUESTRA VIDA CRISTIANA
  Actividades · Estudio · [Agregar actividad]

CIERRE
  Conclusión · Canción final · Oración

APOYO: Video | Audio | Micrófonos | Plataforma | Acomodadores
[ Información de acceso restringida ]

Fin calculado / Duraciones pendientes · Pendientes de publicación
[Guardar borrador] [Vista previa] [Publicar]
```

El esquema de apertura/cierre es una propuesta, no una plantilla ya aprobada. Las canciones intermedias pueden insertarse en el punto acordado; no asumir cantidad fija.

En escritorio: tema/texto ocupa la columna principal, duración y participantes una columna lateral. Encabezados de sección conservan el estilo de la cartelera. Cada fila muestra hora calculada, título y participantes sin tener que abrir otra página. Texto adicional se expande cuando se necesita. En móvil se apilan campos, sin tabla obligatoria ni desplazamiento horizontal. Se puede contraer una sección para orientarse; cualquier error la abre.

Acciones finales accesibles sin desplazarse excesivamente, sin tapar campos ni foco. Subir/Bajar y Cambiar sección funcionan con teclado. Quitar muestra el nombre de la actividad y avisa si contiene participantes; la eliminación se materializa solo al guardar. Cancelar el diálogo o salir sin guardar conserva lo almacenado. Añadir/quitar participantes afecta únicamente a la actividad abierta, nunca a Persona.

## 3. Encabezado

| Campo | Interacción y significado | Estado |
| --- | --- | --- |
| Fecha efectiva | Selector de fecha con día escrito. Es la fecha que se guarda y usa la cartelera. | Actual + propuesta de interfaz |
| Semana | Rango derivado de fecha; por defecto lunes-domingo. Si se elige semana, fecha efectiva debe confirmarse. No inventar el día habitual de reunión. | Propuesto; confirmar criterio |
| Hora de inicio | Hora local de reunión; base del cálculo. | Actual |
| Título | Inicialmente “Vida y Ministerio Cristianos”, editable. Obligatorio para guardar conforme al modelo actual. | Actual + valor inicial propuesto |
| Lectura/referencia semanal | Campo visible para completar, sin copiarlo por defecto. | Propuesto; no tiene campo propio |
| Notas públicas | Texto opcional visible en cartelera; separado de la referencia. | Actual |
| Usa imágenes | Casilla cerca del bloque de apoyo, sin duplicar su valor. | Actual |
| Acceso virtual | Texto privado expandible, solo con autorización de edición correspondiente; nunca aparece en vista previa pública ni se copia. | Actual + presentación propuesta |

Para no añadir otro campo, se propone representar la referencia semanal como una parte informativa inicial sin duración ni participante. Se ocultarían sus controles técnicos y se mostraría junto al título en la presentación. Confirmar si se necesita este campo y su ubicación pública; no mezclarlo automáticamente con notas ni alterar un título anterior para deducir referencias. Tipo de reunión fijado a entre_semana; no editable desde este editor.

## 4. Apertura, actividades y roles

Presidencia se muestra una vez, en apertura. Internamente puede ser una asignación de la parte de apertura. No repetir al presidente en cada actividad ni asignarle automáticamente oraciones o conclusiones.

Cada actividad conserva identidad al reordenarse. Títulos de sección y números de orden no requieren introducir IDs ni posiciones manualmente. Agregar ofrece opciones comprensibles específicas de esta reunión:

| Actividad propuesta | Campos visibles | Roles ofrecidos, no todavía obligatorios |
| --- | --- | --- |
| Información de la semana | Referencia o texto | Ninguno; sin tiempo |
| Canción | Número opcional, título/referencia opcional, duración opcional | Ninguno por defecto |
| Oración | Etiqueta inicial/final, duración opcional | Oración |
| Introducción o conclusión | Título predeterminado editable, texto opcional, duración | Presidente, sin completar automáticamente |
| Discurso/parte expositiva | Tema, referencia/texto opcional, duración | Encargado |
| Preguntas y respuestas | Tema, referencia/texto opcional, duración | Conductor |
| Lectura | Referencia/tema, texto opcional, duración | Lector; confirmar si se prefiere “Estudiante” |
| Demostración o ejercicio | Tema, descripción/referencia opcional, duración | Estudiante y Ayudante |
| Estudio | Tema, referencia/texto opcional, duración | Conductor y Lector |
| Aviso | Texto, duración opcional | Encargado opcional |
| Otra actividad | Título, texto, duración opcional | Roles elegidos explícitamente |

Las secciones no imponen todavía cantidades, nombres o roles de actividad. Para una demostración sin ayudante no se genera un error por suposición. Los términos “Encargado”, “Lector” y los demás deben confirmarse antes de fijar las etiquetas de plantilla.

Selector de participantes: buscar por nombre, escoger persona existente, mostrar la selección completa y poder cambiarla o quitarla. Mantener identidades distintas aunque coincidan nombres; añadir contexto no sensible si es necesario. Una misma persona puede intervenir en varias partes. No completar teléfonos ni acceso virtual a partir de la selección. Personas inactivas históricas permanecen identificables; propuesto impedir nuevas selecciones inactivas sin borrar asignaciones antiguas.

Por defecto, un puesto habitual tiene un selector. El modelo permite varios participantes con el mismo rol: si se necesitan, agregar explícitamente otro participante, sin perder datos existentes. No introducir una restricción de una persona por rol sobre Asignacion. Apoyo sí permite una persona por función según su restricción actual.

### Representación de canciones y puestos vacíos: límite por resolver

El sistema actual almacena título/texto/rol, pero **no tipo de actividad, número de canción ni definición de puestos pendientes**. Se propone conservar número/referencia en el título público de la parte, sin catálogo musical ni dependencia externa. Al reabrir no se debe adivinar el tipo por palabras del tema ni por su posición.

Antes de implementar se debe acordar cómo identificar de manera estable los tipos de actividad y las partes fijas de plantilla. No guardar metadatos ocultos en notas/textos públicos. Si bastan partes genéricas y roles ya asignados, no hace falta cambio de esquema; pero no se podría prometer reconstruir todos los formularios especializados o puestos personalizados vacíos tras cerrar. Si se exige esa recuperación exacta, habrá que presentar una justificación técnica mínima para identificadores/puestos persistidos y obtener aprobación adicional. Este documento no autoriza ese cambio.

## 5. Canciones, oraciones y duraciones

Las canciones inicial/intermedia/final y las oraciones se colocan como actividades donde se apruebe. Pueden tener texto sin participante o participante sin tema variable, según su tipo. No exigir número de canción si se acuerda que título/referencia sea suficiente; no restringir a un catálogo que todavía no existe. Canciones por actualizar se vacían al reutilizar. Oraciones conservan el puesto, no la persona.

Duración propuesta: minutos enteros positivos o vacío. Vacío significa desconocida; cero no representa “sin duración”. Una parte informativa no consume tiempo y se distingue explícitamente de una actividad temporizada con minutos pendientes. No establecer de oficio 90 minutos de reunión, límites por sección ni duraciones obligatorias.

Cálculo: inicio de primera actividad temporizada = hora de reunión; fin = inicio + duración; inicio siguiente = fin anterior. Los títulos de sección y la información semanal no suman tiempo. Canciones, oraciones y transiciones solo se suman si se modelan como actividades con duración. Al faltar una duración, puede mostrarse el inicio conocido de esa actividad, pero su fin y los horarios siguientes quedan pendientes. Mostrar “23 minutos conocidos; duración total pendiente” en lugar de una hora final engañosa. Si cruza medianoche, mostrar también el día siguiente. Son tiempos previstos, no control en vivo.

Django calcula los tiempos al validar/previsualizar/guardar. La interfaz actualiza la visualización sin convertir su cálculo en autoridad de publicación. No persistir inicios derivados de cada parte ni interpretar textos antiguos como minutos automáticamente.

## 6. Ejemplo de preparación ficticia

Fecha efectiva 22/10/2026, semana 19–25/10, comienzo 19:00. Referencia “Lectura ilustrativa A”. Los minutos siguientes solo muestran la mecánica:

| Sección | Inicio–fin previsto | Actividad | Asignaciones ficticias |
| --- | --- | --- | --- |
| Apertura | Sin tiempo | Presidencia | Martín Ejemplo |
| Apertura | 19:00–19:03 | Canción 12, por revisar | — |
| Apertura | 19:03–19:05 | Oración inicial | Julia Muestra |
| Apertura | 19:05–19:08 | Introducción | Martín Ejemplo |
| Tesoros de la Biblia | 19:08–19:18 | Tema ficticio: Escuchar con atención | Daniel Prueba, Encargado |
| Tesoros de la Biblia | 19:18–19:23 | Preguntas sobre la lectura ilustrativa | Laura Modelo, Conductor |
| Tesoros de la Biblia | 19:23–19:27 | Lectura ilustrativa | Tomás Demostración, Lector |
| Seamos mejores maestros | 19:27–19:31 | Conversación de ejemplo | Elena Ficticia, Estudiante; Pablo Muestra, Ayudante |
| Nuestra vida cristiana | 19:31–19:34 | Canción 24, por revisar | — |
| Nuestra vida cristiana | 19:34–19:42 | Tema ficticio: Ayudar en comunidad | Sofía Ejemplo, Encargado |
| Nuestra vida cristiana | 19:42–20:02 | Estudio ilustrativo | Andrés Prueba, Conductor; Clara Modelo, Lector |
| Cierre | 20:02–20:05 | Conclusión | Martín Ejemplo |
| Cierre | 20:05–20:08 | Canción 36, por revisar | — |
| Cierre | 20:08–20:10 | Oración final | Diego Ficticio |

Total ilustrativo: 70 minutos. **No es una duración requerida ni una plantilla oficial.**

Recorrido: elegir Plantilla; confirmar fecha/hora; completar referencia y temas; elegir personas directamente en cada fila; revisar canciones/minutos; completar apoyo; guardar borrador. Si falta el ayudante de una actividad, la pantalla muestra el puesto pendiente; solo bloqueará publicación si ese puesto se aprueba como obligatorio para ese caso. Vista previa muestra el mismo orden, nombres y texto público. Volver a edición conserva lo introducido. Publicar presenta fecha/hora y resumen para confirmación.

## 7. Apoyo e información restringida

Bloque de siete selectores: Video, Audio, Micrófono 1, Micrófono 2, Plataforma, Acomodador de entrada y Acomodador de auditorio. Muestra “Sin asignar” sin crear filas vacías. Casilla Usa imágenes próxima a Video; no asigna personas automáticamente. No incorporar limpieza u otras responsabilidades sin necesidad funcional.

Ejemplo ficticio: Video = Vera Modelo; Audio = Hugo Prueba; resto pendiente. Esto se puede guardar en borrador. Falta decidir si todos, algunos o ningún puesto de apoyo deben bloquear publicación. La misma persona en varias funciones genera, como propuesta, un aviso revisable; no un bloqueo no aprobado.

La vista previa pública incluye apoyo tal como lo muestra la cartelera actual. Acceso virtual se mantiene aparte con permiso del servidor, nunca en notas públicas, en la copia ni en la vista previa. No ampliar permisos privados por tener acceso al editor.

## 8. Guardado, borradores y validación

**Guardar borrador:** persiste encabezado, partes, asignaciones completas y apoyo de una vez, mantiene abierto el editor y devuelve la versión actual. Borradores pueden tener temas, personas y duraciones pendientes. Para guardar se propone exigir fecha efectiva, hora y título (obligatorios hoy), sin exigir que la reunión esté completa. Antes del primer guardado se puede trabajar sin fecha, pero se señala que no será recuperable al cerrar. Nunca descartar una fila incompleta silenciosamente.

Errores de integridad siempre bloquean: fecha/hora inválidas, duración inválida, persona inexistente, ID de otra reunión, campos no admitidos, asignación exacta duplicada, función de apoyo duplicada, falta de permiso o conflicto. Orden se genera desde la pantalla y debe persistirse sin duplicados. Mensaje ejemplo: “No se guardó el programa. La duración de ‘Conversación de ejemplo’ debe ser un número entero positivo”. Se conserva todo lo escrito.

Pendientes de publicación se muestran por sección, con enlace al campo: “Falta completar el tema de esta parte” o “Falta seleccionar el lector”. Su obligatoriedad depende de la plantilla aprobada, no de un parser antiguo. Propuesta inicial: fecha/hora/título, al menos una actividad y contenido suficiente para identificar cada actividad; roles obligatorios por tipo solo después de acordarlos. Minutos desconocidos, apoyo incompleto o participante repetido serían advertencias salvo decisión distinta.

Sin autoguardado ni almacenamiento de borradores sensibles en el navegador. Cambios sin guardar se avisan al salir, recargar o cambiar de programa; no garantizar recuperación si el navegador se cierra abruptamente. Fallo de red conserva edición en pantalla, no se declara guardada. Sesión vencida impide escribir; reautenticación debe permitir reintentar mientras la pantalla siga abierta. Un conflicto muestra “Otro responsable modificó el programa. Tus cambios no se guardaron”; no recargar ni fusionar silenciosamente.

## 9. Vista previa, publicación y correcciones

Vista previa integrada alterna Edición / Vista previa sin guardar. Usa presentación pública del programa, con marca “Vista previa · no publicado” o “Vista previa de corrección · cambios sin publicar”. Django devuelve campos públicos y resultado de validación; secretos/contactos quedan fuera. Vista previa puede mostrar pendientes de borrador, claramente diferenciados de contenidos confirmados.

En borrador: Publicar revisa el conjunto en Django y, si es válido, solicita confirmación con fecha/hora. Confirmado, guarda y publica atómicamente. Sin éxito, cartelera y estado anteriores quedan intactos. No hay publicación automática por completar todos los campos.

En publicado: encabezado “Publicado · preparando corrección”; el contenido guardado sigue visible. Botón principal **Publicar corrección**, con vista previa y confirmación “Sustituir el programa publicado del 22/10 a las 19:00”. **No ofrecer Guardar borrador sobre ese registro.** Para preparar una copia independiente se usa Anterior como base, con nueva fecha y sin alterar el publicado.

**Retirar de la cartelera** es una acción separada, visible solo con permiso específico del servidor, con confirmación y auditoría. Propuesto: pasar a borrador; decidir cuándo corresponde Cancelar para conservar un aviso público de cancelación. Guardar o cambiar estado mediante otros endpoints/Admin tampoco debe eludir esta regla: al implementar, revisar todas las vías existentes de escritura. El retiro no elimina personas, partes ni historial.

Limitaciones aprobadas del enfoque: correcciones viven solo en memoria hasta confirmarse; no se puede cerrar y retomar una corrección persistida mientras el mismo registro conserva su publicación anterior; auditoría no permite restaurar automáticamente versiones completas. No hay historial paralelo, aprobación por segundo responsable ni fusión automática de ediciones.

Quitar componentes se permite en borradores con autorización acotada y auditoría. En un publicado se deshabilita quitar partes/asignaciones/apoyo por defecto; cambiar una persona mediante corrección es posible, pero eliminar un componente persistido no debe camuflarse como actualización. Si se requiere reducir la estructura de un publicado manteniéndolo visible, habrá que aprobar una operación explícita de corrección estructural; no conceder borrado general. Quitar en borrador ocurre dentro del guardado conjunto, con confirmación proporcional y eliminación de hijos propios, nunca de Persona.

## 10. Creación y reutilización

| Modalidad | Resultado |
| --- | --- |
| Vacío | Tipo Vida y Ministerio, título inicial propuesto, sin actividades/personas. Fecha/hora por completar. Estado borrador. |
| Plantilla | Secciones, actividades y puestos aprobados; horarios/duraciones solo si son constantes aprobadas. Sin temas/referencias variables, personas, notas ni acceso privado. |
| Anterior como base | Selección explícita del origen; estructura, hora habitual y duraciones; nueva fecha obligatoria y borrador. Original intacto. |

Antes de crear desde base, resumen de copia: estructura y tiempos conservados; temas, referencia semanal, canciones variables, participantes, notas y privado limpiados. Opciones desmarcadas para “Conservar temas y referencias”, “Conservar canciones” y “Conservar notas públicas”. Nombres estructurales como “Oración final” se conservan; “Escuchar con atención” es tema variable y se limpia. No ofrecer copiar personas, credenciales ni contactos inicialmente. El texto público se limpia por defecto; copiarlo requiere selección explícita. Territorios no forman parte de este editor.

Puestos de apoyo/roles esperados siguen visibles sin personas, sujetos a la persistencia descrita arriba. Estado publicado/cancelado y IDs no se trasladan. No desplazar fecha por siete días sin confirmación; proponer nueva semana y verificar fecha efectiva. Crear copia y guardar no modifica ni retira el original. No publicar al crear desde base aunque el origen esté completo.

## 11. Excepciones y límites

- Número variable de ejercicios o partes: agregar/quitar en borrador y reordenar; no exigir un número histórico fijo.
- Reunión trasladada de día: prevalece fecha efectiva; confirmar si la semana de referencia siempre se deriva de ella o puede diferir. Si debe diferir y persistirse, requiere decisión adicional.
- Aviso o intervención extraordinaria: Otra actividad en la sección elegida, roles explícitos, sin imponer formato de discurso.
- Visita u otro programa excepcional: ajustar borrador; no aplicar restricciones por presunción. No convertir silenciosamente el tipo a reunión especial.
- Salas paralelas: el modelo no identifica sala ni permite calcular líneas de tiempo simultáneas. No fingir soporte mediante el orden lineal o una nota. Confirmar si es necesario antes de cerrar formato; si lo es, justificar extensión mínima por separado.
- Actividades que atraviesan medianoche: presentar fecha final correcta; no reiniciar reloj sin aviso.
- Programas existentes sin metadatos de plantilla: abrir conservando partes/textos/roles originales; no reclasificar, borrar ni completar automáticamente. Solicitar clasificación explícita si hace falta para campos especializados.
- Reunión cancelada: conservar registro y aviso de cancelación; no editar/publicar de nuevo sin acción y confirmación explícitas.

## 12. Decisiones funcionales para cerrar antes de implementar

1. Aprobar o corregir apertura, las tres secciones y cierre; listado de partes habituales, orden y ubicación/cantidad de canciones y oraciones.
2. Confirmar roles ofrecidos por actividad y cuáles son obligatorios; uno o varios participantes cuando corresponda.
3. Confirmar lectura/referencia semanal como campo visible y su ubicación; semana derivada lunes-domingo frente a semana independiente.
4. Confirmar duración en minutos enteros, información sin tiempo y tratamiento de minutos pendientes; indicar si hay total o límites que deban validarse.
5. Decidir obligatoriedad de apoyo e imágenes, sin inventar dependencias entre ellos.
6. Confirmar si habrá salas paralelas y qué excepciones deben contemplarse desde la primera versión.
7. Resolver identificación persistente de actividades y puestos vacíos personalizados para reabrir fielmente los borradores. Se presentará la necesidad técnica antes de cualquier extensión de esquema adicional.
8. Confirmar retirada a borrador frente a cancelación pública y qué responsables reciben ese permiso; confirmar si quitar componentes de un publicado debe quedar bloqueado o ser una corrección estructural explícita.

## 13. Criterios de aceptación posteriores

Preparar, guardar, cerrar, reabrir, previsualizar y publicar una semana ficticia completa sin salir a tareas separadas. Mantener el orden y todas las asignaciones; conservar pendientes admitidos; mostrar horarios honestos; guardar todo o nada; proteger cambios hechos por Admin/panel; excluir datos privados; original intacto al reutilizar. Editar publicado sin retirarlo, confirmar sustitución y no permitir retirada accidental por ninguna vía de escritura. Verificar móvil/teclado y comprensión con responsables que usan Excel.

Estos son criterios para la implementación futura, **no verificaciones ya realizadas**. Esta entrega modifica únicamente documentación y espera aprobación del formato.
