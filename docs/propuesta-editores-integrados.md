# Propuesta funcional: editores integrados de programas

12 de octubre de 2026. **Arquitectura general y decisiones técnicas principales aprobadas; formatos específicos pendientes.** Propuesta original, todavía no implementada. Alcance exclusivamente local de Etapa 3. Sin despliegue, configuración de Oracle ni modificación/importación de datos reales.

Actualización tras revisión: no se ofrecerá Guardar borrador al editar un publicado. Permanece visible hasta confirmar una corrección atómica; retiro separado con permiso y confirmación. Esto sustituye la alternativa original descrita más abajo. Duración opcional y conductor opcional en borradores aprobados, sin cambios de esquema todavía. Orden: Vida y Ministerio, Reunión Pública y Predicación. Primero aprobar [la especificación de Vida y Ministerio](especificacion-vida-y-ministerio.md), sin implementar aún.

## 1. Diagnóstico y evidencia

Revisados README, continuidad, estado del proyecto, guía del panel, inventario de fuentes, modelos de reuniones/predicación, Admin, formularios, endpoints del panel, serializadores públicos y componentes Panel/Programa. La copia local de S06 se examinó únicamente buscando etiquetas conocidas, sin reproducir personas ni accesos privados.

- `Panel.tsx` ofrece listas, búsqueda, crear/editar, selección por nombre, borrador/publicación y reutilización. Genera formularios desde metadatos; no es un editor del programa completo.
- Reuniones exige guardar encabezado, partes, asignaciones y apoyo en cuatro tareas. Admin reúne partes/apoyo, pero las asignaciones se editan dentro de cada parte. No hay guardado conjunto ni vista previa integrada.
- Predicación guarda una `Salida` por operación. No existe una entidad Programa semanal ni publicación conjunta del periodo.
- `/api/panel/` y sus rutas por tarea validan con ModelForm/Model.clean, verifican sesión/permisos/CSRF, registran autor y detectan conflictos mediante If-Match. La huella actual cubre un registro, no todos sus hijos.
- Reutilizar reuniones copia orden, sección, título y texto; no personas/apoyo. Salidas conserva hora/modalidad/lugar/territorios/notas públicas. Esto puede arrastrar temas anteriores: la propuesta cambia esos valores predeterminados.
- Publicar hoy cambia estado, sin una comprobación funcional completa de todos los componentes. Guardar borrador sigue exigiendo los campos obligatorios del modelo: en Salida, conductor y lugar presencial.
- `Programa.tsx` ya presenta partes, roles, apoyo y salidas, con estilos por sección. Conviene aprovecharlo para la vista previa, sin información privada.

El repositorio contiene evidencia de formatos en documentación y una presentación React adaptable; no contiene tres plantillas funcionales definitivas aprobadas. S05 documenta Tesoros de la Biblia, Seamos mejores maestros, Nuestra vida cristiana, roles y textos libres; duraciones/canciones pueden venir mezcladas en texto. S06 tuvo inspección de una tabla publicada; la copia local reconoce presidente, discurso, conductor, lector y canción, pero eso no fija su orden ni obligatoriedad. S01/S04 sustentan filas de predicación con fecha/hora/lugar/conductor/auxiliar/territorios/notas. S14 sustenta siete funciones de apoyo y el aviso de imágenes.

**Pendiente de formato:** confirmar orden/títulos finales, canciones/oraciones, posibles salas paralelas, duración de partes, discurso y estudio, procedencia del orador y excepciones. Las fuentes antiguas no se tratarán como especificación definitiva ni se importarán. No hace falta recuperar S11/S13 para estos editores: sus funciones ya fueron reconstruidas; Exhibidores queda fuera.

## 2. Pantallas propuestas

Entrada desde el panel: tres tareas claramente nombradas, con lista filtrable por fecha/estado, Editar y Crear programa. Al crear: Vacío / Plantilla / Programa anterior. Después, una única pantalla por programa; ninguna tarea obliga a ir al formulario independiente de partes o personas asignadas.

Barra común: fecha o periodo, estado, cambios pendientes, Guardar borrador, Vista previa y Publicar. Mantener los valores ante errores; mostrar confirmación de guardado. Vista previa alterna en la misma pantalla, vuelve a edición sin perder cambios y representa exclusivamente la cartelera pública. Escritorio permite columnas; móvil apila tarjetas. Etiquetas visibles, navegación por teclado, errores vinculados al campo y botones Subir/Bajar para ordenar, sin exigir arrastrar.

### Vida y Ministerio Cristianos

1. **Encabezado:** semana de referencia calculada desde la fecha efectiva de reunión, hora, título/lectura de la semana, notas e imágenes. Fecha efectiva persistida en Reunion; no agregar campo semana inicialmente.
2. **Programa:** apertura y secciones Tesoros, Seamos mejores maestros, Nuestra vida cristiana y cierre. Esta distribución es una propuesta basada en S05; las partes exactas se aprobarán antes de fijar plantilla. Cada parte contiene tema/referencia, texto, duración y selectores por rol: presidente, oración, conductor, estudiante, ayudante o lector según corresponda. No mostrar todos los roles en todas las partes. Presidente/oración se guardan como asignaciones de las partes pertinentes, sin duplicar campos en el encabezado.
3. **Apoyo:** siete funciones existentes, selector por nombre y aviso de imágenes. Bloque visible y compacto; información de acceso restringida en bloque separado.
4. Agregar partes, quitar con confirmación y ordenar dentro de la estructura; permitir excepciones. Horarios derivados del inicio y duraciones; si una duración falta, indicar horario pendiente, sin inventarlo ni calcular los siguientes como si fuera cero.

### Reunión Pública

Pantalla más breve: encabezado de fecha/hora; apertura/presidencia, discurso (tema y orador), estudio (tema/referencia, conductor y lector), canciones/oraciones y cierre, según formato aprobado. Usar campos con estos nombres, no obligar a crear una lista genérica de partes. Internamente se conserva Reunion/Parte/Asignacion. Apoyo y acceso privado funcionan como en Vida y Ministerio. Permitir una actividad excepcional sin perder el formato habitual. Procedencia del orador queda por confirmar; no existe como campo estructurado y no se creará por suposición.

### Programa de Predicación

Semana como unidad inicial de trabajo, con opción de consultar otro periodo. Una tabla con filas por salida: día/fecha, hora, modalidad, lugar público, conductor, auxiliar, territorios y notas públicas. Agregar o duplicar una fila como estructura, quitar una fila con confirmación y completar varios días sin cambiar de pantalla. En móvil, cada fila se vuelve tarjeta.

Orden cronológico por fecha/hora, no un orden manual incompatible con la consulta actual. Fechas del periodo se calculan explícitamente; duplicar semana conserva día relativo y exige verificar todas las nuevas fechas. Información privada de cada salida en detalle expandible autorizado. No inventar apoyo técnico ni duración de salidas: actualmente el formato solo necesita hora de inicio.

Recomendación: trabajar sobre las Salidas existentes, sin contenedor semanal nuevo. La pantalla indica cuántas están en borrador/publicadas/canceladas; una semana no tiene hoy estado propio. Guardar/publicar el conjunto será transaccional. No inferir eliminaciones porque una fila no vino en una página de resultados: solo quitar IDs explícitamente indicados y pertenecientes al conjunto autorizado.

## 3. Componentes compartidos

Reutilizar acceso al panel, sesión/CSRF, catálogos, estilos de sección, utilidades de calendario y presentación pública. Extraer piezas pequeñas: selector de persona con búsqueda por nombre, selector de lugar/territorios, asignación rol-persona, bloque de apoyo, encabezado, acciones de guardado, resumen de errores, aviso de cambios pendientes y vista previa.

Los tres editores mantienen composición y etiquetas propias. Compartir controles y guardado no implica generar toda la pantalla desde una única definición genérica. Personas nuevas siguen gestionándose en el catálogo existente; no crear personas automáticamente al escribir un nombre. Para catálogos pequeños bastará filtrar opciones autorizadas; paginar la búsqueda si el volumen lo requiere, sin añadir librerías.

## 4. Cambios técnicos propuestos

**React:** añadir tres composiciones específicas al panel; mantener las 17 tareas y Admin. Estado local de todo el programa, identificadores estables para filas nuevas, edición de roles rápida, vista previa, errores localizados y controles responsive. Sin nuevo framework de formularios, router ni arrastre obligatorio. Sin autoguardado en la primera entrega: guardado explícito y aviso de cambios pendientes.

**Django/DRF:** conservar endpoints actuales para otras tareas. Añadir lectura administrativa completa y escritura conjunta para reunión y conjunto de salidas, más validación/vista previa sin escritura. Los serializadores públicos actuales usan nombres: la edición necesita IDs y no debe modificar ese contrato para incluir información privada. Reutilizar validaciones existentes y centralizar las nuevas reglas de completitud en Django, compartidas con Admin cuando corresponda.

Una operación guarda encabezado, partes, asignaciones y apoyo dentro de una transacción; un error revierte todo. Reordenar debe evitar colisiones transitorias de la restricción única reunion/orden. Comprobar pertenencia de cada ID, tipo de reunión, permisos sobre cada operación y catálogos; rechazar campos desconocidos. Extender la versión de edición a todos los hijos y a las relaciones del conjunto, también para cambios realizados por Admin o el panel actual. Conflictos devuelven 409 sin sobrescribir ni borrar lo escrito en pantalla. Registrar autor/operaciones en el historial existente; una huella de conflicto no equivale a historial de versiones recuperables.

**Esquema:** no se justifican nuevos modelos de reunión, plantilla, rol ni programa semanal en la primera versión. Dos cambios pequeños sí podrían ser necesarios, sujetos a aprobación:

- `Parte.duracion_minutos`, opcional: permite tiempos estructurados y calculados. No persistir horarios derivados ni extraer automáticamente minutos de textos antiguos. Actualizar Admin y presentación pública cuando se añada.
- `Salida.conductor` opcional para borradores: permite guardar una semana con asignaciones pendientes. Exigir conductor al publicar, y lugar si es presencial; ajustar validación de borradores y formularios/Admin de manera coherente. Sin este cambio, el borrador debe tener conductor y lugar: no prometer que toda fila incompleta será recuperable después de cerrar.

Las asignaciones sin persona no se almacenarán como filas vacías: los puestos pendientes de una plantilla se reconstruyen desde su estructura aprobada. Si se necesita conservar roles personalizados vacíos entre sesiones, será otra decisión de persistencia; no hacer nullable todas las asignaciones por anticipación.

## 5. Vacío, plantilla y programa anterior

| Modalidad | Propuesta |
| --- | --- |
| Vacío | Fecha/hora por completar, sin actividades ni participantes, estado borrador. Predicación sin salidas. |
| Plantilla | Estructura fija aprobada por tipo: secciones, roles esperados y duraciones solo si se confirman. Sin fecha, temas variables, personas ni datos privados. Predicación puede aportar días relativos/horas/modalidades/lugares habituales aprobados. |
| Anterior como base | Nuevo objeto/conjunto, estructura y horarios anteriores para revisar; nueva fecha/semana obligatoria, borrador. Por defecto limpiar temas/referencias variables, personas, notas y datos privados. Conservar lugares/modalidades como propuesta explícita; territorios se limpian por defecto. |

Mostrar qué se copiará antes de confirmar. Ofrecer conservar temas/notas públicas o territorios solo mediante selección explícita; no copiar credenciales ni contactos. Inicialmente no copiar participantes. Las canciones son contenido a revisar y se limpian salvo constantes expresamente aprobadas. Ninguna opción modifica el origen ni publica automáticamente la copia. Plantillas iniciales versionadas en configuración del proyecto, sin cuentas externas; su edición por usuarios desde la app no forma parte de esta primera propuesta.

## 6. Validaciones y publicación

- Separar errores de integridad que impiden guardar (referencias inexistentes, IDs ajenos, valores inválidos, permisos, duplicados) de pendientes que permiten borrador pero impiden publicar.
- Publicación exige fecha/hora, contenido y roles obligatorios del formato aprobado; apoyo obligatorio solo si así se acuerda. Duraciones positivas si se especifican; calcular cronología en Django. No fijar límites de duración sin confirmar las reglas.
- Predicación: conductor, lugar presencial, auxiliar distinto, fechas dentro del periodo; las necesidades de acceso virtual/territorio deben acordarse. Modalidad virtual no implica publicar sus credenciales.
- Repetición de una persona en partes distintas puede ser válida. Advertir de posibles coincidencias; no bloquear por una regla de incompatibilidad no aprobada. Evitar nuevas asignaciones de personas inactivas, conservando las históricas.
- Todos los errores se devuelven asociados a fila/campo y se muestran en lenguaje corriente. El navegador ayuda a completar, pero Django decide si se puede guardar/publicar.
- Vista previa de borrador muestra una marca clara y nunca expone acceso privado. Publicar valida y guarda el conjunto completo atómicamente con confirmación.

**Edición de publicados:** no hay versiones separadas de trabajo y publicación. Propuesta simple: conservar el publicado mientras se edita en pantalla; confirmar una corrección validada que lo sustituye atómicamente. Guardar esa edición como borrador implica retirar explícitamente el programa de la consulta pública, con aviso previo. Para conservar un borrador persistente y el publicado simultáneamente haría falta versionado adicional; no se incluye sin aprobación. Cancelar conserva el registro; quitar una actividad no equivale a cancelar una reunión ni a eliminar personas.

## 7. Plan incremental y aceptación

1. Aprobar formatos, reglas de publicación y decisiones de persistencia con ejemplos ficticios de cada tipo. Cerrar listado de campos/secciones antes de programar.
2. Preparar servicio de reuniones con lectura/guardado conjunto, permisos, conflictos y validación. Aplicar únicamente cambios de esquema aprobados.
3. Entregar Vida y Ministerio: plantilla, edición completa, roles/apoyo, borrador, vista previa y publicación. Validar con responsables.
4. Entregar Reunión Pública sobre los mismos servicios/controles, con composición propia y excepciones.
5. Entregar Predicación: conjunto semanal, nueva semana/base, asignaciones pendientes si se aprueba, guardado y publicación conjuntos.
6. Refinar móvil/teclado, etiquetas y tiempos de preparación con usuarios de Excel; mantener tareas existentes y documentar el uso.

En cada entrega: pruebas con datos ficticios y base aislada, transacción sin guardados parciales, permisos/CSRF, borradores invisibles, privacidad, conflictos incluso por cambio de hijos, reordenamiento, base original intacta y límites de fecha. TypeScript/compilación y flujo real de navegador en escritorio/móvil. Criterio funcional: preparar, reabrir y publicar el programa completo sin acudir a formularios separados. No confundir las 73 pruebas previamente documentadas con pruebas de estos editores, que todavía no existen.

## 8. Decisiones que requieren aprobación

1. Secciones/orden/roles/canciones definitivos de ambas reuniones, duraciones y excepciones (incluidas salas paralelas y procedencia del orador si se necesitan).
2. Semana como unidad inicial de predicación, sin entidad semanal ni estado global persistido; qué datos de lugar/horario son constantes de plantilla.
3. Los dos cambios mínimos de esquema: duración opcional de Parte y conductor opcional exclusivamente para borradores.
4. Copia por defecto sin temas/personas/notas/territorios/datos privados; opciones explícitas para temas/notas públicas/territorios.
5. Campos/roles/apoyos que deben bloquear publicación y cuáles solo generan advertencias.
6. Correcciones de publicados y retiro explícito al guardar borrador, sin versionado paralelo por ahora.
7. Permisos para quitar partes/asignaciones/apoyo/salidas: actualmente los grupos habituales no tienen delete. Recomendación: permitir a responsables autorizados quitar componentes de borradores con confirmación y auditoría; conservar cancelación para programas publicados. Definir esto antes de implementar eliminación, sin otorgar borrado general de personas o historial.

La revisión y aprobación de esta propuesta es el siguiente paso. Crear este documento no autoriza implementar editores, aplicar migraciones ni cargar información operativa.
