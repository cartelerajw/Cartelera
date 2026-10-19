# Migración — alcance y procedimiento propuesto

Relacionado: [inventario y decisiones](inventario.md), [fuentes y campos](fuentes-de-datos.md).

Estado: planificación de Etapa 1. No se han creado modelos, ejecutado importaciones ni modificado las fuentes.

Actualización del 11 de octubre: ya existen modelos funcionales y un importador específico de geometrías probado con datos artificiales. No se importaron fuentes reales; el procedimiento de conservación y conciliación de este documento sigue siendo requisito para esa futura migración. Ver [implementación](etapa-3-implementacion.md).

## Alcance confirmado

Conservar todos los datos históricos disponibles, los actuales y los futuros. Incluir las tres funciones auxiliares activas: conductores, exhibidores y datos de publicadores.

No limitar la extracción a lo que muestra la cartelera: varias pantallas ocultan el pasado o consumen solo ciertas columnas. Tampoco limitar el alcance a libros enlazados hoy; revisar archivos de años anteriores con los responsables.

“Disponible” debe registrarse por fuente: no existe todavía una fecha mínima ni un total verificado. No se promete reconstruir información que fue sobrescrita o que no exista.

## Qué migrar

| Conjunto | Alcance | Precaución |
|---|---|---|
| Personas | Todas las personas referenciadas por datos disponibles, incluidos visitantes y participantes históricos. | No crear una cuenta de usuario por cada persona ni fusionar homónimos. |
| Grupos | Catálogo y pertenencias/funciones documentadas. | Una lista actual no demuestra periodos históricos. |
| Reuniones | Programas completos, partes, texto libre, participantes, apoyo y avisos disponibles. | Conservar orden, excepciones y años; emparejar fuentes con revisión. |
| Predicación | Todas las salidas, notas, participantes y territorios documentados. | Una salida programada no demuestra territorio trabajado. |
| Conductores | Borradores y demás datos de S11. | Mantener procedencia y distinción frente al programa final. |
| Exhibidores | Todo el calendario y los arreglos disponibles. | Revisar si las reglas caben en salidas antes de añadir otro modelo. |
| Territorios | Códigos, límites, colores, lugares, puntos y datos operativos. | Geometría una sola vez; preservar “Aislado”. |
| Trabajo y campañas | Todo registro histórico existente y situación conocida. | No fabricar recorridos, campañas ni fechas a partir de una instantánea. |
| Restricciones de visita | Direcciones, notas y vigencias disponibles. | Separar su acceso del mapa público. |
| Limpieza | Programas completos disponibles. | Preferir Django Admin para el mantenimiento si resulta suficiente. |
| Precursores y responsabilidades | Datos vigentes e históricos realmente documentados. | No inferir inicio/final si no figuran. |
| Datos de publicadores | Correspondencia persona–destino y datos operativos disponibles en esos destinos. | Esquema y acceso pendientes; no resolverlo solo como enlaces sin revisar su contenido. |
| Documentos y recursos | PDFs históricos, documentos enlazados y recursos originales disponibles. | Conservar referencias y originales; evitar duplicar registros desde PDFs generados. |

Si un campo no encaja todavía en un modelo, conservarlo en la exportación original y registrarlo en el informe de mapeo pendiente. No añadir un modelo genérico ni descartar el dato para simplificar el primer importador.

## Procedimiento para obtener las fuentes

Este procedimiento se ejecutará cuando se disponga de las fuentes y se autorice la fase correspondiente.

1. Identificar al responsable de cada fuente S01–S14 y confirmar el libro original.
2. Desde Google Sheets, descargar una copia de cada libro original como Excel (.xlsx). Permite conservar pestañas y fórmulas; comprobar qué pestañas e históricos incluye.
3. Descargar además CSV UTF-8 de las pestañas operativas relevantes. CSV no conserva formato ni todas las pestañas: es complemento, no sustituto del libro.
4. Si hay fórmulas o celdas combinadas que definen el programa, guardar también su vista legible en PDF y explicar cómo se editan.
5. Solicitar al responsable los libros anteriores, pestañas archivadas y documentos históricos disponibles. Una publicación HTML puede exponer solo una parte.
6. Identificar los destinos de S13 y qué información debe recuperarse de cada uno.
7. Anotar fecha de extracción, propietario/responsable, pestaña/GID, periodo conocido y formato por archivo.
8. Conservar las exportaciones originales sin modificarlas. Las copias de trabajo se separan de los originales.
9. Mantener los archivos operativos y datos personales fuera del repositorio de código. La documentación puede contener cantidades y reglas sin duplicar fichas individuales.

Ejemplo de registro, sin datos personales:

| Fuente | Archivo | Extraído el | Periodo conocido | Filas | Observaciones |
|---|---|---|---|---|---|
| S05 | vida-ministerio.xlsx | Por completar | Por comprobar | Por contar | Revisar año en títulos. |
| S14 | apoyo-reuniones.csv | Por completar | Por comprobar | Por contar | Incluye aviso de imágenes. |

No se han creado estos archivos ni comprobado sus cantidades.

## Orden de migración futuro

1. Resguardar originales y establecer el listado completo de fuentes.
2. Perfilar filas, campos, periodos y discrepancias; cerrar el diccionario con responsables.
3. Resolver identidades de personas, grupos y lugares mediante una tabla de equivalencias revisada.
4. Importar catálogos y geometrías.
5. Importar programas, turnos, pertenencias y responsabilidades, incluidos históricos.
6. Relacionar las asignaciones con sus personas y programas.
7. Importar trabajo territorial y restricciones según la evidencia disponible.
8. Recuperar documentos y datos personalizados según su esquema y permisos acordados.
9. Comparar cantidades, contenido y relaciones con las fuentes.
10. Revisar ejemplos antiguos, actuales y futuros con los administradores antes del cambio de fuente oficial.

En la etapa de implementación bastarán comandos de gestión Django específicos y legibles, con comprobación previa y transacciones. No se implementan ahora ni se propone un sistema de integración permanente con Sheets.

El futuro importador deberá poder repetirse sin duplicar registros. La procedencia fuente/pestaña/fila o identificador original se conservará en un registro de importación adecuado al volumen; no se obliga a crear un subsistema de auditoría ni una nueva tabla por cada fuente.

## Tratamiento de incidencias

| Problema | Evidencia actual | Tratamiento propuesto |
|---|---|---|
| Año ausente | Confirmado en los parsers. | Recuperarlo del libro/archivo/administrador; dejar la fila pendiente si no hay evidencia. |
| Alias y homónimos | No hay identidad compartida en el código; frecuencia desconocida. | Revisar equivalencias; no fusionar por aproximación automática. |
| Misma fecha en varias fuentes | S05, S06 y S14 son independientes. | Comprobar tipo/hora y excepciones; no imponer una reunión única por fecha sin evidencia. |
| Borrador frente a programa final | S11 activo y S01/S04 separados. | Mantener ambos hasta confirmar equivalencia y precedencia. |
| Campos ignorados por la interfaz | Confirmado en S01, S03 y S05. | Extraer columnas completas y documentar el destino de cada campo. |
| Estados sin historial | S03 consume fecha/terminado, no ciclos completos. | Importar hechos conocidos; no reconstruir historia imaginaria. |
| Código textual de territorio | “Aislado” comprobado. | Código de texto, no entero obligatorio. |
| Etiquetas de manzanas repetidas | A–E se repiten entre territorios. | Usar territorio + etiqueta; 255 parejas únicas comprobadas. |
| Límites en dos formatos | 56 geometrías equivalentes tras rotación. | Elegir una fuente; mantener el otro formato como respaldo. |
| CSV, celdas multilínea y texto libre | Código depende de columnas y líneas. | Revisar delimitadores, saltos y contenido; no fragmentar una persona por una coma sin evidencia. |
| Dos personas con mismo nombre en S13 | El diccionario sobrescribe nombres iguales; ocurrencia desconocida. | Detectar duplicados y resolver destinos individualmente. |
| PDF distinto del programa web | Comparación S01/S04 pendiente. | Cotejar fechas, participantes y contenido antes de importar datos derivados. |
| Feed/destinos no accesibles | No pudieron leerse con las herramientas. | Obtener fuente o exportación del responsable; no declarar la función obsoleta. |

## Comprobaciones de aceptación

Antes de considerar completa la migración:

- Cada archivo original tiene una referencia de procedencia y fecha de extracción.
- Para cada conjunto: filas originales = importadas + excluidas con motivo + pendientes. El filtro de fechas pasadas no es motivo de exclusión.
- Se comparan cantidades por año/mes, no solo el total general.
- No hay asignaciones con personas, grupos o territorios inexistentes.
- Se conservan textos, orden, roles, avisos y observaciones que no sean duplicados comprobados.
- Se revisa un ejemplo por formato y un programa antiguo, actual y futuro.
- Se prueban enlaces personalizados, territorios seleccionados por URL y descarga de PDF.
- Los datos restringidos no se devuelven a una consulta anónima.
- La importación repetida no aumenta cantidades ni cambia datos sin explicación.
- Las fuentes no disponibles quedan explícitas, con responsable y resolución pendiente.
- El administrador confirma la comparación antes de sustituir la fuente oficial.

No se han ejecutado estas comprobaciones sobre una base de datos: son criterios futuros. En esta etapa solo se verificaron los archivos geográficos descritos en el inventario.

## Consecuencias para los modelos y la interfaz

- Mantener los cuatro módulos de dominio aprobados como organización inicial; no crear automáticamente todos los modelos de la propuesta.
- El campo “Usa imágenes” puede ser un indicador de la reunión; no necesita una entidad propia.
- La capa de manzanas puede justificar puntos relacionados con territorio, pero no polígonos ni un editor GIS avanzado.
- Grupos, limpieza, precursores y responsabilidades empiezan con Django Admin si sus exportaciones no muestran una necesidad especial.
- Conductores y exhibidores no se omiten por estar fuera del inicio. Sus datos determinarán si pueden reutilizar salidas y sus permisos.
- “Datos de publicadores” requiere revisión de destinos antes de cerrar el diseño; el acceso actual por nombre no será la autorización del servidor.
- La conservación del historial exige importar personas y grupos inactivos cuando estén referenciados.
- La base del proyecto puede prepararse tras la aprobación de Etapa 2, pero los modelos definitivos de fuentes no comprobadas deberán esperar su revisión.

## Situación al cierre de Etapa 1

**Documentado:** funciones visibles y auxiliares, endpoints, posiciones consumidas, recursos geográficos, límites de evidencia, decisiones pendientes y procedimiento de conservación histórica.

**Pendiente:** exportaciones operativas, contenido de destinos, cantidades y años reales, matriz de acceso y validación del sitio desplegado.

**No realizado:** instalación, aplicación nueva, modelos definitivos, importación, base de datos, despliegue o modificación del sitio existente.

El siguiente paso requiere aprobación del usuario. Ninguna tarea de Etapa 2 se ejecuta en esta entrega.

