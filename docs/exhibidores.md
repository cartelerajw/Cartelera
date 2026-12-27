# Arreglos de exhibidores

Abrí **Vistas y filtros** para cambiar de vista, buscar turnos o elegir un día. Al plegar la barra se mantienen la búsqueda y la fecha. El número entre paréntesis indica cuántos filtros siguen activos.

## Preparar los turnos

1. En **Exhibidores → Nuevo turno**, elegí fecha, hora de inicio y fin.
2. Elegí **Solo esta fecha**, **Cada semana**, **Todos los días** o **Elegir otras fechas**. Por ejemplo, para los martes de enero de 2027 indicá el 5 de enero, **Cada semana** y el 31 de enero como final. Revisá las fechas antes de guardar. Se preparan los días 5, 12, 19 y 26.
3. Agregá puntos con **Agregar ubicación**. En cada punto podés elegir distintas personas. Usá **Otro horario** si todo se repite con el mismo equipo en otra franja.
4. Revisá el total y guardá los borradores. Dos puntos en cuatro martes dan ocho borradores independientes. Para equipos diferentes dejá vacantes y completá cada turno después o armá tandas separadas.
5. En **Ver borradores**, editá lo pendiente y seleccioná los arreglos que quieras publicar. Revisá y confirmá. La repetición termina en la fecha elegida. Cada arreglo conserva su propia fecha y se puede editar solo o en conjunto.

**Por horario** reúne los puntos simultáneos. **Por punto** agrupa los turnos habituales de cada día y ubicación. Abrí una tarjeta para editar, copiar el resumen de los turnos visibles o repetir sus horarios con una nueva fecha. La copia propone una semana después, conserva el primer cupo y deja libres las plazas.

**Especial → Nuevo evento especial** permite preparar varias fechas, puntos y horarios. El nombre público agrupa los turnos del evento en el período consultado. Para distinguir dos ediciones usá nombres diferentes. Para cambiar los puntos o franjas de un día, agregá otra tanda desde el evento. Se proponen cuatro personas por punto para eventos y dos para turnos habituales. El cupo sirve para calcular vacantes y no bloquea la publicación.

## Editar varios turnos

1. Abrí **Administración → Turnos de exhibidores** o **Exhibidores → Ver borradores**. Podés buscar por nombre, lugar, horario, evento o nota pública. En **Filtros y orden** combiná fechas, lugar, estado, vacantes y tipo. Los resultados incluyen todas las páginas.
2. Agrupá por fecha, horario, lugar, evento o estado, o elegí **Sin agrupar**. El orden elegido se aplica dentro de cada grupo. Cambiar el orden conserva la selección. Cambiar un filtro la limpia.
3. Marcá turnos individuales, la cabecera de un grupo o la casilla junto al total. Los cancelados se editan individualmente.
4. Elegí **Editar seleccionados**. Marcá solo los campos que querés cambiar. Podés agregar o quitar una persona del equipo titular sin reemplazar a los demás. La lista de turnos publicados muestra a los participantes previstos tras las sustituciones. Para modificar un reemplazo usá **Coordinar**.
5. En **Revisar cambios**, comprobá los valores y la lista de turnos. Cambiar la fecha coloca a todos en el mismo día. Dejar vacío un texto marcado lo borra. Revisá los turnos simultáneos si agregás una persona.
6. Confirmá para guardar hasta 500 turnos juntos. Los publicados cambian de inmediato y los borradores siguen en borrador. Si un turno cambió desde que abriste la lista, tiene un seguimiento incompatible o el cambio genera un duplicado, se rechaza el lote completo. Para publicar seleccioná solo borradores, hasta 50 por vez.

## Coordinar

- En un turno publicado, **Coordinar → No va** permite dejar un lugar libre o elegir un sustituto solo para esa fecha. Confirmá los cambios que se verán en la cartelera. La asignación original se conserva. **Editar** permite cambiar la lista base, lugar, horario, evento o estado.
- A partir del día del turno, registrá **Fue** o **No fue** para la persona prevista. Revisá las asistencias y los avisos antes de quitar un titular. Un turno con asistencia registrada no se puede mover mientras mantenga ese registro.
- **Disponibilidad** prepara un texto editable con las vacantes de la selección. Considera coincidencias parciales del mismo día, punto y evento. Para el recuento público se distinguen nombres, por lo que dos personas homónimas pueden requerir revisión manual.
- En **Administración → Personas** elegí la congregación o buscá en **Todas las congregaciones** antes de crear una ficha. En **Información privada** podés editar teléfono, trato, vía de aviso y nota según tus permisos. Los turnos permiten seleccionar participantes activos de cualquier congregación de este directorio.
- Si falta una congregación, entrá en **Administración → Otras congregaciones → Agregar congregación**. Guardá el nombre y elegí **Ver personas**. Al usar **Agregar persona** desde esa lista queda seleccionada su congregación. Para vincular una ficha existente buscala en **Todas las congregaciones** y editá su campo **Congregación**.
- En **Avisos** elegí un día o todos y ajustá el texto de la tanda. Podés usar `{nombre}`, `{fecha}`, `{horario}`, `{punto}`, `{companeros}` y alternativas como `{hermanito|hermanita}`. El texto editado dura mientras tengas abierta esa vista. La marca **Ya avisé** queda guardada por participante y turno.
- **Aviso de lluvia** se activa manualmente en **Coordinar**. Es visible en la cartelera y tiene su propia lista de avisos. Desactivarlo reinicia esas marcas. Para suspender el turno usá el estado de cancelación.
- **Copiar** permite usar el canal habitual. Abrir WhatsApp comparte el texto y, si corresponde, el número de destino con ese servicio. Comprobá el destinatario y enviá personalmente. Para números móviles uruguayos en formato 09 se completa el prefijo 598. Conviene guardar el número internacional completo. No hay envíos automáticos.

## Instalación y permisos

Antes de activar el código, aplicar `predicacion.0012_coordinacion_exhibidores` y `congregacion.0008_directorio_congregaciones` en cada [sede](cartelera-compartida.md). Los turnos existentes conservan sus asignaciones originales.

La coordinación requiere permiso para ver y cambiar turnos y consultar personas y lugares. La agenda requiere además cambiar personas. Dar de alta fichas y lugares requiere el permiso específico de alta. Los cambios de coordinación usan la versión recibida y quedan registrados en la auditoría de Django. La consulta pública muestra nombres previstos, puntos, fechas, horarios, notas públicas, evento, cupo y aviso de lluvia. La asistencia y los datos internos de contacto quedan fuera de esa respuesta.

El alta por lote de `/api/panel/exhibidores/` admite `fechas` y `horarios` adicionales, `especial` y `cupo`. Cada combinación de fecha, horario y ubicación crea un borrador, hasta 500 en la misma operación. Un duplicado activo o un error de validación revierte toda la tanda.
