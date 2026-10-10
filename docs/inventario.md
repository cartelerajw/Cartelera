# Etapa 1 — Inventario de la Cartelera Digital

Fecha de revisión: 9 de octubre de 2026. Estado: resultados de Etapa 1 aprobados por el usuario; Etapa 2 autorizada. Las fuentes no inspeccionadas siguen pendientes.

## Alcance y decisiones confirmadas

El objetivo de esta etapa es identificar las funciones actuales, sus fuentes y la información que deberá migrarse. No se implementan módulos, importadores ni infraestructura y no se modifica la aplicación existente.

El usuario aprobó Django + DRF, React + TypeScript + Vite y PostgreSQL en un único repositorio. Reforzó la prioridad de simplicidad, Django Admin para operaciones convencionales, permisos del servidor y ausencia de funciones adicionales sin justificación.

Durante esta etapa confirmó:

- Se utilizan **Borrador para conductores**, **Arreglos de exhibidores** y **Datos de publicadores**, aunque no aparezcan en el inicio.
- Debe conservarse **todo el historial disponible**, además de los datos vigentes y programas futuros. Ocultar registros anteriores en la pantalla actual no autoriza a descartarlos.

Documentos relacionados: [fuentes y campos](fuentes-de-datos.md), [migración y comprobaciones](migracion.md).

## Evidencia y límites

Se revisó el repositorio principal en el commit `e265b0c1ae93be4bd9646e7ae0e8b493a95dfcb1` (24 de marzo de 2026) y el repositorio de apoyo en `0b5493a2ec8c3582097a70fa58daea94c9274a92` (22 de marzo de 2026). Los enlaces de evidencia de estos documentos apuntan a esas versiones fijas.

Se pudieron leer los archivos fuente y los archivos KML/GeoJSON. El acceso al sitio principal, al sitio de apoyo y a las fuentes de Google falló en las herramientas disponibles. El cliente HTTP del entorno tampoco pudo conectarse al proxy configurado. Estos fallos **no prueban que el sitio o las hojas estén caídos o que sus permisos sean incorrectos**.

Por ello:

- **Verificado en archivo**: comportamiento definido en el código y contenido geográfico disponible.
- **Confirmado por el usuario**: uso de las tres funciones auxiliares y conservación completa del historial.
- **Pendiente de datos**: contenido real, cabeceras, cantidades, vigencia, fórmulas y archivos históricos de las hojas.
- **Pendiente de navegador**: funcionamiento efectivo del sitio desplegado y coincidencia con los commits revisados.

No se afirma haber ejecutado los flujos en un navegador ni haber validado los registros operativos de las hojas. El inventario documental está terminado dentro de ese límite; la validación completa de las fuentes operativas sigue pendiente.

## Funcionalidades identificadas

| ID | Función y evidencia | Información que conservar | Observaciones |
|---|---|---|---|
| F01 | [Inicio](https://github.com/puntagorda/cartelera/blob/e265b0c1ae93be4bd9646e7ae0e8b493a95dfcb1/index.html) | Secciones, títulos, enlaces, orden y recursos visuales actuales. | Nueve tarjetas; una conduce al sitio externo de apoyo. |
| F02 | [Salidas de predicación](https://github.com/puntagorda/cartelera/blob/e265b0c1ae93be4bd9646e7ae0e8b493a95dfcb1/predicacion.js#L174) | Fecha, hora, lugar o acceso virtual, conductor, auxiliar, notas y territorios. | Agrupa por día y oculta fechas pasadas. Personas y territorios son textos. |
| F03 | [PDF de predicación](https://github.com/puntagorda/cartelera/blob/e265b0c1ae93be4bd9646e7ae0e8b493a95dfcb1/predicacion.html) | Capacidad de descargar un programa y PDFs históricos disponibles. | Exportación de otra pestaña del mismo libro; equivalencia con S01 no comprobada. |
| F04 | [Vida y Ministerio](https://github.com/puntagorda/cartelera/blob/e265b0c1ae93be4bd9646e7ae0e8b493a95dfcb1/vida-y-ministerio.html#L783) | Fecha, título, orden, introducción, secciones, partes, referencias y asignaciones. | Consume tres columnas; detecta participantes y secciones por textos. |
| F05 | [Consulta de reuniones](https://github.com/puntagorda/cartelera/blob/e265b0c1ae93be4bd9646e7ae0e8b493a95dfcb1/vida-y-ministerio.html#L1020) | Mes/año, hoy, semana, siguiente reunión, más semanas, letra grande y contraste. | “Semana” significa hoy y seis días siguientes; “Hoy” puede mostrar la siguiente reunión. No muestra el historial aunque lo cargue. |
| F06 | [Reunión pública](https://github.com/puntagorda/cartelera/blob/e265b0c1ae93be4bd9646e7ae0e8b493a95dfcb1/reunion-publica.html) | Programa completo de la hoja, incluidos discursos y Atalaya si están presentes. | El HTML solo incrusta S06; el esquema de la hoja no se conoce. |
| F07 | [Apoyo para reuniones](https://github.com/josecajusoljcs-source/cartelera/blob/0b5493a2ec8c3582097a70fa58daea94c9274a92/index.html) | Audio, video, micrófonos 1/2, plataforma, acomodadores de entrada/auditorio y aviso “Usa imágenes”. | Sitio externo activo en la navegación; CSV de nueve columnas consumidas. |
| F08 | [Mapa](https://github.com/puntagorda/cartelera/blob/e265b0c1ae93be4bd9646e7ae0e8b493a95dfcb1/territorios/territory.js#L748) | Límites, códigos, colores, selección por URL, lugares, manzanas y acceso a documentos. | Usa Google Maps y KML; revisar funcionamiento real de los modos y leyendas. |
| F09 | [Situación de territorios](https://github.com/puntagorda/cartelera/blob/e265b0c1ae93be4bd9646e7ae0e8b493a95dfcb1/territorios/territory.js#L531) | Fecha de trabajo, indicador de terminado, manzanas hechas, notas y enlaces. | No demuestra que exista un historial completo ni campañas con identidad propia. |
| F10 | [Direcciones “No llegar”](https://github.com/puntagorda/cartelera/blob/e265b0c1ae93be4bd9646e7ae0e8b493a95dfcb1/predicacion.js#L24) | Direcciones por territorio y enlaces a mapas. | Lista de texto separada por saltos de línea; no contiene vigencia explícita en el consumidor. Visibilidad futura pendiente. |
| F11 | [Limpieza](https://github.com/puntagorda/cartelera/blob/e265b0c1ae93be4bd9646e7ae0e8b493a95dfcb1/limpieza.html) | Todo el programa y sus periodos históricos disponibles. | S07 incrustada. No se pueden afirmar todavía tareas, columnas o responsables concretos. |
| F12 | [Grupos](https://github.com/puntagorda/cartelera/blob/e265b0c1ae93be4bd9646e7ae0e8b493a95dfcb1/publicadores.html) | Personas, grupos, funciones y composición histórica disponible. | S08 incrustada. El nombre de la página no acredita por sí solo fechas de pertenencia. |
| F13 | [Precursores](https://github.com/puntagorda/cartelera/blob/e265b0c1ae93be4bd9646e7ae0e8b493a95dfcb1/precursores.html) | Lista, tipos, periodos y demás información operativa presente en S09. | No asumir que hay fechas o actividades sin leer la hoja. |
| F14 | [Responsabilidades](https://github.com/puntagorda/cartelera/blob/e265b0c1ae93be4bd9646e7ae0e8b493a95dfcb1/responsabilidades.html) | Tareas, personas y vigencias disponibles en S10. | Esquema pendiente. |
| F15 | [Borrador para conductores](https://github.com/puntagorda/cartelera/blob/e265b0c1ae93be4bd9646e7ae0e8b493a95dfcb1/conductores.html) | Todo el contenido de S11 y su relación con el programa final. | Uso confirmado. No confundir automáticamente borrador con programa publicado. |
| F16 | [Arreglos de exhibidores](https://github.com/puntagorda/cartelera/blob/e265b0c1ae93be4bd9646e7ae0e8b493a95dfcb1/exhibidores.html) | Turnos, lugares, personas y notas que contenga S12, con historial. | Uso confirmado. No crear otro modelo antes de conocer sus reglas. |
| F17 | [Datos de publicadores](https://github.com/puntagorda/cartelera/blob/e265b0c1ae93be4bd9646e7ae0e8b493a95dfcb1/datos-publicadores.js#L11) | Relación nombre–URL, acceso personalizado y datos históricos de destino disponibles. | Uso confirmado. Con `?nombre=...` redirige a una URL del feed S13; sin coincidencia no hay alternativa definida. Contenido de los destinos desconocido. |

## Fuentes geográficas comprobadas

Las cifras describen los archivos del commit revisado, no registros vigentes de la congregación.

| Conjunto | KML | GeoJSON | Resultado |
|---|---|---|---|
| Territorios | 56 elementos | 56 polígonos | Códigos únicos, ninguno vacío. Incluye el código textual “Aislado”. |
| Lugares | 11 elementos | 11 puntos | Nombres y coordenadas coinciden en ambos formatos. Contiene datos de hogares/direcciones. |
| Capa de manzanas | 255 elementos | 255 puntos | Nombres y coordenadas coinciden. Descripción “Territorio …” en los 255 puntos. |

Comprobaciones adicionales:

- Los 56 polígonos tienen anillos cerrados y coordenadas dentro de rangos de longitud/latitud.
- En 44 polígonos la secuencia de coordenadas coincide directamente. En los otros 12 cambia el vértice inicial: al rotar el anillo las 56 secuencias coinciden. No se observó una diferencia de límites en esta comparación.
- No se verificó topología avanzada: intersecciones, solapamientos, cobertura ni pertenencia espacial de cada punto.
- La capa de manzanas tiene 110 etiquetas distintas. A, B, C, D y E se repiten entre territorios.
- La pareja **territorio + etiqueta** es única para los 255 puntos; las referencias corresponden a polígonos existentes y abarcan 51 territorios.
- No hay coordenadas de puntos exactamente repetidas en la capa de manzanas.
- Cinco territorios carecen de puntos de manzana en estos archivos. Eso no demuestra que no tengan manzanas; debe revisarlo quien administra los territorios.

Conclusión: usar códigos de territorio de texto y, si se confirma el significado de la capa, identificar una manzana por territorio y etiqueta. La repetición global de letras no debe eliminarse como si fuera un duplicado.

## Hallazgos técnicos que afectan la migración

| Hallazgo verificable en código | Consecuencia |
|---|---|
| Fechas sin año se interpretan con el año del navegador en Vida y Ministerio y apoyo técnico. | El año histórico debe recuperarse de la fuente; no usar el año de importación. |
| Predicación convierte fechas locales a ISO para agrupar días. | Revisar fechas alrededor de cambios de día y zona horaria; conservar la fecha fuente. |
| Los nombres no tienen una identidad compartida entre hojas. | Revisar alias, abreviaturas y homónimos antes de relacionar personas. |
| S03 usa la columna con índice 129 para “Casa en casa”. | Exportar la hoja completa, no solo las primeras columnas visibles. |
| Vida y Ministerio adjunta filas sin título a la parte anterior. | Conservar orden y saltos de línea; revisar asignaciones ambiguas y filas previas al primer encabezado. |
| El acceso virtual de Vida y Ministerio está fijado en el HTML, no derivado del ID mostrado. | Capturar el recurso vigente en configuración administrativa y comprobar coherencia. No copiar credenciales en estos documentos. |
| El mapa consume KML; los JSON son copias disponibles. | Evitar importar dos veces los mismos límites o lugares. |
| El mapa define cuatro modos, pero inicia solo una capa y no aplica los procesadores de color en el cambio de modo. | “Frecuencia”, “Asignado” y “Campaña” tienen intención reconocible, pero no se acredita su funcionamiento actual. |
| El consumidor de S03 no asigna grupo, inaccesibilidad ni promedio, aunque otras funciones los consultan. | No inferir esos campos ni sus valores desde el mapa. Revisar la hoja completa. |
| El HTML no contiene la leyenda original ni algunos botones a los que apunta el JavaScript. | Distinguir controles deseados de restos de código; validar con el usuario y en navegador. |
| S13 usa un feed antiguo de Google y redirección por nombre. | Comprobar la fuente real y los destinos; conservar la función activa sin depender de nombres como identidad interna. |

Estos hallazgos son análisis estático. No se ha modificado ni intentado reparar el sistema actual.

## Administración con prioridad de simplicidad

La arquitectura aprobada admite ajustes de interfaz para respetar el requisito reforzado:

| Operación | Primera opción propuesta | Cuándo justificar React |
|---|---|---|
| Personas, grupos, precursores, responsabilidades, lugares y enlaces | Django Admin con filtros y formularios. | Solo si una operación habitual demuestra una dificultad concreta. |
| Limpieza | Django Admin. | Si la revisión de S07 demuestra que una programación conjunta es necesaria. |
| Salidas, conductores y exhibidores | Django Admin inicialmente. | Si requieren edición de varias fechas/asignaciones en una misma operación. |
| Límites, puntos y restricciones | Django Admin e importación controlada futura. | Para registrar avances desde mapa, si ese proceso se confirma. |
| Reuniones y apoyo | Evaluar formularios e inlines de Django Admin. | Editor de programa completo cuando reduzca pasos y evite errores reales. |
| Consulta pública | React. | Requisito aprobado. |

No se implementarán automáticamente todos los editores React de la propuesta inicial. Tampoco se crearán modelos de campañas, periodos o historial que carezcan de datos o una operación actual que los justifique. Los datos originales disponibles se conservarán mientras se resuelve su interpretación.

## Decisiones pendientes

| ID | Decisión | Recomendación o información necesaria |
|---|---|---|
| D01 | Quién administra cada fuente y qué exportaciones contienen el historial completo. | Identificar responsables, libros originales, pestañas ocultas y archivos anteriores. Los IDs publicados no permiten deducir el ID del libro original. |
| D02 | Fuente oficial por conjunto. | Determinar correspondencia S01/S04/S11, catálogo S02/lugares geográficos y S05/S06/S14. No dar prioridad automática a una hoja por su fecha de archivo. |
| D03 | Campos reales de S06–S12 y contenido de S13/destinos. | Revisar exportaciones antes de cerrar modelos o perder campos no mostrados. |
| D04 | Visibilidad de nombres, hogares/direcciones, “No llegar”, enlaces virtuales y datos personalizados. | Acordar matriz pública/restringida por conjunto. El acceso actual por URL no acredita una política futura. |
| D05 | Identidad de personas y grupos. | Responsable que resuelva variantes y homónimos; confirmar si hay miembros en varios grupos y funciones específicas. |
| D06 | Fechas, hora local, reuniones suspendidas y programas especiales. | Confirmar America/Montevideo y “semana” móvil frente a semana calendario; no deducir tipo de reunión solo por sábado/domingo. |
| D07 | Situación histórica y campañas de territorios. | Confirmar si existen ciclos separados, fechas de inicio/final, actualizaciones sucesivas o solo una situación actual. |
| D08 | PDFs, documentos enlazados y recursos visuales. | Identificar archivos históricos disponibles y qué contenidos de destino forman parte de la aplicación. Mantener originales y referencias hasta resolverlo. |
| D09 | Procesos que justifican un editor React. | Observar las operaciones reales de quienes mantienen los programas; empezar por Admin. |
| D10 | Enlaces antiguos de las tres funciones auxiliares. | Conservar rutas o equivalencias documentadas; definir acceso autorizado para datos personalizados. |
| D11 | Coincidencia entre código y sitio desplegado. | Comprobar las páginas con un navegador y su versión efectiva cuando sea accesible. |

Conservar todo el historial y mantener activas las tres funciones auxiliares **ya está decidido**; no requiere una nueva confirmación.

## Entrega y próximo límite

Esta etapa deja un inventario trazable, un registro de fuentes, un diccionario de campos consumidos y un procedimiento de migración propuesto. No hay aplicación nueva, base de datos, importación ni cambios remotos.

El usuario aprobó estos resultados y autorizó la Etapa 2. Las decisiones y fuentes pendientes deben mantenerse visibles; aprobar la base del proyecto no convierte automáticamente en definitivos los esquemas de hojas aún no leídas.

