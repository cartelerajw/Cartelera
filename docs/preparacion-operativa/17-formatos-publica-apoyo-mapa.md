# Reunión Pública, Audio–Video y cartografía — 21/11/2026

Se implementó el formato específico solicitado mediante ejemplos e imágenes del propietario, manteniendo modelos, editores, permisos de escritura y datos operativos. Los nombres y credenciales reales del ejemplo **no se incorporaron al código ni a los fixtures**.

## Reunión Pública

La consulta y vista previa muestran fecha como encabezado y ocho filas: Zoom, Presidente, Canción, Discurso, Orador, Congregación, Conductor y Lector. Se omiten en esa tarjeta el título genérico, horas calculadas, fin previsto, duraciones, notas y el bloque de apoyo. Los estados borrador/cancelado se siguen identificando cuando corresponde; no se elimina información ni se retira un programa al cambiar su presentación.

Los campos se proyectan desde los modelos existentes: asignaciones con roles explícitos Presidente/Orador/Conductor/Lector, actividad Canción, sección Discurso público y actividad informativa de Congregación. No se resuelven identidades desde texto, no se crean personas y no se modifican asignaciones. Si falta el dato correspondiente, aparece Pendiente; no se utiliza un nombre del ejemplo como valor por defecto.

Congregación puede conservarse con la estructura existente de Parte informativa, título «Congregación» y texto con el nombre correspondiente. El contenido adicional del programa sigue disponible en el editor/modelo aunque no forme parte del resumen público pedido. No se introdujo un formulario genérico nuevo ni una migración.

## Zoom público: decisión expresa del propietario

El propietario respondió **«Hacer Zoom público»** a la consulta específica de política. Se publica únicamente la proyección `zoom_publico` de Reunión Pública: enlace, ID de reunión y contraseña visible cuando están informados como un acceso Zoom válido.

- Solo HTTPS y hosts `zoom.us` o sus subdominios, con ruta de reunión numérica; se rechazan URLs con credenciales de autoridad, otros hosts o puertos no admitidos.
- Se conserva el parámetro de acceso `pwd` y se descartan otros parámetros/fragmentos, evitando publicar datos ajenos añadidos a una URL.
- La contraseña visible se busca únicamente en la misma línea del enlace Zoom, con etiqueta Contraseña/Clave/Password. No se extraen contraseñas de otras líneas privadas. Un enlace con `pwd` continúa permitiendo entrar aunque no haya contraseña textual junto al enlace.
- No se publica el campo `acceso_virtual` completo ni otras notas que contenga. Entre semana/especial mantienen su restricción; sus respuestas tienen `zoom_publico = null`.
- Los borradores siguen excluidos de la consulta pública y la edición del campo completo conserva el permiso específico. Se actualizaron los avisos de React, panel y Django Admin para no afirmar incorrectamente que el Zoom de Pública es privado.
- No se cambiaron las reglas de teléfonos, restricciones de visita, contactos ni demás datos privados.

No hay enlaces, ID o contraseñas Zoom reales en esta documentación o en las pruebas. La decisión y trazabilidad se registraron en evidencia privada sin copiar esos secretos al repositorio.

## Audio · Video · Acomodadores

Se utiliza una tarjeta independiente con fecha, tipo de reunión y siete funciones: Audio, Video, Mic 1, Mic 2, Plataforma, Acomodador entrada y Acomodador auditorio. Los nombres se obtienen de Apoyo/Persona existentes, no de una lista fija en React.

La primera reunión no cancelada con fecha desde el día actual se identifica como Siguiente reunión; las demás mantienen su propia fecha. Fin de semana corresponde a Pública. La etiqueta no aparece automáticamente en reuniones canceladas y no se altera su estado. La tarjeta usa una cuadrícula adaptable, sin mostrar temas, partes u horarios del programa general.

## Mapa: causa y corrección

El entorno ficticio que abría el lanzador tenía **dos polígonos sintéticos y cero manzanas con coordenadas**. No contenía la cartografía pública de la congregación. Se completó únicamente ese entorno con las fuentes públicas locales ya archivadas, mediante `importar_territorios` e `importar_manzanas`:

- 56 territorios y 255 puntos de manzana, sin contactos, teléfonos, nombres ni historial real.
- Los territorios sintéticos anteriores se conservaron inactivos para que no amplíen la región al área de coordenadas de prueba; no se eliminaron sus referencias.
- Las manzanas ahora se muestran también sin selección previa. Los puntos son pequeños en vista general y mayores al seleccionar un territorio, con etiqueta al consultar.
- Nuevo control Mostrar manzanas, activado inicialmente; ocultarlas conserva los polígonos. Seleccionar un territorio concentra los puntos en ese territorio.
- Se mantiene el límite regional derivado de las geometrías y la pantalla de mapa con header/controles superpuestos. Si falla el proveedor de calles, polígonos y puntos siguen visibles; no se cambiaron proveedores para eludir restricciones.

Las manzanas disponibles son **puntos**, no límites poligonales de calles/manzanas; no se inventaron geometrías. Los avisos de calidad geográfica previamente documentados siguen pendientes de revisión competente.

## Entorno y pruebas

Entorno local actualizado: **http://127.0.0.8:18008/**, base ficticia `cartelera_rotacion_ficticia_20261121`. Se preparó una demostración del domingo 22 con personas, tema, congregación y Zoom **ficticios**. Se conservaron preimágenes de los fixtures publicados que pasaron a borrador para facilitar la consulta del ejemplo; los fixtures cancelados siguen identificados como tales. No es una carga operativa ni una sesión de aceptación humana.

| Verificación | Resultado |
|---|---|
| Suite completa tras cambiar proyección pública y formularios | 192 pruebas aprobadas |
| Regresión posterior de Zoom/privacidad/panel, incluyendo clave privada en otra línea | 36 pruebas aprobadas; cobertura parcialmente incluida en la anterior, no sumar como 228 casos distintos |
| Nuevas pruebas frontend de proyección de Pública/apoyo | 2 aprobadas |
| Formularios frontend existentes | 27 aprobadas |
| TypeScript/Vite | Aprobados; aviso de bundle >500 kB conservado |
| Navegador | 15 comprobaciones finales aprobadas en escritorio/móvil: ocho filas, Zoom anónimo ficticio, siete funciones, 56 polígonos, 255 puntos, ocultar/mostrar, selección y tamaños móviles |
| Fondo de calles | Fallo 403 simulado; geometrías y puntos permanecen disponibles, sin descargar teselas masivamente |
| Datos operativos | 33 tablas idénticas a la postimagen de las seis correcciones autorizadas; cero escrituras nuevas |

Se renderizaron y revisaron capturas de Pública, apoyo y mapa en escritorio y móvil. Los primeros intentos del corredor se ajustaron para seleccionar la fecha correcta entre fixtures cancelados, comparar el texto transformado por CSS y esperar la reconstrucción completa de capas Leaflet antes de contar elementos; no se confundieron esos casos con pérdida de datos.

Pruebas versionadas: `backend/reuniones/test_zoom_publico.py`, `frontend/tests/programa-publica.mjs` y `frontend/tests/formatos-publicos.js`. Esta última exige la demo ficticia de `.8`, hace solo lecturas y simula el fallo externo. Evidencias, capturas y preparación privada en `datos-locales/preparacion-operativa-20261119/formatos-publicos-20261121/`.

El lanzador local se conserva y el sitio queda encendido. No se modificaron operativa, UAT ni `.6`; no se hizo push o despliegue. Las otras imágenes recibidas sirven como referencias adicionales; no se aplicaron sus nombres, listas, correcciones o rotaciones como cargas de datos reales.

## Pendiente para utilizar el ejemplo real

El formato y la política Zoom están implementados. Cargar el programa real del 22 y sus siete apoyos requiere autorización concreta de datos y verificar las identidades por ID, especialmente los homónimos y el orador visitante. No se creó una Persona para resolver el nombre de un visitante ni se importaron las listas de las capturas. Las correcciones ortográficas ya aprobadas del catálogo se mantienen, sin sustituirlas por las grafías antiguas de las imágenes.
