# Avance y estado actual de Cartelera Digital

Este documento conserva la revisión inicial del 18/11. La recuperación del entorno, consolidación Git y regresión posteriores se documentan en el [cierre integral del 18–19/11](cierre-operativo/README.md); no interpretar el estado inicial como el actual de los servidores.

**Fecha de revisión: 18/11/2026 — America/Montevideo.** Última implementación documentada: 02/11/2026. Revisión del código local, Git, documentación y evidencias conservadas; comprobaciones frontend actuales y consulta HTTP al entorno técnico. No se ejecutó una nueva auditoría completa ni se consultó la base operativa.

## 1. Conclusión

La aplicación está en **Etapa 3 avanzada: módulos principales implementados, con estabilización técnica realizada y aceptación operativa pendiente**. Existe una cartelera pública y edición integrada por permisos, además del panel para encargados. No hay aprobación de uso operativo ni despliegue documentado.

La siguiente prioridad es cerrar un recorrido semanal con los responsables, corregir los problemas concretos que aparezcan y revisar los datos que impiden publicar los programas existentes. La consolidación de la implementación en Git debe acompañar ese cierre. Agregar funciones importantes ahora ampliaría lo pendiente de validar.

Las menciones históricas a «Entrega 4» y «4C» corresponden a validación y aceptación; no significan que se haya avanzado al alojamiento o producción.

## 2. Arquitectura conservada

- Un repositorio, con `backend/` y `frontend/`.
- Django + Django REST Framework, PostgreSQL y Django ORM.
- React + TypeScript + Vite; Leaflet para el mapa.
- Autenticación de Django mediante sesiones y protección CSRF.
- Aplicaciones de dominio: congregación, reuniones, predicación y organización.
- Reglas y autorizaciones en Django. Formularios y componentes reutilizados en la interfaz.
- Django Admin para configuración avanzada; edición cotidiana dentro de la cartelera y gestión general desde Administración.

No se introdujeron microservicios, Docker como requisito, Kubernetes, Redis o Celery. La preparación de alojamiento conserva la opción de una VM Linux con Nginx, Gunicorn, PostgreSQL y systemd, sin SDK de Oracle dentro de la lógica funcional.

## 3. Funciones implementadas y pendientes por área

| Área | Implementado | Qué falta cerrar |
|---|---|---|
| Consulta pública | Portada y navegación basadas en la cartelera original; programas, nombres, filtros e históricos; impresión y PDF de predicación | Aceptación de consulta y legibilidad con responsables y dispositivos reales; revisar vigencia de la información |
| Vida y Ministerio | Editor de una pantalla, edición por renglón, encabezado, referencia semanal, secciones, actividades variables, temas, roles, personas, apoyo, duración y horarios calculados | Ensayo humano completo y confirmación práctica de los formatos y excepciones habituales |
| Guía de Actividades | Importación PDF compatible, reconocimiento de semanas y precarga de actividades y puestos | Revisar cada importación antes de publicar; no se garantiza interpretar cualquier PDF ni se inventan contenidos oficiales |
| Puestos A02 | Necesario / Opcional / Por definir, persistencia, auditoría y bloqueo de publicación cuando corresponde | Clasificar los puestos de programas importados y completar los necesarios; aprobación operativa pendiente |
| Reunión Pública | Editor específico, actividades, participantes, apoyo, duraciones, vista previa y ciclo de publicación | Validación humana después de Vida y Ministerio y revisión de los programas importados incompletos |
| Predicación | Editor semanal; presencial y telefónica; creación, reutilización, participantes, lugares y territorios; borradores, publicación, corrección y PDF | Validación humana del flujo semanal y revisión de conductores, lugares y correspondencias pendientes |
| Selección e historial | Búsqueda de personas, teclado e historial de asignaciones al seleccionar; retorno de foco y cancelación | Comprobar comodidad y tiempos con usuarios; el historial muestra asignaciones guardadas, no confirma realización |
| Territorios | Entidad independiente, asignación a salidas, polígonos y colores, códigos visibles, selección, ficha y límites regionales de zoom/desplazamiento | Validación de los límites con responsables y revisión de uso en teléfono físico |
| Vistas del mapa | Asignaciones por periodo, último trabajo registrado y campañas según permisos | Datos de trabajo/campañas revisados para que las métricas tengan utilidad operativa; una salida planificada no prueba que se trabajó el territorio |
| Manzanas y teléfonos | Manzanas relacionadas a territorio, números separados y autorización por conductor/día | Carga y mantenimiento autorizados de los datos necesarios; no hay listas telefónicas reales cargadas por esta revisión |
| Personas y grupos | Catálogo de personas, responsables de grupos e integrantes; nombres disponibles para asignaciones | Conciliación de identidades, revisión de vínculos y de cuentas cuando se prepare el uso operativo |
| Limpieza, responsabilidades y precursores | Consulta y gestión desde la app mediante los formularios existentes | Revisión de los registros importados y prueba cotidiana con sus responsables |
| Mi ficha | Ficha propia, grupos y asignaciones, derivada de la identidad de sesión | Vinculación correcta y autorizada de cuentas/personas para un uso real |
| Administración | 18 tareas con lista, crear y editar por renglón; permisos por tarea; Admin avanzado | Consolidación Git y aceptación práctica del flujo completo |
| Exhibidores | Modelos y tarea administrativa conservados | Página pública suspendida por decisión del usuario; su ausencia no es un fallo pendiente |

La valoración del usuario de que la edición por renglón resulta cómoda está registrada. No equivale a haber completado una sesión operativa ni permite afirmar que el flujo sea más rápido que Excel sin medirlo.

## 4. Comportamiento de edición y publicación

- Guardado **explícito** de programa completo o semana; las filas facilitan editar, pero no constituyen transacciones independientes.
- Borradores incompletos permitidos. La publicación aplica reglas de Django y exige confirmación.
- Puestos Por definir bloquean publicación; un puesto necesario sin participante también. Un puesto opcional puede quedar vacío.
- Programas vacíos, plantilla flexible y programa anterior como base son modalidades distintas.
- Reutilizar limpia datos variables y privados por defecto; conservar campos no sensibles requiere selección explícita. El original permanece independiente.
- La versión publicada permanece visible mientras se prepara o previsualiza una corrección. Solo se sustituye al confirmar su publicación.
- Retirar y cancelar son acciones separadas de eliminar. Los borradores y sus componentes respetan permisos y auditoría.
- Conflictos de edición devuelven 409 y conservan el formulario local.
- Recuperación de cargas, mensajes de guardado comprensibles, protección de cambios pendientes, resumen de errores y foco al terminar de editar.

Limitaciones deliberadas: sin autoguardado, sin historial de versiones completas recuperables y sin borrador paralelo persistente de una corrección publicada. Cerrar la página y descartar una corrección pierde esos cambios locales. La auditoría no sustituye una copia de seguridad.

## 5. Política pública y privada vigente

Programas y nombres son públicos. La **dirección del punto de encuentro presencial es pública**, incluida en consulta, vista previa y PDF. Se actualizó también la clasificación de ese campo en los formularios; no se trata de publicar cualquier domicilio personal.

Continúan restringidos teléfonos/contactos, accesos virtuales, enlaces privados, notas privadas y direcciones No llegar. Los textos destinados a notas públicas necesitan revisión de contenido por sus responsables: ningún control de campos puede saber automáticamente si se pegó un dato personal en texto libre.

Los teléfonos de predicación telefónica requieren cuenta vinculada a persona activa, conductor asignado, salida telefónica publicada, día de la salida en America/Montevideo y territorios correspondientes. Ser auxiliar, personal, administrador o superusuario sin esa asignación no basta. «Virtual» quedó unificada con «telefónica».

Estas reglas tienen pruebas backend documentadas; hoy no se ejecutó otra matriz completa de seguridad.

## 6. Datos: separar los entornos

### Base local con carga pública parcial

La carga documentada de octubre dejó, entre otros conjuntos, 56 territorios, 255 puntos de manzanas, 78 personas, cinco grupos y 78 pertenencias; ocho borradores de Vida y Ministerio y tres de Reunión Pública; 25 borradores de predicación; 20 apoyos, cinco semanas de limpieza, 18 responsabilidades y diez precursores vinculados por coincidencia exacta.

**Son cifras históricas de carga, no un recuento actual del 18/11.** No se abrió esa base para este informe. No equivalen a una migración completa, a programas revisados ni a una cartelera vigente; las fechas y fuentes requieren revisión. No existe sincronización automática con el sitio anterior.

El último diagnóstico de reuniones registraba **130 puestos**: 55 con persona y 75 sin persona; los 130 mantenían la clasificación Por definir. Las cantidades se superponen: no son 205 registros ni se puede concluir que los 75 deban ser obligatorios. A02 fue aceptado como técnicamente completado y su migración se aplicó conservando las asignaciones, pero su aceptación operativa sigue pendiente.

El plan privado de conciliación agrupa **123 apariciones**: 76 variantes textuales, 37 ambiguas, ocho sin candidato y dos marcadores que no representan personas. Dentro de esas 123 hay 32 apariciones sin destino físico; no se suman otra vez. Confirmar una identidad no autoriza crear una persona o un registro de apoyo/asignación. El plan está aprobado para revisión, **no para aplicación**.

### Entorno técnico de las últimas implementaciones

Dirección: `http://127.0.0.4:18004/`. Base: `cartelera_admin_figma_20261101`.

La última carga verificada dejó **56 territorios públicos activos** del repositorio original y dos territorios ficticios conservados inactivos. Las otras 18 tablas de negocio permanecieron intactas. Personas y programas de este entorno son de ensayo. Los 255 puntos de manzanas de la carga anterior **no se importaron a este entorno** con los 56 polígonos.

Este entorno acumula ensayos; no es una semilla limpia de aceptación. Los programas ficticios pueden conservar vínculos a territorios ficticios inactivos; no se inventaron equivalencias con los territorios reales.

La migración `predicacion.0006_direccion_encuentro_publica` cambia solo etiquetas y ayuda, sin SQL de columnas ni valores. Su aplicación quedó documentada en la base técnica y las pruebas, no en UAT ni la base operativa. Esto requiere revisar coherencia de entornos antes de promover una versión.

### UAT del piloto 4C

Dirección documentada: `http://127.0.0.2:18001/`. Base: `cartelera_validacion_operativa`.

Su preparación y la corrección del falso positivo de zonas horarias están documentadas. No se restableció ni consultó hoy. Las verificaciones de entrada y la disponibilidad deben comprobarse nuevamente antes de una sesión. No se asignan a esta base las cargas ni las pruebas del entorno `.4`.

## 7. Verificaciones: qué es actual y qué es evidencia histórica

| Fecha / comprobación | Resultado | Alcance |
|---|---|---|
| 18/11: TypeScript (`npm run check`) | Aprobado | Código actual, sin compilar el sitio ni conectar bases |
| 18/11: pruebas de formularios | 27/27 aprobadas | Helpers, comparaciones, errores y lecturas |
| 18/11: calendario | 1/1 aprobada | Fechas civiles y zona Montevideo |
| 18/11: HTTP del entorno `.4` y su API territorial | No accesibles en esta comprobación | No se inició el servidor; no determina por sí solo si PostgreSQL está detenido |
| 02/11: última suite Django conservada | 170 aprobadas; sin cambios de modelos pendientes | PostgreSQL aislado; no repetida hoy |
| 02/11: TypeScript/Vite | Compilación aprobada | Compilado técnico separado; aviso de paquete principal de alrededor de 501 kB |
| 02/11: revisión funcional general | 503 comprobaciones de navegador aprobadas | Anterior a las últimas modificaciones de dirección/mapa |
| 02/11: dirección pública y mapa de pantalla completa | 112 comprobaciones aprobadas | 18 nuevas, nueve de herramientas y 85 de consulta pública |
| 02/11: carga de territorios y límite regional | 44 comprobaciones aprobadas | 17 regionales y 27 regresiones con los 56 territorios |

Los grupos de comprobaciones se solapan; no se suman para calcular un porcentaje de calidad o funcionalidades. Los manifiestos y el log de 170 pruebas siguen presentes. La nueva evidencia frontend se guardó en `datos-locales/informe-estado-20261118/`.

El fondo de calles tuvo una respuesta HTTP 200 verificada sobre una sola tesela en noviembre. La mayoría de pruebas del mapa usan imágenes simuladas para no cargar al proveedor. No se comprobó hoy su disponibilidad, ni se debe inferir de las capturas simuladas que todo el callejero está siempre disponible.

Quedan pendientes sesiones reales con responsables, teléfono físico, lector de pantalla, zoom nativo y revisión práctica de impresión. Las pruebas automáticas y de viewport no sustituyen esas comprobaciones.

## 8. Estado de Git y mantenimiento

Base actual: **`68ff42f`**, commit del 30/10/2026. Al comienzo de esta revisión había **26 archivos versionados modificados y 29 rutas sin versionar**. Algunas rutas son directorios que agrupan muchos archivos. Este informe añade otra ruta documental.

La implementación posterior del administrador, refinamientos, cambios del mapa, política de dirección pública, pruebas, migración 0006 e informes continúan en el directorio de trabajo. La documentación de 4C y sus herramientas también tiene cambios previos que deben mantenerse separados.

Esto dificulta reproducir y recuperar la versión actual únicamente desde el historial de Git. Recomiendo revisar y consolidar los cambios locales antes de ampliar funciones. La propuesta de agrupación es:

1. Componentes compartidos y editores por renglón, con sus pruebas relacionadas.
2. Dirección pública: backend, etiquetas/migración y pruebas de la política autorizada.
3. Mapa de pantalla completa y navegación regional, estilos y pruebas.
4. Documentación de continuidad/estado, manteniendo el trabajo anterior de 4C en un conjunto separado.

Hay archivos compartidos entre esos cambios: los commits deben prepararse revisando las diferencias, no añadiendo el directorio entero automáticamente. No se creó ningún commit ni se hizo push en esta revisión.

Las rutas comprobadas de datos locales, capturas, sesiones y `.env` reales no están versionadas. Esto es una comprobación de rutas conocidas, no una auditoría exhaustiva de secretos. Respaldo, datos personales, contraseñas y planes privados deben permanecer fuera de Git.

También conviene actualizar los documentos de uso más antiguos: algunos párrafos históricos aún describen pantallas o decisiones anteriores. La continuidad y los informes de las últimas entregas deben prevalecer; este informe enlaza el estado actual sin borrar los antecedentes.

## 9. Alojamiento y copias

Oracle Cloud Always Free sigue siendo la preferencia documentada, con objetivo de coste de alojamiento **USD 0/mes**. No se verificaron hoy disponibilidad, condiciones o cuotas; ese importe es un objetivo, no una garantía de capacidad o servicio.

La arquitectura y procedimientos están preparados para Ubuntu, Nginx, Gunicorn, PostgreSQL local, systemd, origen HTTPS único y configuración mediante variables. Existen herramientas y documentación de respaldo/restauración y ensayos Linux históricos. Sigue pendiente completar la integración Nginx de la entrega de importación y, posteriormente, la validación del servidor final.

Faltan región y capacidad elegidas, dominio o solución temporal autorizada, infraestructura, HTTPS válido, renovación, servicios, seguridad de red y mantenimiento del servidor real. No hay autorización vigente para crear recursos ni desplegar.

Las copias externas siguen siendo un bloqueo de producción: debe existir una copia automática cada 24 horas, cifrada antes de transferirse, con retención configurable, destino externo y **una restauración completa comprobada desde ese destino**. Las copias y restauraciones locales verificadas no cumplen por sí solas ese requisito. Proveedor y conexiones externas siguen pendientes.

## 10. Prioridades recomendadas

| Orden | Prioridad | Trabajo | Criterio de cierre |
|---|---|---|---|
| 1 | Alta | Consolidación local de Git y punto recuperable | Cambios revisados, privados excluidos, commits coherentes y versión identificada; sin push |
| 2 | Alta | Recuperar disponibilidad del entorno técnico | Base/rol/aislamiento confirmados, servidor `.4` accesible, aviso correcto y catálogo de territorios comprobado |
| 3 | Alta | Validación operativa de Vida y Ministerio | Responsable completa una semana desde Guía hasta publicación/corrección ficticias; registro real de dudas, ayudas, errores y autonomía |
| 4 | Alta | Revisar datos y clasificación de puestos | Recuentos actualizados mediante revisión autorizada; decisiones explícitas y trazables, sin conciliación automática |
| 5 | Alta | Validar Reunión Pública y Predicación | Recorrido completo con responsables después de evaluar Vida y Ministerio |
| 6 | Media | Teléfono físico, accesibilidad e impresión | Problemas concretos registrados y corregidos; sin confundir simulación con sesión real |
| 7 | Baja / posterior | Generador de esquinas | Fuente de calles y cruces elegida y diseño funcional aprobado; conservar entrada manual para excepciones |
| 8 | Etapa futura | Alojamiento y copia externa | Aprobación independiente, requisitos de producción y recuperación satisfechos |

El generador de esquinas **no está implementado**. La idea acordada es seleccionar calle principal y después un cruce válido. La dirección manual actual permite operar mientras se define esa fuente. También siguen fuera del alcance nuevas automatizaciones de asignación, un editor cartográfico avanzado o un sistema complejo de versionado.

## 11. Próximo bloque concreto

Recomiendo **cerrar el uso semanal de Vida y Ministerio con un responsable**, precedido por consolidación local y controles del entorno. Debe comprobar creación/importación, actividades y puestos, participantes, apoyo, guardar y retomar, vista previa, validaciones, publicación ficticia y corrección conservando la versión anterior.

La sesión debe medir lo que la automatización no resuelve: cuánto cuesta preparar el programa, dónde necesita ayuda la persona y qué operación resulta más difícil que en Excel. Se corrigen primero esos problemas antes de ampliar el alcance a los otros editores.

Para recuperar el servidor técnico, el procedimiento documentado desde la raíz es:

```powershell
backend/.venv/Scripts/python.exe datos-locales/admin-figma-20261101/entorno.py servir
```

Antes de ejecutarlo se debe confirmar la configuración técnica y las guardas. No utilizar la acción `preparar`, no restablecer UAT ni tratar la base acumulada de ensayo como una semilla limpia. No se ejecutó ese arranque en esta revisión.

## Referencias del proyecto

- [Continuidad local](continuidad-local.md).
- [Administrador y edición por renglón](implementacion/admin-figma/README.md).
- [Cierre funcional técnico anterior](cierre-funcional-local.md).
- [Dirección pública y mapa completo](implementacion/mapa-direccion-publica.md).
- [Carga de los 56 territorios y región](implementacion/territorios-publicos-region.md).
- [Carga pública parcial y pendientes](carga-publica-inicial.md).
- [Validación con responsables y revisión de datos](preparacion-validacion-responsables.md).
- [A02](implementacion-a02-validacion.md), [identidades](revision-identidades-responsables.md), [entrada del piloto](validacion-operativa/inicio-piloto-4c.md).
- [Alojamiento](decisiones-alojamiento.md), [copias](copias-seguridad.md).

Esta revisión solo produjo documentación y resultados de pruebas frontend. No modificó funcionalidades, estilos, cuentas, permisos, datos de negocio, servicios o despliegues.
