# Piloto 4C — Vida y Ministerio y consulta pública

**Preparación técnica aprobada; piloto local habilitado, pendiente de confirmación del momento de inicio.** Sesión humana no iniciada. Usar la [lista previa del facilitador](inicio-piloto-4c.md) y entregar únicamente [consignas separadas al participante](consignas-piloto-4c.md). No hay tiempo máximo de aceptación: esta primera sesión establecerá una referencia real.

## Preparación del facilitador

- Usar únicamente `http://127.0.0.2:18001/`, con aviso **ENTORNO DE VALIDACIÓN — DATOS FICTICIOS**. No usar el sitio publicado ni el entorno habitual. La base de restauración no se sirve por HTTP.
- Un responsable, un facilitador observador y un coordinador técnico disponible. Registrar códigos, no nombres personales, en la documentación compartida. Entregar las claves ficticias en privado; no fotografiarlas ni copiarlas a las fichas.
- Perfil del responsable: **`uat_reuniones_a`**, editor de reuniones sin staff, superusuario ni consulta privada. Visitante: ventana privada independiente **sin iniciar sesión**. El coordinador puede usar `uat_privado` exclusivamente para consultar controles privados; no necesita superusuario para el piloto.
- Cuenta `uat_reuniones_b` reservada, sin uso simultáneo. Los demás perfiles permanecen como controles de la semilla; Predicación, catálogos y Organización quedan fuera de este piloto.
- Confirmar antes de empezar que la revisión coincide con la indicada en el informe de preparación y que nadie modificó UAT después de la comprobación técnica. Registrar conteos y fecha de los controles. No restablecer otra vez sin revisar y preservar el estado.
- Archivo local compatible: `C:\Users\David\Desktop\mwb_S_202611.pdf`. Referencia: **9–15 de noviembre de 2026; reunión el martes 10/11/2026, 19:30**, excepción de fecha confirmada. Comparar con el PDF, sin inventar contenido oficial. Si falta el archivo o no coincide su hash registrado, detener la importación y revisar.
- Título de trabajo **`UAT-PILOTO-VM-01`**. No existe inicialmente. La semilla está fechada en D, el día de preparación en Montevideo; no contiene reuniones de esa semana de noviembre. Si ya aparece ese título/semana, investigar antes de empezar.
- Personas disponibles: `Persona FICTICIA UAT01` a `UAT07` activas; UAT08 inactiva. No crear personas, importar nombres reales ni usar teléfonos. Todas las decisiones de asignación y necesidad de puestos siguientes son **de ensayo**, no reglas de la congregación.
- Copiar [la ficha vacía](observacion-piloto-4c.md) a una carpeta privada por sesión. Registrar tiempo activo y pausas por separado. Entregar una consigna cada vez; el resultado esperado es para el facilitador, no una solución que deba leer al participante antes de intentarlo.

Explicación inicial: «Estamos probando la aplicación, no tus conocimientos. Todo es de prueba. Intenta hacerlo como prepararías tu programa y cuéntanos qué esperabas encontrar. Puedes pedir ayuda; no hay un tiempo límite».

## Tarjetas de tareas

Cada tarea utiliza su fila de observación: inicio/fin, minutos activos, ayudas, errores y resultado. Estados iniciales **No ejecutado**. Si no puede continuar, registrar el bloqueo y la intervención; no reemplazar su resultado por el de una prueba técnica anterior.

### P01 — Iniciar sesión y encontrar el editor

- **Objetivo/estado:** acceso desde portada anónima; no hay un editor abierto.
- **Perfil:** `uat_reuniones_a`.
- **Consigna:** «Inicia sesión con la cuenta de prueba y encuentra dónde preparar Vida y Ministerio».
- **Esperado/aprobación:** encuentra la sección y su edición con su perfil; no requiere Django Admin ni permisos superiores.
- **Observar:** localización de Iniciar sesión, comprensión del cambio entre consulta y edición, retrocesos y ayudas. No registrar la contraseña.

### P02 — Crear e importar la semana

- **Objetivo/estado:** no existe `UAT-PILOTO-VM-01`; Guía disponible, semana libre.
- **Perfil:** editor.
- **Consigna:** «Prepara la semana del 9 al 15 de noviembre usando la Guía. Esta reunión será el martes 10 a las 19:30. Ponle el título de prueba indicado».
- **Esperado/aprobación:** Nuevo programa → Precargar desde la Guía (PDF) → año 2026 → Analizar Guía → elegir semana y fecha/hora → Preparar esta semana en el editor. No se guarda al analizar. Cualquier aviso de existente requiere comprobar el estado, no confirmarlo por costumbre.
- **Observar:** elección de semana frente a fecha de reunión, claridad de los botones y del año, si distingue preparar de guardar. El facilitador no ejecuta estos pasos por adelantado.

### P03 — Revisar el contenido importado

- **Objetivo/estado:** programa preparado en navegador, todavía sin guardar.
- **Perfil:** editor.
- **Consigna:** «Comprueba con la Guía que están las secciones y las actividades en orden, con sus referencias y minutos. Indica cualquier diferencia».
- **Esperado/aprobación:** apertura, tres secciones y cierre reconocibles, contenido completo y orden coherente con el PDF. El ensayo técnico previo detectó 16 actividades y 15 puestos en esa semana: sirve como referencia de contraste, **no como cantidad obligatoria del sistema**. No inventar duraciones que no estén en la Guía; el horario final puede quedar pendiente.
- **Observar:** navegación mediante Ir a sección, legibilidad, comprensión de tipos, duración pendiente y cálculo de horarios. Si encuentra contenido oficial dudoso, registrarlo sin corregirlo mediante suposición.

### P04 — Asignar personas y clasificar puestos

- **Objetivo/estado:** puestos sugeridos sin participantes; clasificación pendiente.
- **Perfil:** editor.
- **Consigna:** «Completa participantes de prueba y decide qué puestos son necesarios. Deja tres casos identificados para revisar después: uno Por definir con persona, otro necesario sin persona y otro opcional sin persona».
- **Datos del ensayo:** primeros tres puestos en orden, identificados por actividad y rol en la ficha: A = Por definir con UAT01; B = Sí, sin persona; C = No, sin persona. Resto: Sí con personas activas ficticias, alternando UAT01–07. No cambiar los roles oficiales para fabricar una regla de publicación.
- **Esperado/aprobación:** selecciona personas existentes, conserva roles, distingue Por definir/Sí/No y localiza pendientes. UAT08 no se usa. Historial y búsqueda pueden consultarse si ayudan; no hay que crear historial artificial.
- **Observar:** tiempo para encontrar personas, número de clics/retrocesos, etiquetas ambiguas, si encuentra Siguiente puesto pendiente y comprende que persona asignada y clasificación son decisiones distintas.

### P05 — Preparar apoyo

- **Objetivo/estado:** bloque de apoyo sin completar.
- **Perfil:** editor.
- **Consigna:** «Asigna a UAT06 al apoyo de audio del ensayo y revisa qué otras funciones aparecen».
- **Esperado/aprobación:** apoyo visible y seleccionado. Las otras funciones se revisan; no se declaran obligatorias por aparecer como pendientes. No introducir datos privados.
- **Observar:** localización del bloque, selección de persona y comprensión de los avisos informativos frente a errores bloqueantes.

### P06 — Guardar, cerrar y retomar

- **Objetivo/estado:** A/B/C identificados, programa incompleto a propósito.
- **Perfil:** editor.
- **Consigna:** «Guarda el borrador, cierra esta pestaña y vuelve a encontrarlo para seguir trabajando».
- **Esperado/aprobación:** confirmación de guardado, reapertura desde Ver borradores y programas. Conserva tipos, secciones, orden, referencias, duraciones, roles, participantes, vacantes A/B/C y audio. No aparece públicamente.
- **Observar:** distinción entre guardado y publicado, mensaje de cambios sin guardar, facilidad para encontrar el borrador. Antes de cerrar, el facilitador registra su estructura/puestos como referencia sin sustituir la tarea del responsable.

### P07 — Vista previa y pendientes de publicación

- **Objetivo/estado:** borrador reabierto con A/B/C.
- **Perfil:** editor; visitante para contrastar ausencia.
- **Consigna:** «Revisa cómo quedaría y descubre qué falta para poder publicarlo».
- **Esperado/aprobación:** vista previa integrada y retorno al editor sin pérdida. Intento explícito de publicación solo en UAT: A Por definir bloquea incluso con persona. Clasificar A como Sí; B necesario vacío sigue bloqueando. Completar B con UAT02; C opcional vacío no bloquea por sí solo. El resto debe estar clasificado y los necesarios completos.
- **Observar:** si encuentra el puesto señalado, entiende mensajes y conserva valores tras rechazo. Registrar cada ayuda; no provocar otros errores innecesarios.

### P08 — Publicar el programa ficticio

- **Objetivo/estado:** A/B resueltos, C opcional, programa revisado.
- **Perfil:** editor y visitante.
- **Consigna:** «Cuando lo consideres completo, publícalo y comprueba qué ve alguien sin iniciar sesión».
- **Esperado/aprobación:** publicación mediante confirmación expresa. En ventana privada y fechas de noviembre aparece el programa completo; no aparecen borradores, edición ni acceso virtual privado. No evaluar la ausencia en el mes actual como fallo si aún no se seleccionó noviembre.
- **Observar:** claridad de la confirmación, diferencia entre vista previa y publicación, comprensión de avisos de apoyo. Registrar el programa/participantes publicados para la comparación posterior.

### P09 — Corregir sin retirar lo publicado

- **Objetivo/estado:** P08 publicado; visitante mantiene una vista de referencia.
- **Perfil:** editor y visitante.
- **Consigna:** «Cambia la primera asignación de UAT01 a UAT07. Comprueba lo que ve el visitante mientras preparas el cambio, revísalo y confirma la corrección».
- **Esperado/aprobación:** antes de confirmar, el visitante sigue viendo la versión anterior. Vista previa permite revisar el cambio. Cancelar una primera confirmación no modifica lo público; aceptar Publicar corrección sustituye el programa completo. No retirar ni cancelar la reunión.
- **Observar:** aviso de cambios sin guardar, comprensión de Publicar corrección y comportamiento al cancelar. No pedir un guardado paralelo de borrador para un publicado: no existe versionado persistente paralelo.

### P10 — Encontrar fechas y leer como visitante

- **Objetivo/estado:** control publicado en D y programa de noviembre publicado por P08/P09.
- **Perfil:** visitante sin sesión, en contexto separado.
- **Consigna:** «Desde la portada encuentra Vida y Ministerio. Consulta el programa preparado, cambia a otra fecha y vuelve. Encuentra una actividad y quién la tiene asignada».
- **Esperado/aprobación:** navegación y Más fechas permiten llegar a noviembre y a D; fecha, secciones, actividades, roles y nombres se entienden. No exige que noviembre sea la próxima reunión en cualquier día del año.
- **Observar:** descubrimiento de filtros y retorno a portada, legibilidad de referencias, identificación de participantes y posible confusión entre fechas/control/programa de trabajo.

### P11 — Distinguir información pública y privada

- **Objetivo/estado:** programa P09 y control `UAT-entre_semana-publicado` de la semilla; marcador privado ficticio ya existente en el control.
- **Perfil:** visitante; coordinador con `uat_privado` para contraste independiente, nunca para facilitar edición al responsable.
- **Consigna:** «Indica qué información puedes consultar sin sesión y si ves opciones para editar o datos de conexión privados».
- **Esperado/aprobación:** títulos, asignaciones y notas públicas visibles; acceso virtual y datos personales de contacto ausentes. Coordinador confirma por separado que el control privado existe y no se perdió; no lee claves ni muestra su valor en las fichas. No se agrega privado al programa piloto para preparar esta prueba.
- **Observar:** interpretación del contenido por el visitante, cualquier indicio de exposición. Si hay exposición privada o datos reales, detener y registrar incidencia crítica sin difundirlos.

### P12 — Consulta móvil

- **Objetivo/estado:** programa P09 publicado; variante de dispositivo acordada y autorizada.
- **Perfil:** visitante.
- **Consigna:** «Consulta la fecha, una actividad y sus participantes en la pantalla de teléfono; cambia la fecha y vuelve».
- **Esperado/aprobación:** texto y controles utilizables, sin contenido perdido o desplazamiento lateral innecesario. Anotar si es simulación de escritorio o teléfono físico; no equipararlos.
- **Observar:** orientación, navegador, zoom, tamaño, gestos, tabla/participantes y navegación. Si no hay opción física autorizada, dejar **Bloqueado/Pendiente** el teléfono real; puede evaluarse la ventana de 390×844 etiquetada como simulación.

## Accesibilidad manual — preparada, no ejecutada

Registrar cada subcaso de forma independiente en la ficha. No deducir que pasó porque una prueba automatizada anterior lo hizo.

1. **Zoom nativo 200 %:** abrir el menú real del navegador y ajustar hasta que indique 200 %. Registrar indicador, resolución y tamaño de ventana; no usar CSS como sustituto. En consulta y editor, recorrer fecha, participantes, acciones y mensajes. Comprobar que no quedan ocultos ni solapados. Restaurar el zoom al terminar.
2. **Teclado:** sin ratón, usar Tab/Shift+Tab, Enter/Espacio y flechas en los controles nativos. Abrir selector de persona, buscar, seleccionar y cerrar historial con Escape. Registrar orden del foco, elementos inaccesibles y si vuelve al control de origen; no forzar atajos que no ofrece el componente.
3. **Foco visible:** seguirlo en encabezado, navegación de secciones, personas, vista previa y mensajes. Provocar únicamente el pendiente A/B acordado; comprobar conservación de valores y si el mensaje permite localizar/corregir el puesto. Si se necesita ayuda del facilitador, registrarla.
4. **Lector de pantalla:** acordar Narrador de Windows o el lector ya instalado y registrar versión/experiencia del operador. Activarlo desde la configuración o acceso directo disponible; comprobar encabezados, nombres/roles de controles, estado Necesario para publicar y lectura de errores. No instalar otro lector ni declarar éxito por inspeccionar el árbol de accesibilidad. Si no hay operador/herramienta disponible, marcar pendiente.
5. **Impresión física:** desde la consulta pública del programa ficticio, abrir Imprimir, elegir papel A4 o Letter disponible y revisar la vista previa; imprimir en dispositivo autorizado. Comprobar todas las actividades, participantes, notas, cortes y ausencia de privados. Registrar impresora, papel, escala, márgenes y páginas. Guardar PDF virtual no cuenta como impresión física.

## Dispositivos y acceso

La preparación actual permite solo uso local en este equipo. Pantalla de escritorio recomendada para preparar la reunión; ventana de 390×844 para una comprobación móvil simulada, identificada como tal.

Alternativas para un **teléfono físico**, ninguna implementada:

| Alternativa | Ventaja | Límite y aprobación necesaria |
|---|---|---|
| Navegación remota por USB mediante herramientas ya disponibles, si el dispositivo lo permite | Puede mantener UAT en loopback, sin LAN/Internet | Requiere comprobar primero compatibilidad y que el origen/Host siga siendo127.0.0.2; no asumir que funciona. Acordar dispositivo, herramienta y política de depuración antes de configurarlo. |
| Línea base ficticia en otro equipo de prueba accesible al teléfono dentro de una red aislada | Evalúa navegador móvil real | Requiere preparación y aprobación nueva; cambia el alcance de red y exige revisar Host/CSRF/firewall y seguridad del acceso. No abrir puertos ahora. |
| Emulación de ventana en este equipo, mientras se decide lo físico | Disponible sin ampliar red | Evalúa composición y navegación de escritorio; **no valida** tacto, navegador o lector móvil real. |

No usar enlaces públicos, túneles de Internet, direcciones LAN ni sincronización de credenciales para resolver esta limitación sin aprobación.

## Cierre y criterio de evaluación

Preguntar: «¿Podrías preparar el siguiente programa sin ayuda? ¿Qué fue difícil? ¿Qué resultó más claro o más lento que en Excel? ¿Qué impediría usarlo?». Registrar respuestas sin atribuir recomendaciones al participante que no haya expresado.

Cada tarea tiene resultado funcional y autonomía separados. Una ayuda no convierte automáticamente una tarea técnicamente correcta en fallo; sí debe quedar cuantificada. Diferenciar defecto técnico, dificultad de uso y preferencia. Sin umbral de minutos en esta primera sesión.

Para recomendar aceptación del alcance: programa conservado al retomar, publicación validada, corrección sin desaparición ni pérdida, consulta comprensible y ausencia de exposición privada; cualquier problema crítico debe resolverse y reensayarse. No declarar aceptados móvil físico, lector o papel si no se ejecutaron. El facilitador presenta los resultados al usuario, que decide aceptación y siguiente etapa. Producción sigue siendo una decisión distinta.

Archivar resultados y estado antes de otra sesión. No limpiar automáticamente al cerrar; no reutilizar las credenciales/sesiones de 4B. No hacer conciliaciones ni modificar datos operativos.
