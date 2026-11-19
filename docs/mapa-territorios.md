# Mapa de territorios y vistas operativas

Carga técnica posterior: [56 territorios públicos y navegación regional](implementacion/territorios-publicos-region.md). Los límites del repositorio original ya están disponibles en el entorno `.4`; UAT y base operativa no se modificaron.

Actualización del 02/11/2026: [mapa a pantalla completa y dirección de encuentro pública](implementacion/mapa-direccion-publica.md). La ficha y herramientas ahora se superponen al mapa; las descripciones de lista/pantalla de la entrega histórica siguiente quedan actualizadas por ese informe.

13/10/2026. Implementación local, sin Google Maps, despliegue, migración de datos reales ni cambios de esquema. Los editores integrados y su migración siguen pendientes de aprobación.

## Entidades existentes

Territorio ya es una clase de Django/entidad independiente, con ID, código, geometría, color y relaciones; no es solo un dibujo. Salida.territorios permite asignar varios territorios a una salida. Manzana pertenece a un territorio. TrabajoTerritorial guarda fecha, territorio, manzanas trabajadas, terminado y notas privadas. Django mantiene datos y reglas; el mapa presenta esas entidades.

No crear otra copia de Territorio para asignaciones o vistas. El historial se almacena como registros de trabajo y se consulta desde territorio/manzana. Una salida publicada es planificación, no prueba de ejecución. La fecha de último trabajo se calcula desde esos registros; no duplicarla en un campo editable de Territorio.

## Funcionalidad implementada

- Leaflet 1.9.4, con tipos TypeScript de desarrollo. Dependencia justificada por desplazamiento/zoom táctil, callejero y capas GeoJSON, sin incorporar otro framework React para mapas.
- Fondo OpenStreetMap; polígonos Polygon/MultiPolygon, color por territorio, selección por mapa/lista, centrar, escala métrica y puntos de manzanas del seleccionado.
- Selector/lista como alternativa accesible a pulsar un polígono. La ficha mantiene acceso a información privada según permisos.
- Mostrar calles se puede desactivar. Si falla el proveedor se avisa y los límites siguen operativos; no implica mapas offline completos ni callejero disponible sin Internet.
- Se mantienen colores configurados como vista pública predeterminada. No se importaron límites antiguos: sin geometrías registradas no aparecerá cartografía territorial real.

## Vistas operativas

Disponibles únicamente para personal con view_territorio, view_salida y view_trabajoterritorial; `/api/territorios/actividad/` verifica permisos del servidor y responde no-store. No se concedieron permisos adicionales ni se expusieron métricas en el catálogo público.

1. **Salidas publicadas por periodo:** cantidad de salidas publicadas relacionadas con cada territorio en fechas inclusivas, máximo 366 días. No cuenta borradores/canceladas ni duplica una salida por combinar consultas con trabajos. Colores: ninguna, una, dos o más. No es asignación exclusiva, disponibilidad ni número de visitas realizadas.
2. **Último trabajo registrado:** última fecha conocida no futura de TrabajoTerritorial, aunque sea parcial, y días transcurridos respecto a hoy en Montevideo. Colores orientativos: hasta 30, 31–90, más de 90 días y sin registro. No afirma que el territorio esté completo. Los cortes visuales no son reglas de prioridad ni plazos obligatorios.

Ambas conservan la misma geometría y selección. Leyenda y valores textuales acompañan a los colores. En carga/error se mantienen colores normales, sin fingir actividad cero. Sin registro se distingue explícitamente de reciente.

## Proveedor cartográfico

`frontend/.env.example` documenta VITE_MAP_TILES_URL y VITE_MAP_ATTRIBUTION. Son configuración pública de compilación, nunca secretos; cambiarla requiere recompilar. Sin valores se usan https://tile.openstreetmap.org/{z}/{x}/{y}.png y la atribución correspondiente.

Mantener atribución visible y respetar [política de teselas](https://operations.osmfoundation.org/policies/tiles/): sin precarga masiva, descarga offline ni eliminación de caché/Referer requeridos por el servicio. No hay garantía de disponibilidad del proveedor público. Para otro proveedor configurar su URL, atribución y revisar límites/condiciones. No añadir claves privadas a variables VITE_.

El proveedor recibe solicitudes de imágenes (IP y zona visualizada), no las fichas, teléfonos, notas ni geometrías operativas enviadas por nuestra API. Polígonos y métricas se superponen en el navegador. [Referencia Leaflet](https://leafletjs.com/reference.html).

## Ampliación solicitada: manzanas, teléfonos e historial

### Aclaración vigente: presencial y telefónica

Actualización 14/10: vigencia confirmada únicamente el día de la salida en America/Montevideo. Esta decisión sustituye las menciones a vigencia pendiente del análisis histórico siguiente; no requiere campos temporales por salida. Restricción todavía pendiente de implementación junto con el acceso telefónico.

El usuario define dos modalidades funcionales del grupo/salida de predicación:

- **Presencial:** punto de encuentro (esquina/dirección) y territorios asignados. Mantener diferenciados nombre público del lugar y dirección restringida conforme a la política existente; esta aclaración no autoriza publicar domicilios personales.
- **Telefónica:** territorios asignados, sin exigir esquina/dirección de encuentro presencial. Solo la cuenta vinculada al conductor de esa salida podrá consultar los números de las manzanas de esos territorios, dentro de la vigencia que se acuerde. Una asignación presencial no habilita teléfonos, aunque coincida el territorio. Tampoco lo habilitan por sí solos ser auxiliar, personal o tener permisos privados generales.

Comprobación futura del servidor: cuenta → Persona → Salida como conductor → modalidad telefónica → territorios asignados → manzanas → teléfonos. Cambiar conductor, modalidad o territorios debe cambiar inmediatamente la autorización en nuevas consultas. No incluir números en respuestas públicas ni en la respuesta general del mapa.

El esquema actual admite presencial/virtual, **no telefónica**. No considerar automáticamente virtual sinónimo de telefónica ni reclasificar registros. Antes de implementar se debe proponer la incorporación de telefónica y resolver si virtual sigue siendo otra modalidad o solo un medio de reunión. La vigencia temporal del acceso a números sigue pendiente. Esta aclaración actualiza la regla general siguiente; no añade modelos ni modifica datos.

**Regla confirmada por el usuario:** las listas de teléfonos no son públicas y solo podrán consultarlas los conductores asignados. La autorización deberá comprobar en Django la identidad vinculada a la cuenta, la asignación como conductor y el territorio de la salida; no basta iniciar sesión, ser personal ni tener el permiso general de información privada. No extender acceso automáticamente a auxiliares u otros responsables. Antes de implementar se debe definir la vigencia temporal del acceso: una asignación histórica no debe otorgarlo indefinidamente. Revisar también los enlaces telefónicos existentes, cuya protección general actual no cumple por sí sola esta nueva regla; no presentarlos como si ya estuvieran restringidos por asignación. Las futuras listas no están implementadas.

Diseño propuesto, **no implementado ni migrado**:

- Reutilizar Manzana. Actualmente tiene etiqueta y punto opcional, no límites poligonales de la manzana. Dividir visualmente el territorio en polígonos requeriría obtener o dibujar esas geometrías y justificar el campo; no inventarlas desde puntos.
- Para una lista de teléfonos, proponer una entidad TelefonoManzana con FK a Manzana, número de teléfono como texto (conservar prefijos), observación privada opcional y activo. Una fila por teléfono permite varios por manzana sin columnas repetidas ni JSON. Concretar campos y permisos antes de implementar; sin números reales de ejemplo.
- Teléfonos/domicilios/contactos son privados, fuera de serializadores públicos, teselas, etiquetas, impresión pública y vistas previas. Reutilizar acceso restringido del servidor; acordar quién consulta/edita. No asignar los teléfonos automáticamente a Persona, que representa participantes de la congregación.
- TrabajoTerritorial es el historial base. Consultarlo desde ficha del territorio o manzana, incluyendo registros parciales. No crear un historial duplicado dentro de Territorio ni convertir una salida programada en trabajo hecho automáticamente.
- Si es necesario enlazar trabajo realizado con su salida, evaluar después una FK opcional a Salida conservando registros independientes. Acordar qué significa terminado cuando solo se trabajaron algunas manzanas: el booleano existente no demuestra por sí solo cobertura completa manzana por manzana.
- Campañas: futura entidad con nombre/periodo y relaciones explícitas con territorios o trabajos, según si queremos planificación o ejecución. Decidir alcance, fechas, privacidad y significado de colores antes de crear modelos/endpoints. No mostrar un selector de campaña que simule datos inexistentes.

## Verificación y límites

76/76 pruebas Django/PostgreSQL aprobadas, incluidas tres nuevas de agregación, fechas, permisos y exclusión de información privada. TypeScript y compilación Vite aprobados.

Chromium contra Django y PostgreSQL en base temporal ficticia: login, API real, conteos/colores, fechas de trabajo, selección/centrado/manzana, móvil 390 px sin desbordamiento, rechazo público de métricas. Fondo real OpenStreetMap cargado; fallo de teselas simulado sin perder límites. Estado vacío ensayado con respuesta artificial; se respeta el mensaje de consulta vacía existente. La prueba no acredita la corrección de límites reales ni políticas futuras de campaña.

Capturas ficticias en output/playwright, ignoradas por Git. La base/cuenta temporal y credencial local se retiran al terminar. No se sustituyó ni modificó el sitio publicado.
