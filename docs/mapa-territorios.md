# Mapa de territorios y vistas operativas

## Ajustar límites desde la cartelera

En **Administración → Predicación y mapa → Editar mapa** entrás directamente al editor. Para trabajar en serie elegí la primera manzana y usá **‹** y **›** para recorrer las editables en orden. En **Ver perímetro** las flechas recorren territorios. Si tocás otra zona del mapa mantenés el zoom y la posición. Dentro del perímetro seleccionado, tocá una manzana para editarla. **Borrar puntos** sigue activo al cambiar de zona editable.

Para cambiar letras de manzana o números de territorio, abrí **Renombrar manzana** o **Cambiar número y color**. Escribí el valor y pulsá **Aplicar y siguiente** (Ctrl+Enter o ⌘+Enter). El campo siguiente queda seleccionado, incluso si el nuevo nombre cambia el orden alfabético. Para terminar usá **Aplicar al borrador** (Enter). Si ya avanzaste, **Cancelar** abandona solo el formulario actual.

Para aligerar varios contornos a la vez, pulsá **Simplificar varias** en la vista general o en **Más acciones** si ya hay una selección. Elegí manzanas o perímetros y tocá las zonas que quieras marcar. Otro toque las desmarca. Cambiar el tipo de selección limpia las marcas. **Simplificar selección** aplica un solo ajuste al borrador, reversible con **Deshacer**. Revisá los bordes compartidos y los territorios afectados antes de guardar.

En **Guardar límites** podés **Volver al borrador**, **Guardar y continuar** o **Guardar y cerrar**. Ambas opciones de guardado actualizan el mapa público. Al continuar, conservás la vista y empezás un lote nuevo. Deshacer o descartar solo afecta al lote sin guardar.

**Si ves muchos puntos juntos**, tocá la manzana o elegí **Ver perímetro** para trabajar solo sobre el contorno exterior del territorio. Pulsá **Simplificar puntos** en la barra inferior. El número del botón indica los vértices del borde elegido. Al terminar, compará el recuento y la forma en el mapa. **Deshacer** y **Rehacer** permiten alternar entre ambas versiones. La simplificación cuenta como un ajuste del borrador. Para hacerla efectiva, usá **Guardar límites** y **Guardar y cerrar**.

El cálculo conserva las esquinas marcadas, los cruces y las zonas interiores sin cobertura. Reduce puntos siguiendo la curva con una tolerancia local de 25 cm. Solo se simplifica un tramo compartido cuando ambos lados editables tienen exactamente los mismos segmentos. En ese caso se retiran los mismos vértices de ambos lados. Si los vecinos usan divisiones distintas, se protegen los puntos de contacto. Los números de los círculos cuentan vértices agrupados en pantalla y cambian con el zoom.

1. Seleccioná un territorio y pulsá **Editar límites** en su ficha. También podés entrar por **Opciones del mapa** o por la edición de Territorios en Administración. Hace falta permiso de consulta y edición de territorios y manzanas.
2. Tocá una manzana o elegila en la lista. Podés renombrarla, trasladarla, dividirla o arrastrar los puntos del borde. **Ver perímetro** selecciona el borde exterior de todo el territorio. **Ver todo** vuelve al mapa completo sin perder los cambios. Un contorno puede tener varias letras. Los puntos de referencia que no tienen polígono propio no son manzanas editables.
3. Arrastrá los puntos azules para moverlos. Para agregar un vértice, arrastrá un **+** o tocalo y elegí **Insertar punto**. Para quitar uno, seleccionalo y pulsá **Quitar punto** o **Supr**. El signo **+** que puede aparecer en el tramo libre sirve para insertar otro vértice.
   Para quitar varios seguidos, activá **Borrar puntos** y tocá cada círculo rojo. Un número junto al punto indica que hay varios vértices muy próximos. Cada toque quita uno solo. Acercá el mapa para distinguirlos. Los cuadrados marcan puntos protegidos. Tocalos para consultar el motivo. Se conservan los cruces de varias ramas, los bordes de solo lectura y los tres vértices mínimos de cada contorno. Pulsá **Terminar de borrar** para volver a mover puntos.
4. **Ajustar a bordes** atrae el punto a vértices y segmentos existentes. Al revisar para guardar, los puntos nuevos a 10 cm o menos de una esquina vecina pueden compartir su coordenada exacta. Entre superficies existentes, el editor también corrige franjas nuevas que estén enteramente a 10 cm o menos de ambos bordes y ocupen menos del 1 % del polígono editado. Revisá los avisos antes de confirmar. Para revisar el trazo sin estas correcciones, pulsá **Volver al borrador**, desactivá **Ajustar a bordes** y volvé a revisar. Esto conserva los puntos ya colocados con el imán.
   Si el editor todavía marca un cruce en rojo y ofrece **Probar ajuste de hasta 50 cm**, podés pedir una vista previa con ese margen para las franjas nuevas de todo el lote. El imán de los vértices mantiene sus 10 cm. El recorte respeta los solapes anteriores, debe conservar la cantidad de superficies y huecos y sigue sujeto al límite del 1 %. Revisá los avisos de cada par de bordes y los posibles huecos antes de confirmar. **Volver al borrador** descarta la propuesta ampliada y conserva tus ajustes. Si el recorte no es viable, usá **Ver cruce** para corregir el tramo a mano.

   Si hay espacio entre vecinos, tocá el **+** de un tramo. Cuando aparece una línea verde, **Unir con…** propone ajustar sus extremos al borde indicado. Revisá el resultado o pulsá **Deshacer**. Repetí por tramo cuando sea necesario. Conservá libres los parques.
5. Los ajustes permanecen en el navegador. Podés **Deshacer** y **Rehacer** (Ctrl+Z y Ctrl+Mayús+Z), cambiar de territorio y seguir trabajando. Al pulsar **Guardar límites**, Django comprueba el conjunto. Si hay un error, los ajustes siguen disponibles para corregirlos. Revisá el resultado y los códigos afectados antes de pulsar **Guardar y cerrar**. También podés seguir editando o cerrar y descartar el conjunto. Recargar pierde el trabajo sin confirmar.

La sugerencia se calcula con las geometrías disponibles, incluidos los ejes viales ya vinculados. Busca bordes enfrentados a un máximo de 20 metros. No interpreta imágenes ni identifica parques. El fondo de calles sirve de referencia visual. No se rellenan todos los huecos al abrir el mapa.

El editor usa `/api/editores/limites/`. La vista local es provisional. Después de 60 operaciones se reservan 20 ajustes adicionales de puntos para corregir el borde antes de guardar. El servidor valida el lote al revisar y de nuevo al confirmar. La revisión incluye cruces, superposiciones, pérdida de contacto entre vecinos y conflictos de edición. Los cambios se guardan en una transacción y quedan registrados por territorio en la auditoría. Los polígonos directos conservan su geometría editable. En los territorios derivados se ajusta `limite_vial` y se recalcula el territorio, conservando el catastro original, las letras y las pertenencias. Los que dependen de manzanas sin límites viales completos quedan en consulta hasta preparar sus contornos.

Carga técnica posterior: [56 territorios públicos y navegación regional](implementacion/territorios-publicos-region.md). Los límites del repositorio original ya están disponibles en el entorno `.4`; UAT y base operativa no se modificaron.

Actualización del 02/11/2026: [mapa a pantalla completa y dirección de encuentro pública](implementacion/mapa-direccion-publica.md). La ficha y herramientas ahora se superponen al mapa; las descripciones de lista/pantalla de la entrega histórica siguiente quedan actualizadas por ese informe.

13/10/2026. Implementación local, sin Google Maps, despliegue, migración de datos reales ni cambios de esquema. Los editores integrados y su migración siguen pendientes de aprobación.

## Entidades existentes

Territorio ya es una clase de Django/entidad independiente, con ID, código, geometría, color y relaciones; no es solo un dibujo. Salida.territorios permite asignar varios territorios a una salida. Manzana pertenece a un territorio. TrabajoTerritorial guarda fecha, territorio, manzanas trabajadas, terminado y notas privadas. Django mantiene datos y reglas; el mapa presenta esas entidades.

No crear otra copia de Territorio para asignaciones o vistas. El historial se almacena como registros de trabajo y se consulta desde territorio/manzana. Una salida publicada es planificación, no prueba de ejecución. La fecha de último trabajo se calcula desde esos registros; no duplicarla en un campo editable de Territorio.

## Funcionalidad implementada

- Leaflet 1.9.4, con tipos TypeScript de desarrollo. Dependencia justificada por desplazamiento/zoom táctil, callejero y capas GeoJSON, sin incorporar otro framework React para mapas.
- Fondo OpenStreetMap, polígonos Polygon/MultiPolygon, color por territorio, selección por mapa o lista, centrado y escala métrica.
- La barra inferior permite activar las calles y las letras de manzana. Cuando falta espacio se priorizan los números de territorio. Acercá el mapa o seleccioná un territorio y pulsá «Centrar» para ver más letras.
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
## Cruces para el punto de encuentro

El editor presencial permite elegir la esquina antes de asignar territorios. Ordena la primera lista por cantidad de calles con las que cruza dentro de la zona de la cartelera. La segunda muestra los cruces de esa calle. El cruce completa el campo público que ya usa la salida. El encuentro de texto libre sigue disponible para direcciones y sitios fuera del catálogo.

El catálogo se genera a partir de la [capa de cruces del Servicio de Geomática de la Intendencia de Montevideo](https://geoweb.montevideo.gub.uy/geonetwork/srv/api/records/8d2f8725-4761-447a-8bad-b667581ad1cb) y del GeoJSON de los territorios, con su código en `properties.codigo`. Volvé a generarlo cuando cambien los límites o se actualice la capa municipal. Los cruces sobre un borde compartido se incluyen en ambos territorios. Un punto situado fuera del límite queda fuera de las sugerencias.

```sh
uv run --no-project --with pyshp --with pyproj python scripts/generar_cruces_territorios.py territorios.geojson cruces-montevideo.zip datos-locales/cruces-por-territorio.json
```

El script permite comparar ese recorte con los cruces regionales usados por el editor. La aplicación consulta el catálogo generado sin conectarse al servicio municipal.

### Exportar un territorio a Excel

En la computadora del proyecto, abrí **Generar cruces por territorio.cmd** y escribí el código que querés consultar. El CSV queda en `datos-locales/cruces-exportados/`. El lanzador incluye cruces oficiales dentro del territorio y hasta 10 metros fuera del borde. La columna **Ubicación** distingue los cercanos y muestra su distancia para facilitar la revisión. Si no hay resultados, el CSV contiene solo los encabezados.

Para usar otros archivos de entrada, indicá sus rutas y el código directamente. Guardá un GeoJSON WGS84 de polígonos con `properties.codigo` y el ZIP del Shapefile municipal.

```sh
uv run --no-project --with pyshp --with pyproj python scripts/generar_cruces_territorios.py territorios.geojson cruces-montevideo.zip cruces-29.csv --territorio 29 --margen-metros 10
```

### Revisar los territorios por manzana

En la computadora del proyecto, abrí `datos-locales/mapa-manzanas-cartelera.html`. El mapa funciona como archivo autónomo. Usá **Territorio** para centrar el límite anterior, hacé clic en las manzanas o seleccionalas en la lista de manzanas cercanas y revisá los cruces que aparecen. **Exportar selección** guarda los identificadores de manzana por territorio en un JSON que podés volver a abrir. **Exportar cruces** guarda un CSV de la selección completa con coordenadas e identificadores asociados.

La preselección toma las [manzanas materializadas](https://geoweb.montevideo.gub.uy/geonetwork/srv/api/records/d652902a-4878-449a-9aab-ad5fa1865e45) con más del 50 % de su área en un límite anterior. Una manzana puede quedar sin asignar. La asociación de un [cruce oficial](https://geoweb.montevideo.gub.uy/geonetwork/srv/api/records/8d2f8725-4761-447a-8bad-b667581ad1cb) con una manzana es una sugerencia geométrica basada en distancia a la manzana y visibilidad del trayecto, limitada a 42 metros. Se deduce a partir de los contornos urbanos y requiere revisión, especialmente en avenidas anchas, plazas y límites irregulares.

```sh
uv run --no-project --with pyshp --with pyproj --with shapely python scripts/preparar_mapa_manzanas.py territorios.geojson manzanas-materializadas.zip cruces-montevideo.zip datos-locales/mapa-manzanas-cartelera.html --catalogo-calles frontend/src/data/crucesCallesRegion.json
```

La generación usa la copia local de Leaflet de `frontend/node_modules`. El HTML no consulta servicios externos y la exportación no escribe en la base de Cartelera.

El parámetro `--vecindades ruta.csv` exporta contactos entre polígonos y posibles vecinos con un cruce oficial en común entre manzanas propuestas. `scripts/revisar_vecindades.py` compara esos pares en las capas materializada y catastral. Su opción `--sugerencias frontend/src/data/sugerenciasTerritorios.json` genera el catálogo del editor con contactos directos y cruces corroborados en ambas capas.

En las salidas desde una esquina con ubicación corroborada, el editor sugiere sus territorios y los que quedan a uno o dos saltos. El contacto por esquina cuenta como un salto. Si ya hay territorios elegidos, una nueva sugerencia debe estar a dos saltos como máximo de cada uno. Se puede elegir cualquier territorio activo desde el catálogo completo. Un encuentro sin esquina corroborada, como una casa, sigue usando el selector normal.

### Derivar los límites de las manzanas asignadas

`scripts/derivar_limites_por_manzanas.py` toma los territorios y puntos asignados de la API pública paginada. Para cada punto busca un único contorno de manzana materializada, sin reasignarlo a otro territorio. Cuando las asignaciones son completas y los contornos tienen un solo territorio, une las manzanas. Las calles pueden quedar como espacios entre polígonos; no se rellenan superficies sin asignar.

```sh
uv run --no-project --with pyshp --with pyproj --with shapely python scripts/derivar_limites_por_manzanas.py datos-locales/territorios-publicados.json datos-locales/v_sig_manzanas_materializadas.zip datos-locales/cruces-montevideo.zip datos-locales/limites-por-manzanas
```

La salida trae una comparación HTML con los límites publicados, un CSV de excepciones y un GeoJSON con los límites derivados. En el inventario completo, los territorios con asignaciones faltantes o ambiguas tienen geometría nula. El trazado publicado se incluye en una capa de referencia. Para comprobar una futura importación con `manage.py importar_territorios`, usá `limites-derivados.geojson`, que contiene solo las geometrías calculadas a partir de manzanas.

Para cubrir calles entre manzanas de un mismo territorio, agregá `--ancho-calle 45`. El algoritmo une componentes próximos mediante una franja acotada por los dos contornos. Recorta las manzanas cartográficas, los territorios pendientes y cualquier relleno que se superponga con el de otro territorio. El CSV registra la superficie de calle que se incorpora por territorio.

### Trasladar una manzana y actualizar el mapa

En **Administración → Territorios → Trasladar una manzana**, elegí la manzana en el mapa o en la lista y confirmá el destino. Django mueve todos los puntos vinculados al mismo contorno, recalcula ambos límites y deja un registro del traslado. La selección de manzanas determina la superficie. El relleno de calles usa el mismo algoritmo de la herramienta local y protege las geometrías de terceros. Si otro responsable ya cambió el origen, el traslado se rechaza. Si una etiqueta se repite en el destino, el punto trasladado recibe un sufijo con el código de origen y el cambio queda en la auditoría.

Participan los territorios cuyos puntos actuales se vincularon a contornos municipales. El generador de límites produce `vinculos-manzanas.json` para esta preparación. Primero ejecutá `python manage.py vincular_contornos_manzanas ruta/vinculos-manzanas.json` y verificá el inventario. La opción `--aplicar` registra los vínculos sobre la base elegida y habilita esos territorios para editar por manzanas. Los demás se mantienen disponibles en la cartelera pero quedan pendientes para los traslados.

### Organizar el mapa desde la Cartelera

En **Administración → Territorios → Editar límites**, abrí **Más acciones**. Para cambiar la distribución se necesitan manzanas vinculadas a contornos con límites viales. Las altas requieren además el permiso de agregar el tipo de registro correspondiente. La migración `predicacion.0011_manzana_activa` permite conservar las manzanas retiradas y su historial.

- **Dibujar manzana** permite elegir un territorio existente o iniciar uno nuevo. Indicá la letra y marcá al menos tres esquinas en orden. El polígono se cierra automáticamente.
- **Renombrar manzana** selecciona el texto actual. Escribí la nueva etiqueta y pulsá **Enter** o **Aplicar al borrador**. Si el contorno tiene varias etiquetas, elegí la que corresponde. Se admiten letras, números y nombres de hasta 50 caracteres. Con **Esc** podés salir de una herramienta recién abierta sin perder los ajustes anteriores.
- **Intercambiar etiquetas** permuta los nombres de dos manzanas del mismo territorio. Los teléfonos, las coordenadas y el historial siguen vinculados a cada manzana. Los informes que consultan la etiqueta actual mostrarán el nuevo nombre.
- **Renumerar manzanas** asigna letras (A, B, …, Z, AA…) o números (1, 2…) a todas las manzanas del territorio. El orden se calcula por un punto interior de cada contorno, de norte a sur y, en caso de empate, de oeste a este. En un contorno compartido, las etiquetas se asignan por orden de identificador. Las etiquetas reservadas por bajas se saltan. Revisá el resultado en el mapa y la lista de cambios antes de confirmar.
- **Dividir manzana** usa una recta definida por dos puntos. La parte que contiene el punto original conserva la etiqueta. Si falta ese punto se prioriza la parte mayor. Revisá la ubicación de la letra nueva antes de guardar.
- **Fusionar manzanas** une contornos vecinos del mismo territorio. Sus letras y teléfonos se mantienen asociados a sus registros originales.
- **Crear territorio** y **Cambiar de territorio** permiten tocar varias manzanas. Para transferir todas las de un territorio usá **Fusionar territorios**. Seleccioná los que se absorberán y elegí como destino el que se conserva. Los códigos de baja quedan reservados.
- **Cambiar número y color** conserva el identificador del territorio. **Quitar manzana** y **Dar de baja territorio** retiran la cobertura sin borrar el historial. Las salidas y restricciones previas siguen asociadas a su territorio original. Revisalas antes de confirmar una redistribución.

**Aplicar al borrador** pide una simulación a Django. Los cambios se pueden deshacer y rehacer hasta la confirmación. No se conserva el borrador al salir. Usá **Guardar límites** para revisar los ajustes, los posibles cambios de letra y los nuevos huecos cerrados. El aviso de huecos no detecta todos los espacios abiertos al exterior. Al confirmar, Django vuelve a validar la revisión y guarda el lote en una transacción.

Si el ajuste superpone superficies, **Ver cruce** acerca el mapa al área marcada en rojo. Al dibujar podés arrastrar cualquier punto del trazo o usar **Deshacer trazo**. Si el recorte deja una sola pieza sin huecos, con hasta 200 puntos y más de la mitad del área dibujada, **Recortar zona roja** quita ese cruce solo del dibujo nuevo. Podés **Deshacer recorte** o volver a **Aplicar al borrador** para comprobar el resultado. Si hay otros cruces, se revisan de a uno.

Al modificar un límite existente podés mover el vértice o deshacer el cambio. Si intentaste cerrar el editor, **Seguir editando** recupera la alerta y el borrador.

### Prueba local con límites sobre ejes de calles

El prototipo traza las caras cerradas de la red de [ejes de calle municipales](https://ckan.montevideo.gub.uy/dataset/vias-de-transito?activity_id=3db042c0-acc8-4eaf-9b66-f49e35575558). Cada contorno de manzana asignado debe corresponder a una sola cara vial. Al reasignar una cara en el mapa local, se ocultan los bordes compartidos entre manzanas del mismo territorio y se recalculan los bordes exteriores. La prueba incluye los territorios 5, 9 y 10.

```sh
uv run --no-project --with pyshp==2.3.1 --with pyproj --with shapely python scripts/probar_manzanas_desde_ejes.py datos-locales/limites-con-calles/vinculos-manzanas.json datos-locales/limites-por-manzanas/limites-publicados.geojson datos-locales/v_mdg_vias.zip datos-locales/prueba-territorios-ejes.html 5 9 10
```

Para ampliar la cobertura, `scripts/preparar_territorios_viales.py` cruza los puntos publicados con las caras de la red vial y un contorno municipal por cara. Informa las caras con puntos de distintos territorios, las coordenadas sin cara inequívoca y los posibles solapamientos con límites pendientes. `--completar` limita a los códigos indicados la incorporación de manzanas faltantes reconocibles en el trazado anterior. `--limites-actuales` recibe la captura pública que se usa para comprobar solapamientos antes de publicar.

`python manage.py aplicar_limites_viales ruta/plan-vial.json` comprueba el plan contra las asignaciones actuales. Solo con `--aplicar` registra las caras y las nuevas manzanas del plan. Un traslado entre dos territorios delimitados por ejes une sus caras y conserva la separación con terceros. Los traslados entre territorios que todavía usan contornos de manzana siguen usando el algoritmo de relleno anterior.

