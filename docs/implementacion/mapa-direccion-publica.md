# Dirección de encuentro pública y mapa a pantalla completa

02/11/2026. Cambios solicitados por el usuario sobre el entorno técnico local. Esta decisión actualiza la clasificación anterior de **Lugar.direccion**, no la de domicilios restringidos ni contactos personales.

## Dirección pública

- La dirección del punto de encuentro aparece en la consulta pública de salidas **presenciales**, su vista previa y el PDF. Si no hay lugar/dirección se omite visualmente; las salidas telefónicas no muestran una dirección presencial heredada.
- El lugar de encuentro compartido por exhibidores también entrega su dirección pública en su serializador existente; no se reactiva su página pública suspendida.
- `Lugar.direccion` se puede consultar/editar con los permisos habituales de lugares. Ya no requiere el permiso privado adicional. No se conceden permisos nuevos sobre cuentas o modelos.
- La dirección deja de repetirse dentro de `/api/privado/salidas/` y `/api/privado/exhibidores/`. **Enlaces privados**, teléfonos, acceso virtual y notas privadas permanecen restringidos. Las direcciones **No llegar** conservan su política privada.
- PDF escapa símbolos y marcado; React representa la dirección como texto. No se interpretan instrucciones ni HTML introducidos en ese campo.

La migración `predicacion.0006_direccion_encuentro_publica` actualiza únicamente etiquetas y ayuda de campos existentes. `sqlmigrate` confirma dos operaciones **no-op**, sin ALTER de columnas ni cambios de valores. Se aplicó únicamente a la base técnica y durante las pruebas. **No se aplicó en UAT ni en la base operativa.** Antes de un futuro uso operativo, revisar los lugares existentes conforme a la nueva clasificación; no se inspeccionaron ni reclasificaron automáticamente datos reales.

## Pantalla de Territorios

El mapa ocupa el espacio bajo la cabecera, sin título visible, contador, tarjetas de todos los territorios, filtros externos ni pie de página. Se conserva un título accesible para lectores de pantalla. El aviso de datos ficticios de este entorno no se oculta.

- **Opciones del mapa**, cerrado por defecto: selección de territorio, vistas por asignaciones/último trabajo/campaña y filtros correspondientes. Las opciones operativas siguen dependiendo de permisos del servidor.
- Seleccionar un polígono o territorio abre su ficha **superpuesta**; Cerrar ficha vuelve al mapa y devuelve el foco al control de opciones.
- Las herramientas autorizadas de territorios, manzanas, trabajo y campañas se abren sobre el mapa. Cerrar devuelve el foco; refrescar datos conserva la instancia cartográfica y la vista elegida.
- Mostrar calles, centrar, zoom y atribución siguen dentro del mapa. Accesibilidad permanece disponible desde la cabecera. Se corrigió la superposición que podía hacer que una ficha interceptara los botones del menú.
- Sin geometrías, se informa de esa situación y el selector sigue disponible. No se inventan límites ni se importan calles/datos geográficos.

## Fondo de calles

Se configura `referrerPolicy: origin` en las imágenes de Leaflet: envía solo el origen del sitio, sin rutas privadas. La [política oficial de OpenStreetMap](https://operations.osmfoundation.org/policies/tiles/) exige una referencia válida en navegadores y atribución visible. Se mantiene la URL configurable mediante `VITE_MAP_TILES_URL` y su atribución, sin sustituir el proveedor para eludir bloqueos, sin proxy, precarga ni descarga masiva.

Una comprobación limitada a **una tesela real** respondió HTTP 200, `image/png`, con referencia `http://127.0.0.4:18004/`. Esto no garantiza disponibilidad permanente del servicio externo ni demuestra que cualquier navegador o red entregue todas las calles.

Ante un error de imagen se retira la capa fallida, permanecen los polígonos y aparece **Reintentar calles**. Las pruebas automatizadas usan teselas simuladas y un evento de error explícito para no depender de imágenes ya decodificadas en caché ni cargar el servicio externo. Las capturas de disposición usan ese fondo artificial; no se presentan como verificación de todo el callejero real.

## Verificación

- **170 pruebas Django aprobadas**, sin cambios de modelos pendientes. Incluyen dirección pública, omisión en telefónica/sin lugar, borradores ocultos, privacidad restante, edición de lugares y extracción del PDF con dirección y símbolos literales.
- **27 pruebas de formularios + 1 de calendario**, TypeScript y Vite aprobados.
- `frontend/tests/mapa-pantalla-direccion.js`: **18 comprobaciones** anónimas en 1280×900 y 390×844; altura útil, ausencia de scroll exterior/tarjetas, fichas, foco, referencia de origen, fallo y recuperación, dirección pública y ausencia de escrituras/excepciones.
- `frontend/tests/mapa-edicion.js`: **9 comprobaciones** con cuenta ficticia autorizada; vistas de actividad, ficha editable y herramientas de manzanas/trabajo/campañas, sin escrituras.
- Regresión pública: **85 comprobaciones** aprobadas. Su título de Territorios se comprueba como accesible y presente en DOM, aunque ya no sea visible por diseño.
- Capturas de escritorio/móvil revisadas. No sustituye teléfono físico, lector de pantalla ni aceptación humana. Vite informa un aviso de tamaño del paquete principal (~501 kB); la compilación es satisfactoria y no se ocultó el aviso.

Evidencias y sesiones privadas en `datos-locales/admin-figma-20261101/`; capturas en `output/playwright/admin-figma-20261101/mapa-pantalla-{1280,390}.png`, fuera de Git. Logs: `mapa-direccion-{django,build,unit,calendario,browser}.log`, `mapa-edicion.log`, `mapa-regresion-publica.log`, `mapa-proveedor-unica.log` y `mapa-migracion-sql.log`.

Se reinició exclusivamente el servidor técnico `.4:18004` para cargar el backend actualizado. UAT y datos operativos permanecen intactos. Sin dependencias nuevas, recursos externos contratados, despliegue ni push.

## Generador de esquinas: futuro

Queda anotada la idea: elegir una calle principal mediante búsqueda/lista y después un cruce válido de esa calle, conservando la dirección manual para excepciones. Antes de implementarlo habrá que elegir y revisar una fuente de calles/cruces y su actualización. No se añadieron modelos, cuentas de geocodificación, consultas externas de direcciones ni un catálogo inventado.
