# Primera carga local desde la cartelera pública — 16/10/2026

El usuario autorizó comenzar a completar la aplicación con las fuentes del sitio público. Esta autorización sustituye la restricción anterior de no importar información real para esta carga local; no autoriza despliegue ni publicación de programas.

## Resultado

| Conjunto | Cargado | Tratamiento |
|---|---:|---|
| Territorios | 56 | Límites y colores de la capa KML pública. |
| Manzanas | 255 | Puntos relacionados por territorio + etiqueta, sin contactos. |
| Personas | 78 | Nombres de la lista pública de grupos; sin cuentas ni contactos. |
| Grupos | 5 | Superintendentes, auxiliares y composición explícita. |
| Pertenencias | 78 | Instantánea de la lista, sin inventar fechas históricas. |
| Vida y Ministerio | 8 | Borradores de 2026, nunca publicados automáticamente. |
| Actividades | 98 | Texto, orden y secciones conservados, incluida referencia semanal. |
| Puestos con persona | 49 | Coincidencia exacta con el catálogo, sin aproximaciones. |
| Puestos pendientes | 69 | Nombres originales conservados en informe privado para conciliación. |

### Continuación: Reunión Pública

Se añadieron tres borradores para el 11, 18 y 25 de octubre de 2026, a las 10:00 confirmadas. Se conservan presidente, canción, tema del discurso, congregación del orador y conductor/lector. El bloque de estudio permanece sin clasificar y sin tema inventado; canciones genéricas «Canción» siguen incompletas para revisión. No se asignaron duraciones no documentadas.

Resultado adicional: 12 actividades, seis puestos asignados por coincidencia exacta y seis pendientes; tres accesos virtuales excluidos. Totales de reuniones: **11 borradores, 110 actividades, 55 puestos asignados y 75 pendientes**. Cero reuniones publicadas automáticamente. Script y procedencia privados registrados; simulación, transacción, repetición y conciliación ORM comprobadas.

El usuario confirmó el año 2026 y que el 10/11 es martes por una reunión excepcional. El encabezado antiguo decía viernes: se conserva el original en la fuente privada y se carga la fecha confirmada. Se mantiene el tipo Vida y Ministerio; cambiar de día no transforma el programa en otro tipo.

El usuario confirmó posteriormente **19:30 entre semana** y **10:00 para fines de semana**. Los ocho borradores de Vida y Ministerio, incluido el martes excepcional 10/11, se actualizaron a 19:30 y se retiró la nota provisional de hora desconocida. Los nuevos programas del editor ofrecen esos horarios editables por defecto. Reunión Pública sigue pendiente de importación; al cargarla corresponde 10:00 salvo excepción confirmada. No se modificó el esquema.

No se inventaron duraciones, canciones, roles ni cantidades obligatorias. Duraciones expresadas en segundos o bloques compuestos permanecen sin duración estructurada. Los tipos inequívocos de canción, lectura y estudio se identificaron; los demás permanecen sin clasificar para revisión. No se dividieron artificialmente bloques compuestos de apertura y cierre.

## Procedencia y protección

### Continuación: Apoyo de reuniones

Descargado de nuevo el CSV S14. Se vincularon **20 apoyos** de cinco reuniones existentes por fecha, tipo y persona exactos. Se conservaron las siete funciones de la fuente. Los programas siguen en borrador; no se modificó el indicador de imágenes a partir de celdas vacías.

Quedaron 55 filas sin reunión histórica cargada, una fecha con día mal escrito («domimgo») y 15 asignaciones sin identidad exacta. Las 71 incidencias y la fuente íntegra se conservan en el informe privado. No se crearon reuniones vacías para aparentar una migración completa. Simulación, transacción, repetición y conciliación ORM comprobadas, sin publicación ni personas nuevas.

### Continuación: Limpieza y listas de organización

Cargadas cinco semanas de limpieza para los grupos 1–5, desde el 05/10 al 08/11/2026 según los periodos explícitos de cada grupo, en borrador. No se cambiaron los responsables del catálogo de grupos utilizando esta fuente.

Cargadas 18 responsabilidades activas por identidad exacta. El título conserva la función y el rol de columna (Titular/Auxiliar/Supervisor); no se creó otro esquema ni se perdió la distinción. Once asignaciones pendientes se conservan en el informe privado.

El usuario confirmó vigente la lista de precursores. Se cargaron diez precursores regulares activos y quedaron seis nombres pendientes, conservando **01/09/2021** como fecha de referencia original. La confirmación actual de vigencia se registra en el informe de procedencia, sin inventar fecha de inicio. Responsabilidades y precursores resueltos aparecen en la consulta pública.

Simulación, aplicación transaccional, repetición sin duplicados y conciliación ORM/API comprobadas. No se crearon personas/cuentas nuevas ni contactos. Los 17 nombres pendientes no se fusionaron por aproximación.

### Continuación: Predicación

**Aclaración posterior aplicada:** el usuario confirmó que «virtual» y «telefónica» son lo mismo. Las 16 salidas originalmente virtuales se convirtieron a **telefónicas** mediante migración, sin modificar estado ni asignaciones. Actualmente hay 16 telefónicas y nueve presenciales, todas en borrador. La referencia histórica a virtual en los párrafos siguientes describe la fuente antes de esa aclaración; ya no existe como opción separada en la aplicación. Los accesos Zoom no se importaron y no se generaron listas de teléfonos. El acceso a números conserva los requisitos de conductor asignado/día/publicación/territorios.

Se descargó nuevamente S01: 26 filas, de las cuales se cargaron **25 borradores** con fecha y hora de la fuente: 16 virtuales por referencia a Zoom y nueve presenciales. Una fila sin lugar/modalidad quedó pendiente. Se resolvieron nueve conductores por nombre exacto y 16 quedaron sin asignar. Hay 25 relaciones con territorios existentes; «Zona 3» requiere correspondencia y no se transformó automáticamente.

La columna A aporta la fecha. La columna C se interpreta como hora y se comprobó su concordancia con HH:MM visible; fechas internas distintas de esa celda se registran como incidencia, sin usarlas para cambiar el día de la salida. Fuente, filas, IDs y SHA-256 en el informe privado. Simulación, transacción, repetición sin duplicados y conciliación ORM realizadas.

No se importaron direcciones/lugares, teléfonos ni accesos virtuales. Los nueve lugares presenciales deben asignarse tras revisión privada. No se convirtieron salidas virtuales en telefónicas por suposición y no se infirió trabajo territorial de lo programado. Todo permanece sin publicar.

- Origen: https://puntagorda.github.io/cartelera/ y las publicaciones enlazadas desde sus páginas.
- Copia PostgreSQL previa a la primera escritura, con catálogo pg_restore comprobado, en `datos-locales/copias/`.
- Originales, extracciones, hashes SHA-256, conversiones, scripts de la carga e informes con IDs/filas están en `datos-locales/carga-publica-2026-10-16/` y scripts asociados en `datos-locales/`; ignorados por Git.
- Las fuentes originales pueden contener accesos privados aunque estén publicadas: no adjuntarlas a documentación pública ni subirlas al repositorio.
- Ocho filas de acceso virtual excluidas. No se cargaron teléfonos, direcciones, restricciones ni documentos privados.
- No se crearon cuentas, ni se vincularon personas a la cuenta Administrador.
- No se sustituyó la fuente del sitio antiguo ni se configuró sincronización automática.

## Repetición y comprobaciones

`importar_territorios` conserva su simulación por defecto. Se añadió `importar_manzanas` con simulación, validación completa, transacción y rechazo de coordenadas distintas a registros existentes. Ambos comandos se comprobaron después de aplicar: cero nuevos al repetir.

Las cargas de grupos y programas usan informes privados de procedencia, comprueban catálogos vacíos para la primera aplicación y reconocen los IDs ya importados para evitar duplicación. No son un conciliador general: una fuente o registro modificado requiere revisión. No repetir sobre otros datos sin revisar los scripts y sus informes.

Suite PostgreSQL: 92 pruebas aprobadas, incluidas simulación, repetición, conflictos, duplicados, coordenadas inválidas y rechazo sin carga parcial. API y Chromium comprobaron 56 polígonos y cinco grupos, sin edición visible para visitantes. Conciliación de borradores/puestos y ausencia de contactos/accesos realizada desde Django.

## Pendientes

Se preparó una conciliación privada de 123 apariciones con 70 nombres fuente: 36 variantes de escritura y 34 casos para revisión adicional. Los informes `conciliacion-nombres.md`, `conciliacion-variantes-escritura.md` y JSON con fuentes/apariciones están en la carpeta privada de carga. No se aplicó ninguna equivalencia; no fusionar personas por similitud ni asumir que todas las apariciones de un nombre pertenecen a la misma persona.

1. Conciliar los 75 puestos pendientes de ambas clases de reuniones sin fusionar alias u homónimos por aproximación.
2. Revisar tipos y bloques compuestos de actividades en los ocho borradores; las duraciones desconocidas siguen pendientes.
3. Completar incidencias de predicación, las 17 correspondencias pendientes de organización y las 71 incidencias de apoyo. Las tablas públicas disponibles se conservaron; no se afirma que estén completamente migradas.
4. Comprobar documentos/archivos históricos adicionales con los responsables. Esta primera carga es una instantánea disponible, no una migración histórica completa.
5. Revisar y publicar los programas mediante los editores autorizados. No hubo publicación automática.

Región/dominio/Oracle y copias externas operativas continúan pendientes; no se realizó despliegue.
