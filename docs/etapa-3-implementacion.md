# Etapa 3 — Implementación y verificación local

Fecha: 11 de octubre de 2026. Estado: módulos funcionales implementados localmente; migración real y despliegue pendientes.

## Autorización y decisiones

El usuario autorizó desarrollar la aplicación completa después de revisar la propuesta de Etapa 3. Confirmó programas y nombres públicos, con datos sensibles restringidos. Autorizó reconstruir desde cero las funciones cuyas fuentes no se encuentren. Definió «Datos de publicadores» como ficha básica, grupo y asignaciones propias.

Se mantuvieron Django Admin para toda escritura funcional, PostgreSQL también en pruebas, sesiones/CSRF, un repositorio y un origen. React sirve la consulta. Se usó CSS sencillo porque los formularios administrativos pertenecen a Django; no se añadieron Tailwind/shadcn, un router, estado global, GIS, Redis, Celery ni servicios adicionales.

## Fuentes inspeccionadas nuevamente

Copias locales de lectura en `datos-locales/inspeccion`, excluidas de Git. No se importaron sus registros.

| Fuente | Resultado del 11 de octubre |
|---|---|
| S01 | GViz accesible: 29 filas, diez columnas. Cabeceras confirman Fecha, Día, Hora, Lugar, Conductor, Auxiliar, Notas, Teléfono Conductor, Teléfono Auxiliar y Territorios. Los teléfonos se modelaron como privados. |
| S02 | GViz accesible: 32 filas, dos columnas sin cabeceras; 31 valores de la segunda columna son URLs. No se establece todavía equivalencia con lugares geográficos. |
| S03 | GViz accesible: 52 filas, 130 columnas, con información más allá de las columnas antes consumidas. Su interpretación histórica completa y los destinos documentales siguen pendientes. |
| S04 | PDF binario accesible y legible, una página. Contiene etiquetas de hora, conductor, auxiliar y territorio. No se declara conciliación fila a fila con S01 ni equivalencia con un borrador. |
| S05 | GViz accesible: 166 filas, cinco columnas; solo las tres primeras contienen datos. Se conserva programa por partes ordenadas y asignaciones, sin convertir su parser en importador. |
| S06 | Tabla publicada accesible; 29 filas HTML, incluidos encabezados. Programa de reunión pública y acceso virtual observado; este acceso no se copia a documentación ni datos de aplicación. |
| S07 | Tabla accesible; ocho filas HTML. Grupo, superintendente, auxiliar y semana confirmados. |
| S08 | Tabla accesible; 39 filas HTML. Grupos, superintendentes, auxiliares y personas. |
| S09 | Tabla accesible; 522 filas HTML, muchas vacías; 18 filas con contenido. Lista de precursores y fecha de referencia. No son 522 personas. |
| S10 | Tabla accesible; 25 filas HTML; 19 con contenido. Responsabilidades y personas. |
| S11 | URL documentada y tabla devuelven HTTP 400. Borrador reconstruido como estado de las salidas. |
| S12 | Página accesible, pero no se obtuvo una tabla de datos verificable. Turnos de exhibidores diseñados desde cero. |
| S13 | Feed documentado devuelve HTTP 404. Ficha individual reconstruida según la decisión del usuario, vinculada a cuenta Django. |
| S14 | CSV accesible; cabeceras de fecha, video, audio, micrófonos, plataforma, acomodadores e imágenes confirmadas. |

Estas cantidades describen respuestas de lectura y filas de representación, no totales históricos ni personas únicas. Los endpoints GViz pueden ser vistas derivadas de libros más completos. Siguen pendientes responsables, libros originales, pestañas ocultas/archivadas, años anteriores, destinos de S13, documentos territoriales y conciliación entre fuentes. La vigencia de S15–S18 no se revalidó; las cifras geográficas del inventario siguen referidas a su commit. No se completó una revisión del sitio antiguo en navegador.

## Funciones entregadas

- Personas separadas de usuarios, grupos y pertenencias desactivables, precursores y responsabilidades.
- Salidas y borradores, turnos de exhibidores, notas públicas y campos privados separados.
- Reuniones con partes ordenadas, texto libre, asignaciones y apoyo; admite más de una reunión por fecha.
- Limpieza por periodo y grupo.
- Territorios con código textual, geometría validada, puntos de manzanas, trabajo registrado y restricciones privadas.
- Doce secciones de consulta, filtros, histórico paginado, siguiente reunión, impresión, PDF público y preferencias de accesibilidad.
- Mi ficha vinculada a identidad de sesión; no admite consultar otras personas mediante parámetros.
- Roles funcionales configurables con un comando repetible, sin asignaciones automáticas de usuarios ni permisos de borrado.
- Importación específica de geometrías con comprobación por defecto, transacción e idempotencia; probada solo con un archivo artificial.

Los modelos definen una operación manual nueva. No reconstruyen campañas, fechas de pertenencia ni historia sobrescrita. La conservación de exportaciones originales sigue siendo requisito de la futura migración.

ReportLab 5.0.1, Pillow 12.3.0 y charset-normalizer 3.5.2 se fijaron en requirements.txt para el PDF descargable. Ruff y Prettier se utilizaron temporalmente para formato; no se incorporaron como dependencias de ejecución.

## Verificaciones ejecutadas

- Migraciones de los cuatro módulos aplicadas; comprobaciones de Django y ausencia de migraciones pendientes/cambios.
- Pruebas PostgreSQL finales: **50/50 aprobadas**, en 8,363 segundos; base de pruebas creada y eliminada. Incluye 23 casos conservados de Etapa 2, 25 funcionales y dos de importación geográfica artificial.
- TypeScript estricto y compilación Vite aprobados. JS final 247,64 kB, gzip 77,16 kB; CSS 7,05 kB, gzip 2,15 kB.
- Diez consultas públicas recorridas con datos artificiales en Vite y en el compilado servido por Django. Datos privados ausentes y cero excepciones JavaScript en los recorridos completos.
- Login estándar, borradores, ficha propia, consulta privada, Admin y logout verificados. Cambiar un borrador artificial a Publicado desde Admin lo mostró en React.
- Histórico por fechas y selección de territorio por URL verificados, incluida ruta antigua `territorios/index.html?territorio=DEMO`.
- Móvil de 390 px sin desbordamiento en las consultas; comprobación con letra grande y alto contraste. Capturas de inicio, programa, mapa y Admin revisadas visualmente.
- PDF descargado, renderizado y revisado; acentos correctos y ausencia de texto privado mediante extracción independiente.
- Copia PostgreSQL restaurada en una base nueva: 30 tablas y 254 filas coincidentes durante el ensayo artificial. Esa base temporal se retiró. La copia privada se conserva fuera de Git. No es una prueba de restauración de datos históricos reales ni de producción.
- Segundo ensayo después de la limpieza y con el esquema final: 30 tablas y 224 filas coincidentes. Base temporal retirada; los registros restantes son autenticación, permisos, migraciones y sesiones, no programas operativos.
- Estáticos preparados: 165 archivos en total.

Las pruebas nuevas cubren filtrado de borradores/cancelación, contactos privados, permisos independientes de staff, identidad de ficha, protección de vinculación de cuentas, caché privada, múltiples reuniones, orden y texto, consulta histórica, parámetros inválidos, paginación, PDF, protección de relaciones, periodos, geometrías, pertenencias anteriores, manzanas por territorio y edición Admin con CSRF. La suite de Etapa 2 se conserva.

## Puesta en uso

Consultar [guía de uso](uso-aplicacion.md). Las pantallas quedan sin programas operativos precargados después de retirar los datos artificiales. La cuenta Administrador se conserva.

Pendiente antes de migrar: exportaciones completas, resolución de identidades/años, mapeo de todos los campos, ensayo por conjunto y conciliación con sus responsables. Pendiente antes de publicar: alojamiento, HTTPS y servidor de producción. No se modificó el sitio actual ni se publicó código remoto en esta sesión.

## Corrección incremental — 12 de octubre de 2026

La ficha personal ahora conserva e indica el estado de las reuniones canceladas en partes y apoyo; anteriormente mostraba sus asignaciones sin aviso. Ambas listas se presentan juntas por fecha y hora. No se cambia el modelo ni se ocultan registros históricos; los borradores siguen excluidos.

56/56 pruebas PostgreSQL aprobadas, incluyendo cancelación y ocultamiento posterior al pasar a borrador, sin exposición del acceso virtual privado. Sin cambios de migraciones. TypeScript y Vite aprobados. Chromium sobre el compilado, con respuestas artificiales solo en navegador: aviso visible, orden cronológico, cero excepciones JavaScript y móvil de 390 px sin desbordamiento; captura revisada visualmente. No se cargaron datos operativos ni se desplegó.

Calendario corregido: Hoy usa America/Montevideo igual que Django, en lugar de la zona del dispositivo. La aritmética de fechas, meses y presentación legible usa fechas civiles independientes de esa zona. Prueba reproducible `npm run test:calendario`, sin bibliotecas adicionales: UTC, Tokio, Kiritimati y Los Ángeles; medianoche de Montevideo, año bisiesto y cambios de año/mes. Ejecutar junto a `npm run build` tras modificar el calendario.

## Panel solicitado por usuarios de Excel — 12/10/2026

El usuario autorizó un panel propio para todas las tareas con lista/Editar y Crear nuevo. Implementadas 17 tareas en `/panel/`, usando formularios Django y permisos existentes, publicación/borrador, campos privados agrupados y protección de conflictos. Admin continúa para cuentas, permisos y geometrías avanzadas. Ver [guía](panel-de-trabajo.md).

Suite final 68/68 aprobada; creación/edición de las 17 tareas y controles de privacidad/CSRF/permisos. Sin migraciones nuevas. TypeScript/Vite y calendario aprobados. Chromium con base PostgreSQL aislada verificó crear borrador, publicar, editar y conservar campos privados, crear persona, elegir participantes de exhibidores y navegación. Móvil 390 px sin desbordamientos y capturas revisadas. Se corrigió también la entrega del compilado desde Django para no conservar hashes antiguos después de recompilar. Entorno artificial retirado; base habitual y Administrador conservados. Sin importaciones ni despliegue.
