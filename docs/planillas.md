# Crear borradores en masa desde Excel

Para usar **Importar planilla** necesitás una cuenta de Administración con permiso para crear en la sección y consultar sus catálogos. La carga se realiza en la congregación donde iniciaste sesión.

1. Abrí Vida y Ministerio, Reunión Pública, Predicación o Exhibidores. También podés buscar «Excel» en Administración.
2. Elegí **Importar planilla** y **Descargar plantilla de Excel (.xlsx)**. Usá una plantilla distinta para cada sección.
3. Completá la hoja **Datos** desde la fila 9. La plantilla trae formatos para las fechas y las horas, y listas para tipo de actividad, modalidad o lluvia según corresponda.
4. Guardá directamente el archivo **.xlsx**. Cada archivo admite hasta 200 filas de datos y 512 KB.
5. Elegí el archivo en Cartelera. Revisá la tabla y la cantidad de borradores. Si hay errores, corregí las filas indicadas en Excel, guardá y elegí el archivo corregido.
6. Elegí **Crear … borradores** para guardar el lote o **Cancelar** para salir sin guardar. Si pasan más de 30 minutos, volvé a seleccionar el archivo.
7. Revisá los borradores en su sección. Completá las asignaciones pendientes y usá el procedimiento habitual de publicación.

## Cómo crear tu propio diseño

Guardá una copia vacía para reutilizarla. Podés cambiar el título, los colores y anchos, reordenar columnas completas, agregar listas desplegables e incluir otras hojas. Para armar un libro desde cero, copiá la fila de encabezados de la plantilla correspondiente.

- La hoja **Datos** debe estar visible. Ubicá todos los encabezados en una sola fila entre la 1 y la 20. Conservá sus nombres y evitá columnas repetidas o adicionales. La lectura admite cambios de mayúsculas y tildes.
- Debajo de los encabezados colocá únicamente datos, dentro de las primeras 1000 filas. Las filas vacías se omiten. Las ocultas o filtradas se importan. Los números de la revisión corresponden a los de Excel.
- Si armás el programa con fórmulas en otra hoja, usá **Pegado especial → Valores** en Datos. Evitá incluir información privada en todo el archivo. La aplicación recibe el libro completo aunque solo importe esa hoja.
- Para cambiar la plantilla que se ofrece a todos, el proyecto incluye los cuatro archivos vacíos en `backend/config/plantillas/`. Reemplazá el de la sección conservando su nombre y comprobá la descarga e importación antes de distribuirlo. Subir un archivo desde la pantalla de importación solo prepara borradores.

Si ya tenés un **CSV UTF-8**, podés seguir usándolo con el orden de columnas original y coma o punto y coma. La descarga CSV queda disponible en **Cómo usar tu propio diseño de Excel**.

## Cómo completar cada archivo

Usá fechas como `15/01/2027` o `2027-01-15` y horas de 24 horas como `09:30`. Escribí los nombres del catálogo respetando las tildes. Podés dejar personas pendientes. Si un nombre falta o coincide con más de una ficha, dejá la celda vacía y elegí a la persona en el editor después de importar. El texto que cargues puede terminar en la cartelera pública. Evitá datos privados, teléfonos y contraseñas.

### Vida y Ministerio

Una fila por actividad. Repetí la fecha y la **hora inicial de la reunión** en todas las filas de esa reunión. Cada combinación de fecha y hora genera un borrador. El orden de las filas determina el orden de las actividades.

- Completá sección, tipo, tema, referencia y minutos según corresponda. Podés dejar el tipo pendiente o usar, por ejemplo, `lectura`, `demostracion` o `expositiva`.
- Si escribís «Canción 37 y oración» en el tema y dejás los minutos vacíos, se asignan 5 minutos. Las palabras de apertura o cierre van en otra fila.
- Usá **Rol** y **Persona** para el primer puesto y **Rol 2** y **Persona 2** para el segundo. Para reservar un puesto sin asignarlo, escribí solo el rol. Podés agregar más puestos en el editor.

### Reunión Pública

Una fila por reunión. Indicá fecha y hora. Podés incluir presidente, número de cántico, título del discurso, congregación, conductor y lector. Usá **Orador** para una ficha local u **Orador invitado** para un visitante sin ficha. Elegí solo una opción.

### Predicación

La columna `lugar` busca únicamente lugares activos de Predicación o de ambas actividades. Si un punto figura en **Por clasificar**, indicá primero su uso en **Administración → Lugares de Predicación**.

Una fila por salida. Indicá fecha, hora en punto o y media y modalidad. En una salida presencial podés completar `lugar` con el nombre registrado o `encuentro` con una esquina escrita. En una telefónica dejá ambos vacíos. Se aceptan «telefónica» y «virtual» para la misma modalidad. Usá los nombres de las fichas para conductor y auxiliar. Separá los códigos de territorios con `|`, por ejemplo `1 | 2`.

### Exhibidores

La columna `lugar` busca únicamente lugares activos de Exhibidores o de ambas actividades. Si un lugar de Predicación tiene el mismo nombre, la planilla lo ignora. Cuando hay dos coincidencias válidas en la misma actividad, la revisión pide aclarar el nombre.

Una fila por fecha, inicio, fin y lugar registrado. Repetí el horario con otro lugar si hay puntos en paralelo. Para varias personas en un mismo punto usá una sola celda de participantes, por ejemplo `Persona A | Persona B`. Podés dejarla vacía. El cupo predeterminado es 2. El evento es opcional. En lluvia usá «sí» o «no».

## Si ya hay registros

La importación solo crea borradores. Un error impide guardar el lote completo. Se comprueban las reuniones por tipo, fecha y hora, los turnos no cancelados por fecha, franja y lugar, y las salidas por fecha, hora, modalidad, lugar, encuentro, conductor y territorios. Si querés cambiar un registro existente, abrilo en el editor. Cambiar parte de estos datos y volver a cargar el archivo podría crear otro registro.
