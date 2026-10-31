# Propuesta: editar sobre el formato de la cartelera

**Propuesta original del 30/10/2026, conservada como referencia histórica.** Tras la autorización del usuario se implementaron el editor visual de Vida y Ministerio y los ajustes de consulta pública. El resultado y sus verificaciones están en el [informe de implementación](informe-implementacion.md). La aceptación humana sigue pendiente; Reunión Pública y Predicación no recibieron nuevos editores.

El usuario considera toda la edición trabajosa, poco amigable, poco estética y poco intuitiva. Ese comentario motiva esta revisión; no se inventan tiempos, pasos completados o resultados de aceptación humana.

## Referencia inspeccionada

Repositorio [puntagorda/cartelera](https://github.com/puntagorda/cartelera), rama `master`, revisión inspeccionada el25/10 `b75a1b859b2db00eadb4bd0d2802fcbd205db76e`. Se revisaron portada, Vida y Ministerio, Reunión Pública, Predicación, Limpieza y estilos compartidos. Capturas reales originales y locales en1280×900 y390×844, en perfil anónimo independiente. No se inició sesión en nombre del usuario.

Fuentes concretas:

- [Portada original](https://github.com/puntagorda/cartelera/blob/b75a1b859b2db00eadb4bd0d2802fcbd205db76e/index.html): contenedor500px, fotografías145px de alto, categorías, título centrado, azul y fondo gris.
- [Vida y Ministerio](https://github.com/puntagorda/cartelera/blob/b75a1b859b2db00eadb4bd0d2802fcbd205db76e/vida-y-ministerio.html): Noto Sans, fondo cálido, ancho máximo1000px, encabezado beige, bandas gris/dorado/rojo y asignaciones junto a la actividad.
- [programa.css](https://github.com/puntagorda/cartelera/blob/b75a1b859b2db00eadb4bd0d2802fcbd205db76e/programa.css): filas en dos columnas, tarjetas, tipografía y organización de asignaciones.
- [predicacion.css](https://github.com/puntagorda/cartelera/blob/b75a1b859b2db00eadb4bd0d2802fcbd205db76e/predicacion.css): día en bloque beige y horarios a su derecha.

Los archivos revisados presentan datos para consulta desde fuentes externas; no contienen un editor de programas equivalente al actual. Su apariencia puede replicarse con fidelidad; la edición integrada requiere una adaptación nueva y comprobación con el usuario. No se atribuye al original una experiencia de edición que no ofrece.

## Qué coincide y qué se ha separado

| Área | Evidencia | Acción propuesta |
|---|---|---|
| Fotografías | Los nueve archivos locales de portada coinciden con los blobs Git originales, byte por byte. | Conservarlos; no reemplazarlos ni generar otros. |
| Portada | Original: ancho500px, tarjeta145px, fondo#f0f2f5, título#1e3a5f. En captura1280 la tarjeta local mide512px y la original500px; en390 mide358px frente a370px. | Ajustar anchos, márgenes, sombras, textos y encabezado a la fuente original. Mantener Iniciar sesión discreto y herramientas de accesibilidad sin añadir otra franja de navegación grande. |
| Catálogo de portada | Original muestra10 tarjetas; local anónima9. La diferencia incluye Agasajo de Oradores. | Diferencia funcional, no un motivo para inventar otro módulo o reactivar Exhibidores. Conservar el alcance acordado. |
| Páginas de programas | Original usa fondo#f6f4ef, papel blanco, texto#171717, beige#efe0a1, gris#4b4b4b, dorado#c89b00 y rojo#b30000 en VM. | Compartir esos tokens por contexto, respetando la portada azul/gris. No teñir todo de beige. |
| Pública y Predicación | Local introduce acentos azul y verde; original usa el sistema cálido compartido de programas. | Recuperar el tratamiento original propio de cada página, con sus estructuras, no colores de un dashboard genérico. |
| Tipografía | Original programas: Noto Sans; local: system-ui. | Igualar familia, pesos, tamaño y jerarquía. Resolver entrega de archivos/licencia de fuente sin nueva biblioteca de UI; la maqueta tiene fallback de sistema y no descarga fuentes. |
| Consulta VM | Local ya agrupa partes en bandas, pero difieren encabezado, densidad, proporciones y bloque de asignaciones. | Afinar lo que funciona en Programa/PartesReunion, sin reemplazarlos. |
| Editor | Cada actividad repite tema, detalle, formato, duración, rol y clasificación. Cada selector añade búsqueda e historial separados. | Sustituir la presentación extensa por filas de trabajo; conservar datos, reglas y acciones existentes. |

La franja amarilla de UAT es una señalización de seguridad del entorno ficticio: no se cuenta como defecto de identidad del producto ni se propone retirarla. Las capturas de VM tienen contenidos diferentes (original y semilla ficticia), por lo que sus alturas totales no miden una mejora equivalente. El original además utiliza scroll interno en escritorio; no se usará esa técnica para aparentar menos contenido.

## Diagnóstico del trabajo cotidiano

Evidencia local, sin cambiar código:

- `frontend/src/components/EditorReunion.tsx:861`: una tarjeta de formulario por actividad. Desde874 y926 se repiten formato y detalle; en996 aparece Necesario para publicar por puesto.
- `frontend/src/components/SelectorPersona.tsx:52`: select; en74 y104 se añaden Historial y Buscar por nombre como controles separados por cada participante.
- `frontend/src/styles/main.css:55`: cuadrícula de campos del editor, distinta de las filas de consulta. Estilos finales de consulta desde1204 no eliminan esa diferencia del editor.
- `frontend/src/components/PartesReunion.tsx` ya proporciona grupos de secciones y contenido/asignación lado a lado: es la base reutilizable para una composición coherente.

El problema observado en código es una densidad alta de decisiones estructurales durante una tarea habitual de asignar personas. La evaluación del usuario confirma rechazo global, pero no permite asignar una duración o cantidad de ayudas a cada paso. No basta con aplicar colores al mismo formulario.

## Pantalla propuesta

Una hoja por reunión, con el aspecto reconocible de la cartelera:

1. Encabezado de semana, fecha efectiva, hora y referencia; datos públicos y privados claramente separados.
2. Filas agrupadas por sección: **actividad | minutos | participantes**. Temas editables en su lugar, roles como etiquetas y persona en la misma fila. Sin tener que abrir otro formulario por cada parte.
3. Un selector de persona con búsqueda integrada como objetivo de implementación; historial como acción secundaria disponible. No eliminar historial, accesibilidad o selección por teclado. La maqueta solo muestra selects nativos, no implementa aún esa búsqueda.
4. Apoyo en bloque compacto al final, sin declarar obligatorias todas las funciones.
5. Ajustes de sección, tipo, roles, orden y excepciones en un nivel secundario. Agregar/quitar/reordenar permanecen disponibles según permiso; no imponer cantidades fijas ni cambiar la estructura solo por inferirla del título.
6. Clasificación A02 conservada. Resumen de pendientes siempre visible y revisión agrupada de Necesario/Opcional/Por definir; abrir/localizar el puesto al validar. No asignar necesidades automáticamente, no ocultar bloqueos y no relajar publicación.
7. Guardado explícito y revisión/publicación diferenciados. En publicados, conservar versión visible hasta confirmar corrección y mantener retirada como operación separada.

En móvil, participante debajo de la actividad cuando no hay espacio; texto íntegro y foco visible. En escritorio, Tab recorre campos de la hoja. No se promete aún pegado masivo desde Excel, fórmulas, edición de rangos, autoguardado o atajos propios de una planilla: requieren una decisión distinta.

## Maqueta disponible

[Abrir index.html](index.html) en el navegador del equipo, o visitar **http://127.0.0.1:18002/** mientras esté activo el servidor estático de revisión.

La maqueta usa cinco actividades y personas ficticias para mostrar disposición; no reproduce contenido oficial, no fija cantidades ni minutos, no importa Guías y no aplica validaciones. Puedes editar campos localmente; no envía solicitudes a la aplicación y no conserva cambios al cerrarla. Guardado y publicación están deshabilitados. La edición de referencias adicionales, historial, reordenación y revisión de publicación están descritos como propuesta, no terminados.

Revisada visualmente en1280×900 y390×844. Este control es del artefacto visual, no una nueva sesión de aceptación del editor. Capturas de referencia con datos públicos originales y copias de inspección permanecen ignoradas en `output/playwright/referencia-original-20261025/`; no se incorporan datos personales a esta propuesta ni a Git.

## Límites de la réplica

Conservar identidad visual no implica copiar exposición pública de accesos privados, el bloqueo de zoom del viewport de la portada o la retirada de indicadores de foco. La aplicación mantiene protección de privados, permisos de servidor, teclado, zoom y contraste. En particular, la banda dorada debe mantener texto legible aunque se adapte el color de su texto respecto del original.

La nueva aplicación tiene usuarios y permisos; el original es principalmente una cartelera de consulta. El panel de los encargados sigue siendo necesario para catálogos y configuración, pero la preparación cotidiana ocurre sobre la hoja del programa. No hace falta abrir Django Admin para esa tarea.

## Implementación propuesta, después de revisar esta maqueta

1. Aprobar o ajustar aspecto y disposición con el usuario; no continuar la aceptación humana del formulario rechazado como si ya fuera adecuado.
2. Aplicar fidelidad visual a portada y consulta manteniendo componentes, información y funciones existentes.
3. Adaptar primero **Vida y Ministerio** al formato de filas, utilizando el mismo documento y endpoints. Reutilizar selector/historial y agrupar clasificación sin cambiar A02.
4. Comprobar conservación de todos los campos al guardar/reabrir, permisos, CSRF, conflictos, publicación/corrección, foco, búsqueda, móvil y programa con muchas partes. Comparar con la misma semana, no ejemplos de contenido distinto.
5. Ensayo interno breve de la nueva pantalla, con resultados reales. Solo después adaptar Pública y Predicación a sus propios formatos.

No se necesita cambiar esquema o backend para la propuesta visual inicial. Si al concretar alguna interacción aparece una necesidad funcional nueva, justificarla antes. En esta revisión no se modificaron `backend/`, `frontend/`, datos, cuentas, permisos o dependencias. No se hicieron commits, push, reset, conciliaciones o despliegue.
