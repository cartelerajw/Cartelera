# Precarga de Vida y Ministerio desde la Guía

## Uso

1. Iniciar sesión con permisos de preparar reuniones y abrir Vida y Ministerio.
2. Pulsar **Nuevo programa** (también disponible desde la lista de borradores).
3. Abrir **Precargar desde la Guía (PDF)**, seleccionar el PDF español y confirmar el año.
4. Pulsar **Analizar Guía**. Esto no crea reuniones ni cambia las existentes.
5. Elegir una semana y revisar **Contenido detectado**, páginas y avisos. Seleccionar fecha y hora de la reunión: viernes y 19:30 se ofrecen inicialmente; una fecha excepcional dentro de la semana es editable. Si hay una sola reunión existente, se ofrece su fecha.
6. Pulsar **Preparar esta semana en el editor**. Revisar tipos, puestos y texto; completar participantes/apoyo. Se mantienen todas las opciones del editor.
7. Guardar explícitamente como borrador, consultar vista previa y publicar únicamente después de revisar el programa completo.

Se prepara una semana por vez. El PDF puede contener varias semanas, incluso distribuidas en páginas consecutivas, y semanas que crucen mes o año. No se realiza una importación masiva automática.

## Qué se precarga

- Referencia semanal, apertura, tres secciones y cierre.
- Canciones y oraciones separadas; introducción/conclusión con minutos indicados.
- Partes numeradas con tema, detalles/referencias y duración reconocida.
- Tipos y puestos sugeridos según la actividad: por ejemplo lectura/estudiante, demostración/estudiante y ayudante, estudio/conductor y lector. Son editables y no crean reglas obligatorias nuevas.
- Todos los puestos se preparan con persona vacía. No se copian personas, apoyo, contactos ni accesos de programas anteriores.

Canciones/oraciones sin minutos explícitos quedan sin duración. Por ello el horario final puede permanecer pendiente incluso después de asignar personas. El apoyo local y las excepciones de la congregación requieren preparación del responsable.

## Programas existentes

El análisis consulta reuniones del mismo tipo y semana y avisa si existen. Preparar otra exige confirmación explícita; nunca sustituye el programa existente. Para corregir el que ya existe, abrirlo desde la lista del editor.

La advertencia refleja el momento del análisis. No constituye una restricción única por semana: el modelo permite varias reuniones y otro responsable podría crear una después. No es un sistema de sincronización ni de actualizaciones sobre programas publicados.

## Alcance y límites

Primera versión para PDF en español con texto extraíble y el formato reconocido de la Guía. Probada con el adjunto `mwb_S_202611.pdf`: nueve semanas de noviembre/diciembre de 2026, hasta el 03/01/2027. Se reconocieron páginas consecutivas y un artículo complementario separado; no se incorpora automáticamente el contenido de artículos, portadas o imágenes como si fueran actividades adicionales.

PDF no es un formato de datos estructurados: pueden aparecer cortes de palabra, problemas de fuentes o texto de imágenes colocado junto a una parte. Revisar siempre contra el original. Si no se reconocen secciones, apertura/cierre, duración o numeración coherente, se rechaza el análisis en lugar de guardar una estructura incompleta. No se ofrece OCR ni interpretación por IA; escaneos sin texto u otros diseños pueden no admitirse.

El año se confirma en pantalla. Se comprueba que cada semana sea de lunes a domingo; no se deduce una fecha de reunión obligatoria del encabezado. Máximo 10 MB y 32 páginas. No se descarga contenido externo ni se ejecutan instrucciones, enlaces o código del documento. El archivo no se conserva como adjunto permanente ni se añade al repositorio.

## Implementación

- `POST /api/editores/reuniones/guia/`: multipart `archivo` y `anio`; sesión Django, CSRF, permisos de consulta del editor y creación de sus componentes; respuesta privada sin caché.
- Servicio `reuniones/guia.py` sin persistencia. Lectura PDF serializada para respetar las restricciones de hilos de PDFium; recursos cerrados tras extraer texto.
- Guardado, conflictos, publicación, transacciones y auditoría reutilizan el editor de reuniones. Sin modelos ni migraciones nuevos.
- Una dependencia nueva: `pypdfium2==5.14.0`, para lectura local del PDF. Wheel Linux ARM64/manylinux y Windows comprobados; ejecución ARM real sigue pendiente. Actualizar entorno con requirements antes de iniciar Django.
- No se incorporaron pypdf/fonttools como dependencias del producto; se utilizaron únicamente para comparar extracción durante la inspección. Renderizador de pruebas adicional en carpeta ignorada.

El máximo de archivo es10MiB (10.485.760 bytes, anunciado como10MB en pantalla). Django y el lector comparten el límite; el navegador anticipa el exceso. La plantilla Nginx permite un cuerpo multipart de12MiB únicamente en `/api/editores/reuniones/guia/`, con margen para campos/separadores; el límite general sigue en2MiB. Un PDF mayor de10MiB sigue rechazándose en Django. El proxy preparado devuelve413 JSON por exceso de cuerpo, y el importador también explica un413 HTML de otro proxy. Falta verificar Nginx real en Linux aislado antes de producción; no se instaló ni modificó alojamiento. Ver [Entrega2](entrega2-robustez-2026-10-19.md).

## Verificación

Pruebas de estructura y puestos vacíos, páginas consecutivas, cruce de año, numeración/duplicados, año incorrecto, formatos rechazados, límites, permisos/CSRF, aviso de programas existentes y ausencia de escrituras al analizar. Regresión específica del encabezado/apertura cuyo orden de texto aparece al final de una página.

Resultado final: 104 pruebas PostgreSQL y compilación TypeScript/Vite aprobadas; sin cambios de esquema.

Ensayo Chromium → proxy Vite → Django → PostgreSQL temporal con el PDF adjunto: editor no administrador, nueve semanas, martes 10/11 a las 19:30, 16 actividades y todos los puestos vacíos, vista previa, guardado de borrador, auditoría existente y confirmación cancelada de posible duplicación. Móvil 390 px sin desbordamiento. Base temporal y credenciales retiradas al finalizar; programas reales sin cambios.
