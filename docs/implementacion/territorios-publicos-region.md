# Territorios públicos y navegación regional — 02/11/2026

El usuario autorizó agregar los territorios al mapa y limitar su navegación a la zona. Se realizó exclusivamente en el entorno técnico `127.0.0.4:18004`, base `cartelera_admin_figma_20261101`, rol y propietario `cartelera_validacion`. No se modificaron UAT ni la base operativa.

## Fuente y carga

Se consultó el archivo público [territorios/territories.json del repositorio original](https://github.com/puntagorda/cartelera/blob/master/territorios/territories.json), rama `master`. Contiene **56 polígonos**, códigos 1–55 y **Aislado**. Se conservaron código textual, geometría y color; se descartaron los demás metadatos para esta carga. No se importaron personas, teléfonos, lugares, direcciones, restricciones, manzanas ni historial de trabajo.

Se reutilizó `importar_territorios`, con validación previa sin escritura, validación Django de todos los elementos y aplicación transaccional. Resultado: **56 nuevos**. La segunda comprobación informó **0 nuevos, 0 actualizados, 56 sin cambios**. El archivo saneado tiene SHA-256 `f89cca05520598d89a79d6674b26b234ab294c5c264d5f7075384c2b9c6844d8`.

Los dos registros de ensayo `UAT-T01` y `UAT-T02` se conservaron **inactivos** para no mezclarlos con la geografía pública. No se borraron sus relaciones ni se sustituyeron asignaciones antiguas por códigos reales mediante suposiciones. Las demás **18 tablas de negocio** coinciden con sus huellas anteriores a la carga. Quedan **58 territorios almacenados, 56 activos**.

El archivo público es la referencia territorial del proyecto, no una validación catastral independiente. Se mantuvo la validación geométrica existente; no se corrigieron ni inventaron límites.

## Mapa

- Los 56 territorios se entregan desde Django, incluyendo las dos páginas del catálogo (50 + 6). No se incrustaron las geometrías en React.
- Los códigos aparecen sobre los polígonos; los más pequeños se distinguen mejor acercando el mapa. Se conserva la selección mediante lista y las fichas superpuestas.
- El encuadre se calcula a partir de **todas las geometrías activas**. Se aplica un margen del **12 %** al rectángulo territorial, límites de desplazamiento con `maxBounds`/`maxBoundsViscosity` y zoom mínimo ajustado al tamaño de pantalla.
- Se puede acercar, consultar calles, seleccionar un territorio y volver a ver todos. El mapa impide alejarse hasta mostrar el mundo o desplazarse indefinidamente fuera de la zona.
- La restricción es rectangular y adapta el encuadre a la pantalla: puede verse contexto exterior a los polígonos. No es un recorte de imágenes a la unión exacta de los territorios ni una regla de acceso a datos.
- Un código inactivo o desconocido en una URL no se confunde con otro territorio: se muestra el conjunto y se informa dentro de Opciones del mapa.

Se utilizaron las opciones existentes de [Leaflet 1.9.4](https://leafletjs.com/reference-1.9.4.html#map-maxbounds). Sin nuevas dependencias, coordenadas de región fijas, cambios de esquema ni lógica de permisos nueva. El fondo externo conserva su configuración y atribución.

## Verificación

`frontend/tests/territorios-region.js`: **17 comprobaciones aprobadas** en 1280×900 y 390×844. Incluyen 56 códigos únicos, Aislado, exclusión de ficticios, 56 polígonos y etiquetas, paginación completa, selección, zoom mínimo, límite de desplazamiento por teclado, URL antigua y ausencia de escrituras.

Regresiones sobre la carga real: **18 comprobaciones** de pantalla, fichas, dirección pública y recuperación del fondo, más **9** de vistas operativas y edición cartográfica; todas aprobadas. **27 pruebas de formularios + 1 de calendario**, TypeScript y Vite aprobados. No se repitió la suite Django porque no cambió el código backend; sí se ejecutó su importador y se compararon los datos mediante ORM y huellas.

Las pruebas de navegación usan teselas simuladas para no provocar descargas masivas al proveedor. Capturas de escritorio/móvil revisadas con ese fondo artificial. No equivalen a una comprobación del callejero completo ni a aceptación con usuarios reales.

Fuente saneada, respaldo previo de los dos territorios ficticios, script con guardas de base/rol/propietario, manifiesto y logs están en `datos-locales/territorios-publicos-20261102/`, ignorado por Git. Las capturas están en `output/playwright/admin-figma-20261101/region-publica-{1280,390}.png`.

El aviso del servidor técnico distingue ahora **personas y programas ficticios** de **territorios públicos**. Se reinició exclusivamente ese servidor para actualizar el aviso. No se restableció ninguna base, no se crearon recursos externos, no se desplegó ni se hizo push. Antes de llevar estos datos a otro entorno, revisar la fuente y seguir el procedimiento de carga con respaldo y autorización correspondientes.
