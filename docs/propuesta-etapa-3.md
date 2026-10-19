# Propuesta de Etapa 3 — Primeras funciones operativas

Fecha: 11 de octubre de 2026. **Estado: desarrollo autorizado por el usuario; propuesta original conservada como referencia.**

Autorización posterior: «Desarrollemos la aplicación hasta el final». El usuario confirmó programas y nombres públicos, datos sensibles restringidos y reconstrucción desde cero si no se encuentran fuentes. Definió la ficha individual como datos básicos, grupo y asignaciones. Estas decisiones posteriores reemplazan los límites de implementación y fuentes de la propuesta original. Ver [resultado de implementación](etapa-3-implementacion.md). La importación real y el despliegue permanecen separados del desarrollo local.

Referencias: [inventario](inventario.md), [fuentes](fuentes-de-datos.md), [migración](migracion.md), [base del proyecto](base-proyecto.md) y [verificación local Windows](verificacion-local-windows.md).

## Objetivo y límite de autorización

Convertir la base técnica verificada en funciones que puedan mantenerse desde Django Admin y consultarse desde React, mediante entregas pequeñas y comprobables. Se recomienda aprobar primero la preparación documental y, cuando sus requisitos estén resueltos, el primer flujo de predicación; no autorizar todos los módulos de una vez.

Este documento no fija campos definitivos, no crea modelos ni importadores y no autoriza migración de datos reales. La aprobación de implementación deberá indicar qué incrementos incluye. La inspección de fuentes, la implementación con datos artificiales y la importación real son actividades distintas: aprobar una no autoriza automáticamente las restantes. El sitio actual permanece intacto; despliegue y sustitución de fuentes requieren una decisión posterior.

## Alcance recomendado

Primera entrega funcional: administrar y consultar salidas de predicación, con las referencias mínimas a personas y lugares que justifiquen las fuentes. Es un candidato razonable porque S01 tiene un consumidor sencillo y documentado; sus columnas reales, reglas y vínculos con S04/S11 todavía deben comprobarse. Si sus fuentes no están disponibles, se cambia el orden a un conjunto que sí tenga evidencia suficiente, sin crear un esquema provisional para desbloquear código.

La hoja de ruta conserva todas las funciones inventariadas, incluidas conductores, exhibidores y datos de publicadores. Estos tres conjuntos no se omiten ni se reducen a enlaces sin inspección. Su integración puede requerir entregas posteriores: una primera salida funcional no significa que todo el reemplazo esté terminado.

- Mantener las cuatro aplicaciones Django existentes. Personas y grupos en `congregacion`; programas y apoyo en `reuniones`; salidas y territorios en `predicacion`; limpieza y responsabilidades en `organizacion`. La ubicación de precursores y datos personalizados se decide después de conocer su contenido, evitando duplicar personas.
- Django Admin para alta, edición, búsqueda y filtros. Probar formularios e inlines antes de proponer un editor administrativo React.
- React para consulta, en español, accesible y responsive. Añadir solamente las rutas y componentes necesarios para cada entrega.
- Validaciones y permisos en Django, compartidos por Admin y API. El `is_staff` de la comprobación técnica no basta como permiso funcional.
- Usuarios estándar y grupos/permisos Django; las personas del dominio no reciben una cuenta automáticamente. Permisos por objeto solo si el acceso personalizado los exige.
- PostgreSQL también en pruebas; sesiones y CSRF bajo un mismo origen. No incorporar servicios, capas ni bibliotecas nuevas sin un problema concreto.
- Conservar referencias históricas: no borrar personas o catálogos que sostengan asignaciones antiguas. Definir desactivación y protección de relaciones según cada modelo confirmado.

## Plan incremental

| Incremento | Trabajo propuesto tras autorización | Condición de entrada | Entrega y aceptación |
|---|---|---|---|
| 3.0 — Fuentes y reglas | Identificar responsables, obtener copias autorizadas, revisar campos completos, fechas, archivos históricos y flujos de edición; acordar acceso. | Acceso de lectura a fuentes o exportaciones proporcionadas por responsables. | Diccionario real, registro de fuentes/periodos, discrepancias, matriz de permisos y lista de campos sin resolver. Se aprueba el diseño del primer flujo antes de implementarlo. |
| 3.1 — Catálogos mínimos | Implementar únicamente personas y lugares que necesita el flujo elegido; incluir grupos o territorios solo si la evidencia exige esas relaciones. Admin con búsquedas, filtros y permisos estándar. | Identidades, significado de S02 y política de visibilidad resueltos. | Datos artificiales; pruebas de validación y relaciones; editor con permisos limitados puede trabajar sin ser superusuario. Personas históricas y visitantes no se confunden con usuarios. |
| 3.2 — Salidas de predicación | Modelo mínimo de salidas y asignaciones confirmado; edición Admin y consulta React del programa. Mantener notas, excepciones y fecha con año. | S01 completa y correspondencia S01/S04/S11 decidida; reglas de publicación y acceso aprobadas. | Crear, corregir y consultar una salida artificial de extremo a extremo; permisos comprobados en servidor; filtros no destruyen pasado; vista móvil y fechas locales verificadas. |
| 3.3 — Conductores, exhibidores y PDF | Integrar borrador y programa final con distinción explícita cuando exista; decidir si exhibidores reutiliza salidas o necesita estructura propia; conservar descarga del programa. | S11/S12 inspeccionadas y S04 cotejada; operación real observada. | No publicar un borrador por accidente; comprobar turnos/excepciones y PDF con ejemplos artificiales. Cada función puede entregarse por separado. No sumar un motor de PDF antes de elegir el formato necesario. |
| 3.4 — Reuniones y apoyo | Programas, partes ordenadas y asignaciones mediante Admin e inlines; consulta React; apoyo técnico vinculado con evidencia. | S05/S06/S14 y relación entre ellas confirmadas; años y reuniones especiales resueltos. | Texto libre, orden y aviso «Usa imágenes» conservados; más de una reunión por fecha si corresponde; programa antiguo, actual y futuro artificial; prueba de edición por su responsable. |
| 3.5 — Organización | Grupos, precursores, responsabilidades y limpieza, de uno en uno, aprovechando personas existentes. | S07–S10 completas y reglas de pertenencia/vigencia confirmadas. | Admin suficiente para la operación acordada; funciones simultáneas y periodos solo cuando tengan evidencia; pruebas de acceso y consulta. |
| 3.6 — Territorios y mapa | Catálogo y geometrías, lugares y puntos; situación territorial, restricciones y documentos según la fuente. Consulta de mapa después del catálogo. | S03 completa, vigencia de S15–S17 y significado de manzanas confirmados; proveedor de mapa y acceso decididos. | Código textual «Aislado»; identidad territorio + etiqueta; geometrías sin doble importación; selección por URL y restricciones protegidas. No inventar campañas o recorridos a partir de una instantánea. |
| 3.7 — Datos de publicadores | Resolver contenido y acceso de S13 y sus destinos; diseñar la integración mínima necesaria. | Lista completa de destinos, propietario y permisos acordados; identidad de personas resuelta. | No autorizar mediante `?nombre=`; probar acceso cruzado entre usuarios cuando haya información individual; conservar función e historial disponibles y documentar equivalencias de enlaces. |

El orden 3.4–3.7 es orientativo y puede cambiar por disponibilidad de fuentes o prioridad operativa. Ninguno obliga a esperar a todos los demás, salvo sus dependencias concretas de personas, permisos y fuentes. No se estiman fechas antes de conocer volumen, formatos y excepciones.

Para cada incremento: revisar fuente → acordar campos y reglas → implementar modelos/migraciones de esquema → Admin → API y consulta cuando corresponda → comprobar con datos artificiales → documentar y revisar con el responsable. Una dificultad comprobada en Admin puede justificar una pantalla React específica mediante una propuesta adicional.

## Fuentes pendientes de inspección

Las siguientes pendientes proceden del inventario; no se intentó acceder nuevamente a servicios externos durante esta propuesta. «No inspeccionada» no significa que esté caída o fuera de uso.

| Fuente | Evidencia disponible | Qué falta y qué bloquea |
|---|---|---|
| S01 — Salidas | Posiciones consumidas por código. | Libro completo, cabeceras, columnas ignoradas B/H/I y adicionales, años, vacíos y excepciones; bloquea diseño definitivo de salidas. |
| S02 — Lugares | Correspondencia A/B usada por una función no aplicada a las salidas actuales. | Significado de ambas columnas y comparación con S16; bloquea catálogo único de lugares. |
| S03 — Territorios | Uso parcial de A–G y DZ/129. | Toda la hoja, fórmulas, «manzanas hechas», situación frente a historial, restricciones y destinos de Teléfonos/Casa en casa; bloquea reglas territoriales. |
| S04 — PDF | URL de exportación del libro de predicación. | Contenido, diferencias con S01/S11 y PDFs históricos independientes; bloquea equivalencia y formato futuro. No duplicar asignaciones desde una exportación derivada. |
| S05 — Vida y Ministerio | Parser de tres columnas documentado. | Año real, celdas combinadas, líneas libres, orden, asignaciones ambiguas y campos adicionales; bloquea estructura de programa. |
| S06 — Reunión pública | Enlace publicado y GID. | Esquema completo, discursos/Atalaya y excepciones realmente presentes; bloquea diseño. |
| S07 — Limpieza | Enlace publicado y GID. | Periodos, tareas y asignados reales; bloquea diseño. |
| S08 — Grupos | Enlace publicado y GID. | Identidad de personas, funciones, pertenencias simultáneas y cambios históricos disponibles; bloquea relaciones de grupos. |
| S09 — Precursores | Enlace publicado y GID. | Tipos y periodos si existen, además del contenido completo; bloquea diseño. |
| S10 — Responsabilidades | Enlace publicado y GID. | Funciones, simultaneidad y vigencias presentes; bloquea diseño. |
| S11 — Conductores | Enlace y uso confirmado. | Contenido, edición, estados y relación con programa final S01/S04; bloquea borrador/publicación. |
| S12 — Exhibidores | Enlace y uso confirmado. | Turnos, puntos, participantes y reglas reales; bloquea decisión de reutilizar salidas. |
| S13 — Datos de publicadores | Código consume nombre y URL de un feed legado. | Fuente actual, duplicados, destinos y sus datos/historial/permisos; bloquea integración y autorización individual. |
| S14 — Apoyo | Consumidor de nueve columnas conocido. | CSV real, años, columnas adicionales y correspondencia con S05/S06; bloquea vinculación de apoyo a reuniones. |
| S15–S17 — Geografía | 56 polígonos, 11 lugares y 255 puntos comprobados en un commit antiguo. | Vigencia actual, cinco territorios sin puntos, significado de la capa y topología si la operación la necesita. Son puntos de manzanas, no polígonos. |
| S18 — Recursos | Recursos identificados en repositorios antiguos. | Uso vigente, originales que deben conservarse, documentos enlazados y archivos históricos; bloquea equivalencia final de recursos. |

Además falta comprobar el comportamiento real del sitio principal y del sitio de apoyo, y su coincidencia con los commits usados en el inventario. Las cifras geográficas no acreditan el estado vigente ni cantidades operativas.

Obtención recomendada: libro original XLSX con todas las pestañas relevantes, CSV UTF-8 complementario y PDF legible cuando formatos/fórmulas definan el programa. Pedir también archivos anteriores, pestañas ocultas/archivadas y documentos de destino. Registrar responsable, fecha de extracción, pestaña/GID, periodo y cantidades; resguardar originales fuera del repositorio, con copias separadas para revisión. No incluir credenciales ni fichas personales en esta propuesta.

## Decisiones necesarias

| Decisión | Recomendación | Cuándo resolverla |
|---|---|---|
| Primer flujo y extensión autorizada | Empezar por 3.0 y luego 3.1–3.2, sujeto a fuentes; confirmar quién revisa la entrega. | Antes de iniciar implementación. |
| Responsables y fuentes oficiales (D01–D03) | Un responsable por conjunto; determinar precedencia S01/S04/S11, S02/S16 y S05/S06/S14. Identificar historial completo disponible. | Antes de diseñar el conjunto afectado. |
| Visibilidad y edición (D04) | Matriz por conjunto: anónimo, usuario autenticado, editor y administrador. Información de hogares, restricciones, acceso virtual y datos individuales pendiente de decisión explícita. Mientras no exista, no exponerla. | Antes de API/consulta y permisos funcionales. |
| Identidad y grupos (D05) | Persona separada de cuenta Django; equivalencias revisadas por responsable, sin fusionar por nombre aproximado. Confirmar pertenencias y roles. | Antes de relaciones entre conjuntos. |
| Calendario y publicación (D06) | Mantener America/Montevideo; confirmar semana móvil/calendario, cancelaciones, programas especiales y cuándo una corrección o borrador se publica. No inferir reunión por día de semana. | Antes de salidas/reuniones y sus filtros. |
| Historial territorial (D07) | Distinguir situación conocida, eventos y campañas reales. Geometría simple antes de exigir GIS avanzado. | Antes de 3.6. |
| Archivos y enlaces (D08/D10) | Conservar originales y equivalencias de rutas; decidir almacenamiento de documentos, formato PDF y acceso individual tras inspección. | Antes de cada función y de su futura migración. |
| Edición especializada (D09) | Probar primero Admin; observar pasos y errores reales antes de autorizar React administrativo. | En revisión de cada incremento. |
| Sitio vigente (D11) | Revisar páginas/enlaces con lectura solamente y contrastar con el inventario. | Durante 3.0 y antes de declarar equivalencia final. |

Ya están decididos: conservar todo el historial disponible y mantener las tres funciones auxiliares. No se solicita volver a aprobarlo. Tampoco hace falta elegir alojamiento para implementar localmente; sí antes de despliegue.

## Migración real y cambio de sistema

Se recomienda dejarlos fuera de la primera autorización de Etapa 3. Cuando los modelos y fuentes estén confirmados, presentar un alcance de importación concreto por conjunto. Antes de alojar datos operativos debe comprobarse copia/restauración; el procedimiento está documentado, todavía no verificado localmente.

La autorización futura debe incluir ensayo en una base separada, comprobación previa sin escritura, importación transaccional repetible, procedencia y conciliación: filas fuente = importadas + excluidas con motivo + pendientes, también por periodo. Repetir no debe duplicar registros. Revisar muestras antiguas, actuales y futuras; campos sin destino permanecen en originales y en el informe de pendientes, sin descartarlos ni crear una tabla genérica para absorberlos.

Solo tras comparación y aceptación del responsable se propondrá el cambio de fuente oficial. No sincronizar Sheets permanentemente, reemplazar el sitio actual ni desplegar por efecto de una aprobación de modelos.

## Criterio de cierre de cada entrega

- Modelos y reglas trazables a fuentes inspeccionadas; pendientes explícitos.
- Administración usable por el responsable con permisos mínimos y sin superusuario.
- Pruebas PostgreSQL de reglas, relaciones, permisos positivos/negativos y CSRF cuando haya escritura.
- Consulta de extremo a extremo, en español, con fecha/hora correcta y revisión móvil cuando exista pantalla.
- Datos artificiales separados; cero importaciones reales sin autorización.
- Guía de uso y verificación actualizada, con limitaciones y decisión sobre el siguiente incremento.

La primera aprobación recomendada es **3.0 — inspección y cierre de requisitos**. Con sus resultados, confirmar **3.1–3.2 — catálogos mínimos y salidas**. Esta secuencia permite revisar un alcance concreto antes de crear tablas de dominio.
