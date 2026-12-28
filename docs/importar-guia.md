# Crear borradores de Vida y Ministerio desde la Guía en PDF

## Importar varias semanas

1. Entrá en **Vida y Ministerio → Importar Guía (PDF)** con una cuenta que pueda crear programas de reunión y sus componentes.
2. Elegí la Guía en español. Si el nombre tiene el formato `mwb_S_202703.pdf`, se propone el año 2027. Confirmá el año de las semanas y pulsá **Analizar Guía**. Todavía no se guarda nada.
3. Revisá el intervalo, la referencia y las páginas de cada semana. Abrí **Ver partes** para comprobar temas, tiempos y puestos. En **Referencia y detalles** podés revisar el texto de cada actividad frente a la Guía.
4. Elegí el día y la hora habituales. Se ofrecen el viernes y la hora configurada para la congregación. Podés ajustar una reunión puntual dentro de su semana. Si querés calcular el horario completo, indicá una sola vez los minutos de la canción intermedia. Dejá el campo vacío para mantener esa duración pendiente.
5. Las semanas disponibles aparecen marcadas. Desmarcá las que quieras omitir y revisá la cantidad antes de pulsar **Crear borradores**. Para salir sin guardar, elegí **Cancelar**.
6. Elegí **Asignar participantes** junto a una fecha o abrí **Ver borradores** con permiso de edición. Usá **Siguiente puesto sin persona** para recorrer las asignaciones y **Guardar cambios** para conservarlas. La publicación es una acción posterior y explícita.

Si ya existe un programa de Vida y Ministerio en la semana, incluso en otra fecha, el lote excluye esa semana. Si alguien crea un programa mientras revisás el PDF, se detiene el lote completo para que puedas volver a analizarlo. Ningún registro se reemplaza.

## Qué se prepara

Cada semana reconocida genera una reunión en estado borrador. El programa contiene la referencia semanal, la apertura, las tres secciones, las partes numeradas en orden y el cierre. Las canciones con oración duran cinco minutos cada una. Las palabras de introducción y conclusión conservan sus propios renglones y los minutos de la Guía.

Los puestos quedan sin persona y se pueden editar. La lectura lleva estudiante, una demostración lleva estudiante y ayudante, y el estudio de la congregación lleva conductor y lector. En **Seamos mejores maestros** se distingue un discurso de una escenificación, incluso cuando la indicación aparece después de los minutos. Si se indica que el discurso es del presidente se prepara ese puesto. No se copian personas, apoyos ni accesos privados de otros programas.

El lector reconoce semanas que cruzan de mes o año y continuaciones en páginas consecutivas o separadas. Informa los intervalos sin programa entre dos semanas detectadas. No crea reuniones a partir de la portada, las lecturas complementarias ni los intervalos que faltan.

## Preparar una sola semana antes de guardarla

Si necesitás editar el contenido antes de crear el borrador, elegí **Nuevo programa → Precargar desde la Guía (PDF)**. Analizá el archivo, elegí la semana y pulsá **Preparar esta semana en el editor**. Este camino mantiene la confirmación si elegís preparar otro programa en una semana que ya tiene uno. El guardado sigue siendo manual.

## Límites y validación

- PDF en español con texto extraíble, hasta 10 MiB y 32 páginas. Un proxy puede imponer un límite menor. La configuración de Nginx del proyecto reserva 12 MiB para la petición completa en esta ruta.
- No se usa OCR. Una edición con otro diseño, un escaneo o un archivo protegido pueden no ser legibles. Los cortes de línea, las fuentes y los pies de imagen pueden alterar el texto extraído. Revisá el contenido antes de guardar.
- Se valida que cada intervalo vaya de lunes a domingo, que las partes estén numeradas en orden y que se reconozcan las secciones, las duraciones, la apertura y el cierre. Si se detecta una continuación incompatible se informa el error.
- El PDF se procesa con PDFium en el servidor, sin descargar vínculos ni ejecutar instrucciones del documento. No se conserva como adjunto.

## API y pruebas

`POST /api/editores/reuniones/guia/` usa sesión Django, CSRF y permisos del editor. El análisis recibe `archivo` y `anio` por multipart y devuelve las semanas, programas existentes, avisos y una revisión firmada durante 30 minutos. La revisión corresponde al usuario, la congregación, el año, el PDF y las partes detectadas.

La creación vuelve a enviar el PDF y el año con `accion=crear`, `revision` y `seleccion`, una lista JSON de objetos con `inicio`, `fecha` y `hora`. El campo `minutos_intermedia` es opcional. El servidor reconstruye el programa, comprueba la revisión y las semanas disponibles y guarda el lote en una sola transacción con los controles y la auditoría del editor de reuniones. La respuesta incluye los identificadores y las fechas de los borradores. No requiere cambios de esquema.

Las pruebas de `reuniones.test_guia` y `config.test_importar_guia` incluyen documentos sintéticos. La comprobación local adicional con la edición de marzo y abril de 2027 identificó ocho programas, incluidas las páginas 12 y 16 de una misma semana, y omitió el intervalo del 22 al 28 de marzo. El PDF de ejemplo no forma parte del repositorio.

Para repetir ese recorrido en Chromium, `frontend/tests/guia-pdf.js` exporta `probarGuia(page, archivo)`. Usá una página de Playwright autenticada en `127.0.0.1` con PostgreSQL descartable, esas semanas libres, la cuenta de edición `editor_guia_temporal` y una ficha «Participante ficticio». Pasá la ruta de `mwb_S_202703.pdf` como segundo argumento. La prueba crea ocho borradores y asigna un puesto en esa base.
