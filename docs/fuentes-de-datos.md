# Fuentes de datos y diccionario observado

Relacionado: [inventario](inventario.md) y [migración](migracion.md). Fecha: 9 de octubre de 2026.

Actualización: varias fuentes se pudieron inspeccionar el 11 de octubre de 2026; consulta [el registro de Etapa 3](etapa-3-implementacion.md). Este diccionario conserva la evidencia del inventario original y no constituye un mapeo completo de importación.

## Cómo leer este documento

Los endpoints siguientes se obtuvieron del código, no de una exportación comprobada. “Campo consumido” describe cómo el navegador usa una posición; **no acredita el nombre real de la cabecera, su tipo ni que sea el único dato de la hoja**.

Las posiciones `[0]` empiezan en cero. A = 0, B = 1, etc. Se conserva la distinción entre valor bruto GViz `v` y formato visible `f`.

Los IDs `/d/e/2PACX-...` identifican publicaciones. Varios endpoints comparten una publicación, pero no puede afirmarse cuántos libros originales distintos existen ni derivar sus URLs de edición.

## Registro de fuentes operativas

| ID | Conjunto | Endpoint identificado | Formato | Evidencia fija |
|---|---|---|---|---|
| S01 | Salidas de predicación | [Fuente](https://docs.google.com/spreadsheets/d/1uTjpzxOZ5GNIKorAhHVzerRB4zbDhBvYIVtXF9T17-s/gviz/tq?tqx=out:json&sheet=json) | GViz; hoja json | [Código](https://github.com/puntagorda/cartelera/blob/e265b0c1ae93be4bd9646e7ae0e8b493a95dfcb1/predicacion.js) |
| S02 | Catálogo de lugares | [Fuente](https://docs.google.com/spreadsheets/d/1uTjpzxOZ5GNIKorAhHVzerRB4zbDhBvYIVtXF9T17-s/gviz/tq?tqx=out:json&sheet=lugares_json) | GViz; hoja lugares_json | [Código](https://github.com/puntagorda/cartelera/blob/e265b0c1ae93be4bd9646e7ae0e8b493a95dfcb1/predicacion.js) |
| S03 | Datos operativos de territorios | [Fuente](https://docs.google.com/spreadsheets/d/1uTjpzxOZ5GNIKorAhHVzerRB4zbDhBvYIVtXF9T17-s/gviz/tq?tqx=out:json&sheet=territorios) | GViz; hoja territorios | [Código](https://github.com/puntagorda/cartelera/blob/e265b0c1ae93be4bd9646e7ae0e8b493a95dfcb1/territorios/territory.js) |
| S04 | PDF de predicación | [Fuente](https://docs.google.com/spreadsheets/d/1uTjpzxOZ5GNIKorAhHVzerRB4zbDhBvYIVtXF9T17-s/export?exportFormat=pdf&format=pdf&portrait=true&gid=788148842&single=true) | PDF; gid 788148842 | [Código](https://github.com/puntagorda/cartelera/blob/e265b0c1ae93be4bd9646e7ae0e8b493a95dfcb1/predicacion.html) |
| S05 | Vida y Ministerio | [Fuente](https://docs.google.com/spreadsheets/d/184BIXu7VDAOyGTGEj1RvjyNE6MH05tmV_XLzQThUaoo/gviz/tq?gid=334102173&tqx=out:json) | GViz; gid 334102173 | [Código](https://github.com/puntagorda/cartelera/blob/e265b0c1ae93be4bd9646e7ae0e8b493a95dfcb1/vida-y-ministerio.html) |
| S06 | Reunión pública | [Fuente](https://docs.google.com/spreadsheets/d/e/2PACX-1vRmOX8-R_atSHpAXuTouDR0TvfI_N4bMsdrYvVnFWeFli0rWpfR5PpwmakytmuxokcCRhpFjn6HWm3w/pubhtml?gid=1568836904&single=true) | HTML publicado; gid 1568836904 | [Código](https://github.com/puntagorda/cartelera/blob/e265b0c1ae93be4bd9646e7ae0e8b493a95dfcb1/reunion-publica.html) |
| S07 | Limpieza | [Fuente](https://docs.google.com/spreadsheets/d/e/2PACX-1vTWCa-itRAVXV2xs9QLccTu3qjWqIktBxIhxL7tsrTZQNodoMicxkyHajgt7eswF-DPV22hKx7O5ob8/pubhtml?gid=0&single=true) | HTML publicado; gid 0 | [Código](https://github.com/puntagorda/cartelera/blob/e265b0c1ae93be4bd9646e7ae0e8b493a95dfcb1/limpieza.html) |
| S08 | Grupos de publicadores | [Fuente](https://docs.google.com/spreadsheets/d/e/2PACX-1vQovGDewyfzRnsAQbWFYWe1tQsYv8GmF1ryp96A0gkEnkburswMIk8u2XR7COWv0Vi2DeYvRGmoLHAy/pubhtml?gid=468825690&single=true) | HTML publicado; gid 468825690 | [Código](https://github.com/puntagorda/cartelera/blob/e265b0c1ae93be4bd9646e7ae0e8b493a95dfcb1/publicadores.html) |
| S09 | Precursores regulares | [Fuente](https://docs.google.com/spreadsheets/d/e/2PACX-1vQovGDewyfzRnsAQbWFYWe1tQsYv8GmF1ryp96A0gkEnkburswMIk8u2XR7COWv0Vi2DeYvRGmoLHAy/pubhtml?gid=1214975784&single=true) | HTML publicado; gid 1214975784 | [Código](https://github.com/puntagorda/cartelera/blob/e265b0c1ae93be4bd9646e7ae0e8b493a95dfcb1/precursores.html) |
| S10 | Responsabilidades | [Fuente](https://docs.google.com/spreadsheets/d/e/2PACX-1vQovGDewyfzRnsAQbWFYWe1tQsYv8GmF1ryp96A0gkEnkburswMIk8u2XR7COWv0Vi2DeYvRGmoLHAy/pubhtml?gid=48772690&single=true) | HTML publicado; gid 48772690 | [Código](https://github.com/puntagorda/cartelera/blob/e265b0c1ae93be4bd9646e7ae0e8b493a95dfcb1/responsabilidades.html) |
| S11 | Borrador para conductores | [Fuente](https://docs.google.com/spreadsheets/d/e/2PACX-1vRW-waKfmzuweWFvMRUVxteE2i2s6XWswx6L4aE_wWiV7uvSRWFWx1euE0_oK63n_Jps-4x0as3bvD9/pubhtml?gid=2078865990&single=true) | HTML publicado; gid 2078865990 | [Código](https://github.com/puntagorda/cartelera/blob/e265b0c1ae93be4bd9646e7ae0e8b493a95dfcb1/conductores.html) |
| S12 | Arreglos de exhibidores | [Fuente](https://docs.google.com/spreadsheets/d/e/2PACX-1vRW-waKfmzuweWFvMRUVxteE2i2s6XWswx6L4aE_wWiV7uvSRWFWx1euE0_oK63n_Jps-4x0as3bvD9/pubhtml?gid=1365517825&single=true) | HTML publicado; gid 1365517825 | [Código](https://github.com/puntagorda/cartelera/blob/e265b0c1ae93be4bd9646e7ae0e8b493a95dfcb1/exhibidores.html) |
| S13 | Datos de publicadores | [Fuente](https://spreadsheets.google.com/feeds/list/1nao8zPNoLtF4uvZjScex3CQlUV7Je6McBIEernhYa3g/10/public/values?alt=json) | Feed JSON legado; pestaña 10 | [Código](https://github.com/puntagorda/cartelera/blob/e265b0c1ae93be4bd9646e7ae0e8b493a95dfcb1/datos-publicadores.js) |
| S14 | Audio, video y acomodadores | [Fuente](https://docs.google.com/spreadsheets/d/1v0ZUvpB5vE0_e8QL7ZdxXJOsvr6RTrIjBZcjRjdh44E/export?format=csv&gid=96081337) | CSV; gid 96081337 | [Código](https://github.com/josecajusoljcs-source/cartelera/blob/0b5493a2ec8c3582097a70fa58daea94c9274a92/index.html) |

Estado común: contenido operativo no accesible mediante las herramientas de inspección. No se dispone de cantidades verificadas de personas, reuniones, turnos o registros históricos. S04 es una exportación derivada, no otra fuente de personas o asignaciones que deba importarse como registros duplicados.

## S01 — Salidas

Evidencia: [processData](https://github.com/puntagorda/cartelera/blob/e265b0c1ae93be4bd9646e7ae0e8b493a95dfcb1/predicacion.js#L174).

| Posición | Uso en el código | Tratamiento futuro |
|---|---|---|
| A / 0 | Fecha: `v` o `f`. | Fecha explícita, con año, validada contra la fuente. |
| C / 2 | Hora: `f` o `v`. | Hora local; conservar el formato fuente en el archivo original. |
| D / 3 | Lugar; un texto con “ID:” se interpreta como Zoom. | Revisar referencia a lugar y modalidad; no interpretar permanentemente texto libre. |
| E / 4 | Conductor. | Relacionar con la persona resuelta. |
| F / 5 | Auxiliar. | Relacionar con la persona resuelta; no inventar si está vacío. |
| G / 6 | Notas. | Conservar el contenido. |
| J / 9 | Territorios separados por comas. | Relacionar códigos de texto con los territorios. |

B, H, I y cualquier columna adicional no son consumidas por esta pantalla. Su significado y necesidad de migración están pendientes; no se descartan. No se observa lectura de un grupo específico por salida en estas posiciones.

La pantalla omite fechas anteriores a hoy. La migración aprobada debe leer todos los registros disponibles, sin aplicar ese filtro.

## S02 — Lugares

`findPlace` compara A / 0 y devuelve B / 1. La hoja se descarga, pero esa búsqueda no se utiliza en la generación actual de salidas. Se desconoce si las dos columnas son nombre/dirección, nombre/enlace u otra correspondencia.

Conservar el catálogo completo y compararlo con los 11 lugares geográficos, sin asumir que ambos contienen exactamente los mismos lugares.

## S03 — Territorios

Evidencia: [consulta del mapa](https://github.com/puntagorda/cartelera/blob/e265b0c1ae93be4bd9646e7ae0e8b493a95dfcb1/territorios/territory.js#L531) y [restricciones/enlaces de predicación](https://github.com/puntagorda/cartelera/blob/e265b0c1ae93be4bd9646e7ae0e8b493a95dfcb1/predicacion.js#L142).

| Posición | Uso identificado |
|---|---|
| A / 0 | Código del territorio. |
| B / 1 | “No llegar”: direcciones separadas por saltos de línea. |
| C / 2 | Fecha de trabajo; el mapa espera la representación GViz `Date(año,mes,día)`. |
| D / 3 | Terminado: acepta booleano verdadero o texto `TRUE`. |
| E / 4 | “Manzanas hechas”; todavía no se conoce si es listado, cantidad u otra representación. |
| F / 5 | Notas; se cargan, aunque su presentación está comentada en la ventana del mapa. |
| G / 6 | Enlace a “Teléfonos”; predicación virtual lo usa como destino. |
| DZ / 129 | Enlace a “Casa en casa”. |

No atribuir a las columnas no consumidas significados de grupo, campaña, fechas de inicio o inaccesibilidad. Es necesario revisar toda la hoja, incluida DZ, fórmulas y celdas históricas.

La fecha y “Terminado” no permiten reconstruir por sí solos un historial completo. Si una hoja contiene una sola situación por territorio, se migrará como situación conocida, sin inventar actividades anteriores ni atribuirla a una campaña no identificada.

## S04 — PDF

El enlace exporta la pestaña `gid=788148842` del mismo libro usado por S01–S03. No se ha leído su contenido ni comparado con `json`.

Debe revisarse si S04 contiene información adicional, si S11 es su borrador y si existen PDFs históricos independientes. Mantener la descarga del programa es una función requerida.

## S05 — Vida y Ministerio

Evidencia: [parser del programa](https://github.com/puntagorda/cartelera/blob/e265b0c1ae93be4bd9646e7ae0e8b493a95dfcb1/vida-y-ministerio.html#L783).

| Columna | Interpretación actual |
|---|---|
| A / 0 | Encabezado de fecha, ID de reunión, sección, parte, texto libre o línea con rol. |
| B / 1 | Rol, nombre o varias líneas de asignación. |
| C / 2 | Nombre, rol o varias líneas de asignación. |

Reglas detectadas:

- El encabezado de fecha comienza por un día de la semana. Sin año, utiliza el año actual del navegador.
- Las secciones se reconocen por Tesoros de la Biblia, Seamos mejores maestros y Nuestra vida cristiana.
- Se reconocen Presidente, Oración, Conductor, Estudiante, Ayudante y Lector en algunas líneas; las parejas B/C pueden contener otros roles.
- Las líneas sin título se incorporan a la parte anterior. Antes del primer encabezado, el parser ignora filas.
- Textos sin asignación se muestran como líneas simples; no deben descartarse por no corresponder a una persona.
- Duraciones, canciones y referencias pueden estar mezcladas en texto. No hay columnas independientes verificadas.
- El enlace virtual está fijado en el HTML. No se reproduce aquí su valor ni sus parámetros de acceso.

No usar el parser del navegador como especificación completa del importador: lee solo `v`, normaliza espacios y puede unir saltos de línea que la fuente original conserva. Revisar celdas combinadas, saltos, contenido no mostrado y año de cada programa.

## S06–S12 — Hojas incrustadas

Solo están comprobados sus enlaces, títulos y GID. No se conocen cabeceras ni tipos.

| Fuente | Qué debe revisarse en la exportación |
|---|---|
| S06 | Fecha/hora, discursos, oradores, procedencia, Atalaya, participantes, notas y excepciones que realmente estén presentes. |
| S07 | Periodos, grupos/personas asignados, tareas, notas e historial real. |
| S08 | Personas, grupos, responsables, composición y si hay fechas de cambio. |
| S09 | Nombres, condición de precursor y fechas/tipos/actividades si existen. |
| S10 | Responsabilidades, personas, vigencias y funciones simultáneas. |
| S11 | Contenido del borrador, estados, calendario y relación con S01/S04. |
| S12 | Fechas, horarios, puntos, participantes y reglas específicas de exhibidores. |

Estas listas son preguntas de revisión, no columnas confirmadas. Todas las fuentes permanecen en alcance.

## S13 — Datos de publicadores

Evidencia: [feed y redirección](https://github.com/puntagorda/cartelera/blob/e265b0c1ae93be4bd9646e7ae0e8b493a95dfcb1/datos-publicadores.js).

Consume `gsx$nombre.$t` y `gsx$url.$t`. Crea una correspondencia nombre–URL y busca el parámetro `nombre` de la URL de la página.

- Si hay coincidencia, redirige al destino.
- Dos filas con exactamente el mismo nombre se sobrescriben en el diccionario del navegador. La importación deberá detectarlas y conservar la evidencia, no repetir esa pérdida.
- El feed identifica la pestaña 10, no un GID comprobado.
- No se verificaron los destinos ni los datos que contienen.
- La interfaz no define autenticación propia. La política de acceso de cada destino se desconoce.

Preservar la función activa y recuperar la lista completa de enlaces. Determinar con el administrador qué datos de destino son operativos y qué historial está disponible antes de resolver su integración en Django. No inventar un módulo de informes o estadísticas sin conocer esos destinos.

## S14 — Apoyo para reuniones

Evidencia: [sitio externo en versión fija](https://github.com/josecajusoljcs-source/cartelera/blob/0b5493a2ec8c3582097a70fa58daea94c9274a92/index.html).

| Posición | Uso en el código |
|---|---|
| A / 0 | Fecha, en formato numérico o texto. |
| B / 1 | Video. |
| C / 2 | Audio. |
| D / 3 | Micrófono 1. |
| E / 4 | Micrófono 2. |
| F / 5 | Plataforma. |
| G / 6 | Acomodador entrada. |
| H / 7 | Acomodador auditorio. |
| I / 8 | Aviso “Usa imágenes”; verdadero si el texto normalizado es “si”. |

Se descarta la primera fila como cabecera. Se ocultan registros pasados en la consulta. El aviso “Usa imágenes” es una información actual que debe conservarse, sin requerir un modelo propio.

El código clasifica sábado/domingo escritos en texto como fin de semana. Una fecha numérica no aporta ese indicio. Relacionar S14 con una reunión por fecha exige comprobar coincidencia de tipos, horarios, cancelaciones y programas extraordinarios; no fusionar a ciegas.

## S15–S17 — Archivos geográficos

| ID | Fuente consumida | Copia disponible | Cantidad comprobada |
|---|---|---|---|
| S15 | [territories.kml](https://github.com/puntagorda/cartelera/blob/e265b0c1ae93be4bd9646e7ae0e8b493a95dfcb1/territorios/territories.kml) | [territories.json](https://github.com/puntagorda/cartelera/blob/e265b0c1ae93be4bd9646e7ae0e8b493a95dfcb1/territorios/territories.json) | 56 polígonos. |
| S16 | [lugares/doc.kml](https://github.com/puntagorda/cartelera/blob/e265b0c1ae93be4bd9646e7ae0e8b493a95dfcb1/territorios/lugares/doc.kml) | [lugares/doc.json](https://github.com/puntagorda/cartelera/blob/e265b0c1ae93be4bd9646e7ae0e8b493a95dfcb1/territorios/lugares/doc.json) | 11 puntos. |
| S17 | [manzanas/doc.kml](https://github.com/puntagorda/cartelera/blob/e265b0c1ae93be4bd9646e7ae0e8b493a95dfcb1/territorios/manzanas/doc.kml) | [manzanas/doc.json](https://github.com/puntagorda/cartelera/blob/e265b0c1ae93be4bd9646e7ae0e8b493a95dfcb1/territorios/manzanas/doc.json) | 255 puntos. |

Los GeoJSON son `FeatureCollection`. Coordenadas en orden longitud, latitud; no intercambiarlas.

- S15: `name`, colores, opacidades, anchura de trazo y referencia de estilo. `name` es texto; “Aislado” no es un número.
- S16: `name`, `description`, propiedades de hogar/dirección cuando están presentes, iconos y estilo. No copiar datos personales de los puntos a documentación pública.
- S17: `name` y descripción `Territorio …`, iconos y estilo. Es una capa de puntos, no límites de manzanas. Conservar la ubicación de cada punto; no construir polígonos inexistentes.
- Los formatos coinciden en nombres y geometrías tras normalizar el vértice inicial de los anillos. Importar una sola representación de cada conjunto.

## S18 — Recursos y dependencias

En `images/` hay nueve fotografías de tarjetas: predicación, territorios, reunión entre semana, reunión pública, audio/video, limpieza, publicadores, precursores y responsabilidades. También hay SVG, imágenes auxiliares e iconos de las capas geográficas.

Conservar los originales disponibles y revisar cuáles se utilizan. El PDF de predicación es una exportación de Sheets; no se observa un archivo de programa almacenado en el repositorio.

jQuery, geoXML3, ZipFile, MapLabel, ProjectedOverlay, Google Fonts y la API de Google Maps son dependencias o recursos de presentación, no datos que se deban importar en PostgreSQL. Su presencia no obliga a mantenerlas en la nueva aplicación. No se copian la clave de mapas ni enlaces con parámetros de acceso a la documentación.

## Evidencia pendiente de recuperar

- Exportaciones de los libros originales, con sus pestañas relevantes, fechas y responsables.
- Contenido bruto y visible de las celdas, fórmulas y formatos relevantes.
- Pestañas ocultas, archivadas, libros de años anteriores y PDFs/documentos históricos disponibles.
- Destinos de S13 y documentos de teléfonos/casa en casa.
- Cantidades por fuente y periodo, duplicados, vacíos, referencias y discrepancias.
- Funcionamiento de los enlaces en la aplicación desplegada.

No convertir “no accesible desde las herramientas” en “sin datos” ni “fuera de uso”.

