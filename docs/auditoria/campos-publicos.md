# Inventario de información expuesta

Actualización: [Entrega P0](../correcciones-p0-2026-10-19.md) cierra las rutas privadas alternativas de Predicación. Los campos públicos de este inventario, incluido Salida.notas, permanecen sin cambios.

19/10/2026. Fuente: serializadores explícitos, DTO de vistas previas, PDF, componentes React y sonda ficticia. La aplicación no puede convertir un texto en confidencial por reconocer su contenido: que un campo sea público es una decisión del modelo/DTO. No se inspeccionó texto privado operativo ni se cambió política alguna.

| Superficie | Campos de negocio expuestos | Intención y límite |
|---|---|---|
| Salidas API/cartelera | id, fecha, hora, modalidad, lugar público, conductor/auxiliar por nombre, códigos de territorios, **notas**, estado; indicador telefonos_disponibles | Programas y nombres públicos aprobados. `notas` está etiquetado **notas públicas** en modelo y editor. No es `notas_privadas`. |
| PDF de predicación | Periodo, fecha/hora/modalidad/estado, lugar público, nombres de conductor/auxiliar, códigos y **notas** | Intencional según implementación. El marcador ficticio de notas aparece; los marcadores privados dedicados no. Escapa XML antes de Paragraph. |
| Vista previa de predicación | Fecha/hora/modalidad/estado, lugar público, nombres, territorios y **notas** | Misma decisión pública, aunque el endpoint requiere edición. DTO excluye accesos, contactos y notas_privadas. |
| Exhibidores API | Fecha/horario, lugar público, participantes, notas, estado | Endpoint público aunque la página esté oculta; no asumir que ocultar tarjeta privatiza datos. |
| Reuniones API/cartelera/previa | Fecha/hora/tipo/título, notas, usa_imagenes, estado; orden/sección/tipo/título/texto/duración de partes; nombres y roles asignados; apoyo/horarios | Público deliberado salvo acceso virtual. La previa no muestra puestos sin participante. No publica requerido ni el acceso virtual dedicado. |
| Limpieza | Inicio/fin, nombre de grupo, notas, estado | Notas públicas; revisar que no contengan direcciones/contactos. |
| Grupos | Nombre, superintendente/auxiliar, integrantes activos de la relación | Nombres públicos aprobados. No teléfono/email ni cuenta. |
| Precursores | Nombre, tipo, fecha_referencia | Público según decisión previa de lista vigente. No inferir una fecha de alta a partir de fecha_referencia. |
| Responsabilidades | Título, nombre, notas | Público; el título/notas no deben convertirse en depósito de información privada. |
| Territorios/mapa público | Código, color, GeoJSON, etiqueta y coordenadas de manzanas | Geometría y puntos son visibles; no usar etiquetas/propiedades GeoJSON para domicilios/contactos. El validador valida coordenadas/tipo, no el significado de propiedades arbitrarias. |
| Mapa operativo | Conteos/último registro/días; campañas y territorios si tiene view_campania | Requiere permisos; no implica trabajo terminado ni exclusividad de asignación. |
| Historial de asignaciones | Persona ID/nombre, fecha/hora, programa, título de actividad, función y estado; incluye borradores autorizados | Solo editores de la fuente, no público anónimo. Reutiliza títulos públicos, pero el historial de borradores es restringido. No contactos/accesos. |
| Mi ficha | Su nombre/teléfono/email, grupos, salidas/turnos/asignaciones/apoyo no borrador y responsabilidades | Identidad derivada de sesión. Es privado aunque contenga DTO públicos de sus programas. |
| Teléfonos | Número/observaciones, territorio/manzana, fecha | Solo conductor telefónico asignado, durante el día local, salida publicada; nunca API pública/PDF. |
| Privado explícito | Dirección/enlace de lugar, contactos de salida, acceso/notas privadas, acceso reunión, restricciones/trabajos/enlaces territoriales | Permisos privados; no-store. El hallazgo SEC-01 afecta rutas alternativas de Salida, no este endpoint. |

## Campo `Salida.notas`

La exposición **está confirmada y es intencional en el código actual**: modelo `predicacion/models.py:184`, serializador `config/serializers.py:46`, PDF `config/pdf_programa.py:96`, vista previa `config/editor_predicacion.py:279`, cartelera `Programa.tsx:176`. React lo llama Notas públicas (`EditorPredicacion.tsx:446`), pero no reproduce la ayuda del modelo «No incluir teléfonos, direcciones ni claves». No se trata como filtración de `notas_privadas` ni se elimina sin aprobación.

Prueba: crear únicamente una salida ficticia con marcador público en notas y marcadores distintos en campos privados, publicar en base de auditoría, consultar API y extraer PDF; público presente, privados ausentes. La previa construye el mismo campo explícito. Falta decidir si el contenido histórico de notas es realmente publicable: esta auditoría no lo leyó ni lo reclasificó. Corrección mínima propuesta, sujeta a aprobación: mantener el campo público y hacer visible su advertencia en el editor; si se decide privatizarlo, acordar antes cómo revisar datos y actualizar API/cartelera/previa/PDF coherentemente.

Otros textos libres con riesgo semántico: Persona.nombre; Grupo.nombre; Lugar.nombre; Reunion.titulo/notas; Parte.seccion/titulo/texto y Asignacion.rol; notas de Limpieza/TurnoExhibidor/Responsabilidad; Territorio.codigo y propiedades extra del GeoJSON/Manzana.etiqueta. SQL parametrizado y escape HTML no impiden publicar por error un teléfono escrito en un título. Las pruebas con campos privados dedicados no certifican que estos textos estén libres de información sensible.

## Inyección y búsquedas

No se observó uso de `dangerouslySetInnerHTML` ni `innerHTML` con esos campos en React. Los tooltips Leaflet se construyen con `span.textContent` (`MapaTerritorios.tsx:331` y `:338`), no HTML de nombres. Enlaces privados aceptan HTTP(S) y usan noopener/noreferrer. PDF escapa texto; búsquedas de panel usan ORM y campos fijos. Son controles positivos revisados en código, no una prueba exhaustiva contra todas las cargas XSS/SQLi/GeoJSON.

Los documentos originales utilizados como referencia visual pueden mostrar datos de acceso que la nueva app restringe. No se copiarán esos valores a capturas distribuidas, fixtures ni informe. Identidad visual no significa conservar una exposición de información de la referencia.
