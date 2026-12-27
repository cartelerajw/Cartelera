# Crear borradores en masa desde Excel

Para usar **Importar CSV** necesitás una cuenta de Administración con permiso para crear en la sección y consultar sus catálogos. La carga se realiza en la congregación donde iniciaste sesión.

1. Abrí Vida y Ministerio, Reunión Pública, Predicación o Exhibidores. También podés buscar «CSV» en Administración.
2. Elegí **Importar CSV** y **Descargar plantilla para Excel**. Usá una plantilla distinta para cada sección.
3. Abrila en Excel. Si todo aparece en una columna, usá **Datos → Desde texto/CSV**, elegí UTF-8 y seleccioná punto y coma. Conservá el encabezado, su orden y las columnas vacías.
4. Completá las filas y guardá como **CSV UTF-8**. Se acepta coma o punto y coma. Cada archivo admite hasta 200 filas de datos y 512 KB.
5. Elegí el archivo en Cartelera. Revisá la tabla y la cantidad de borradores. Si hay errores, corregí las filas indicadas en Excel, guardá y elegí el archivo corregido. El encabezado cuenta como fila 1.
6. Elegí **Crear … borradores** para guardar el lote o **Cancelar** para salir sin guardar. Si pasan más de 30 minutos, volvé a seleccionar el archivo.
7. Revisá los borradores en su sección. Completá las asignaciones pendientes y usá el procedimiento habitual de publicación.

## Cómo completar cada archivo

Usá fechas como `15/01/2027` o `2027-01-15` y horas de 24 horas como `09:30`. Escribí los nombres del catálogo respetando las tildes. Podés dejar personas pendientes. Si un nombre falta o coincide con más de una ficha, dejá la celda vacía y elegí a la persona en el editor después de importar. El texto que cargues puede terminar en la cartelera pública. Evitá datos privados, teléfonos y contraseñas.

### Vida y Ministerio

Una fila por actividad. Repetí la fecha y la **hora inicial de la reunión** en todas las filas de esa reunión. Cada combinación de fecha y hora genera un borrador. El orden de las filas determina el orden de las actividades.

- Completá sección, tipo, tema, referencia y minutos según corresponda. Podés dejar el tipo pendiente o usar, por ejemplo, `lectura`, `demostracion` o `expositiva`.
- Si escribís «Canción 37 y oración» en el tema y dejás los minutos vacíos, se asignan 5 minutos. Las palabras de apertura o cierre van en otra fila.
- Usá `rol` y `persona` para el primer puesto y `rol_2` y `persona_2` para el segundo. Para reservar un puesto sin asignarlo, escribí solo el rol. Podés agregar más puestos en el editor.

### Reunión Pública

Una fila por reunión. Indicá fecha y hora. Podés incluir presidente, número de cántico, título del discurso, congregación, conductor y lector. Usá `orador` para una ficha local u `orador_invitado` para un visitante sin ficha. Elegí solo una opción.

### Predicación

Una fila por salida. Indicá fecha, hora en punto o y media y modalidad. En una salida presencial podés completar `lugar` con el nombre registrado o `encuentro` con una esquina escrita. En una telefónica dejá ambos vacíos. Se aceptan «telefónica» y «virtual» para la misma modalidad. Usá los nombres de las fichas para conductor y auxiliar. Separá los códigos de territorios con `|`, por ejemplo `1 | 2`.

### Exhibidores

Una fila por fecha, inicio, fin y lugar registrado. Repetí el horario con otro lugar si hay puntos en paralelo. Para varias personas en un mismo punto usá una sola celda de participantes, por ejemplo `Persona A | Persona B`. Podés dejarla vacía. El cupo predeterminado es 2. El evento es opcional. En lluvia usá «sí» o «no».

## Si ya hay registros

La importación solo crea borradores. Un error impide guardar el lote completo. Se comprueban las reuniones por tipo, fecha y hora, los turnos no cancelados por fecha, franja y lugar, y las salidas por fecha, hora, modalidad, lugar, encuentro, conductor y territorios. Si querés cambiar un registro existente, abrilo en el editor. Cambiar parte de estos datos y volver a cargar el archivo podría crear otro registro.
