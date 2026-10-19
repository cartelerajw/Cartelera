# Panel de trabajo dentro de la aplicación

**Corrección de interfaz 14/10:** la edición cotidiana se hace en la página correspondiente de la cartelera, con botones según permisos tras iniciar sesión. `/panel/` es Administración adicional para encargados. Los editores pueden trabajar sin Es personal; no deben comenzar en este panel. Ver [interfaz y perfiles vigentes](editores-integrados.md).

**Actualización 14/10:** usar los tres botones Preparar para editar programas completos. Ver [guía vigente](editores-integrados.md). Son 18 tareas generales incluyendo campañas. Los pasos individuales siguientes describen el flujo anterior para borradores; publicados se corrigen/retiran/cancelan desde los editores. Usar como base ya limpia temas/textos y conserva puestos pendientes, en lugar de copiar temas anteriores automáticamente.

Implementado localmente el 12/10/2026 a solicitud del usuario: todas las tareas habituales con lista, Editar y Crear nuevo. No requiere conocer Django ni editar código. No se desplegó ni se cargaron datos reales.

## Empezar

La portada pública muestra un enlace discreto Iniciar sesión, sin herramientas de edición. Los editores pueden usarlo o guardar el enlace directo `/cuenta/ingresar/?next=/panel/` del mismo origen. Después de entrar, aparece **Panel de trabajo** en la cabecera para cuentas de personal. En desarrollo Vite también admite esa ruta. El administrador asigna los grupos de permisos existentes y activa «Es personal» para los editores. No compartir una única cuenta entre todos.

1. Elige una tarea: predicación, reuniones, personas/grupos, organización o territorios/lugares.
2. Busca un registro y pulsa **Editar**, o pulsa **Crear nuevo**.
3. Completa los campos marcados con asterisco. Selecciona personas, grupos y lugares por nombre; participantes/territorios se marcan con casillas.
4. Pulsa **Guardar cambios**. Si faltan datos o hay una combinación inválida, el formulario explica qué corregir y conserva los valores introducidos.
5. En programas puedes **Guardar borrador** o **Publicar**. Publicar pide confirmación y lo muestra en la cartelera. Cancelar se hace eligiendo el estado Cancelado y guardando: conserva el historial.

Los campos privados se agrupan en **Información privada (opcional)** y no pasan a la consulta pública. No poner teléfonos, domicilios o claves en notas públicas. Las pantallas del panel no se imprimen.

**Volver a la lista** no guarda: avisa si hay cambios pendientes. Volver a editar recarga los datos actuales. Si otro editor modificó el registro abierto, se rechaza el guardado y se pide abrirlo nuevamente para evitar sobrescribir su trabajo. También hay aviso al recargar o cerrar con cambios pendientes; no sustituye guardar antes de salir.

## Tareas incluidas

| Área | Tareas |
| --- | --- |
| Predicación | Salidas/conductores, turnos de exhibidores |
| Reuniones | Reuniones, partes ordenadas, personas asignadas a partes, audio/video/acomodadores |
| Personas y grupos | Personas, grupos, integrantes y pertenencias activas/inactivas |
| Organización | Limpieza, precursores, responsabilidades |
| Territorios y lugares | Lugares, territorios, puntos de manzana, trabajo territorial, No llegar |

Son 17 tareas. La lista incluye registros antiguos y borradores, paginados de 50 en 50. Los botones de creación/edición aparecen según permisos; un catálogo puede estar disponible solo para consultar. No hay eliminación desde el panel.

Para reuniones: crear primero la reunión; después sus partes; después las personas asignadas y el apoyo. Los selectores de partes incluyen la reunión para distinguir programas. Para grupos: crear el grupo y añadir integrantes. Para predicación: preparar personas/lugares/territorios antes de crear el programa.

Las cuentas, su vinculación a fichas, los permisos y la edición/importación avanzada de polígonos GeoJSON quedan en **Configuración avanzada** (Django Admin). No se creó un editor cartográfico ni un sistema distinto de autenticación. La ficha básica de personas, sus contactos y su activación sí se gestionan desde el panel.

## Cómo se mantiene

## Reutilizar el programa anterior

En Reuniones y Salidas aparece **Usar como base** cuando la cuenta puede crear ese programa. En reuniones exige también lectura/creación de partes. El primer programa se prepara una vez; los siguientes pueden partir de él.

Completar una fecha distinta y revisar los textos heredados. En reuniones se copian el orden, las secciones, los títulos y el texto de las partes, dentro de una transacción. No se copian personas asignadas ni apoyo; se completan en el nuevo programa. No se cambia el anterior.

En salidas el formulario conserva hora, modalidad, lugar, territorios y notas públicas como punto de partida; conductor, auxiliar, contactos y acceso privado se limpian para completarlos explícitamente. En reuniones el acceso virtual también se limpia. El programa nuevo debe empezar en Borrador y, si es reunión, mantener el tipo de la base. Publicar solo después de revisar el nuevo programa.

Los textos anteriores no son temas confirmados para la semana siguiente: deben actualizarse. Las partes/asignaciones se editan por las tareas existentes del panel; el editor integrado de un programa completo y los cambios concretos de formato todavía no están definidos. La reutilización no importa datos del sitio antiguo.

Verificación ampliada: 73 pruebas PostgreSQL aprobadas, TypeScript/Vite y flujo Chromium con respuestas artificiales. Se verificó conservación del original, estructura reutilizada, borrador, nueva fecha, tipo y permisos, y ausencia de traslado automático de asignaciones/acceso privado.

## Cómo se mantiene

- `backend/config/panel.py`: lista explícita de tareas/campos y endpoints de lectura/escritura. No permite escoger cualquier modelo o campo del sistema.
- Formularios Django y `Model.clean` conservan validaciones. Trabajo territorial usa `predicacion/forms.py`, compartido con Admin, para validar las manzanas.
- React genera los controles a partir de esos campos; no reproduce reglas de negocio.
- Cada petición comprueba sesión, personal y permisos view/add/change, incluidos catálogos relacionados; POST/PUT exigen CSRF. Los datos administrativos se entregan con no-store. Se registra el autor en el historial estándar de Django Admin.
- Las versiones de edición son huellas de los campos: actualización con If-Match; conflicto devuelve 409. No son tokens de autenticación.

## Verificación realizada

68/68 pruebas PostgreSQL aprobadas; incluye crear y editar las 17 tareas, permisos, CSRF, campos prohibidos, protección del vínculo de cuentas, privacidad pública y conflicto entre editores. Sin cambios de migraciones.

TypeScript, Vite y calendario aprobados. Chromium contra una base PostgreSQL independiente: error de lugar requerido, creación de borrador, publicación explícita, edición persistente, contactos privados conservados y excluidos de API pública, creación de personas y selección persistente de participantes de exhibidores. Móvil 390 px sin desbordamiento; capturas de formulario/lista revisadas. Navegación entre tareas y al inicio comprobada. La base artificial y sus credenciales se retiraron al terminar.

Pendiente: probar la comodidad de los pasos con quienes hoy trabajan en Excel y ajustar etiquetas/orden según su uso. No afirmar que esa validación humana ya ocurrió. Sigue pendiente producción, datos reales y respaldo externo operativo.
