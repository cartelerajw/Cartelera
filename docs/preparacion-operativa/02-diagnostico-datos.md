# Diagnóstico operativo actualizado

Origen: `cartelera`, rol/propietario `cartelera`, `127.0.0.1:5432`. Corte: **19/11/2026 22:17:09 -03** (`20/11 01:17:09 UTC`). Lectura autorizada, instantánea `REPEATABLE READ READ ONLY`. Evidencia privada: `diagnostico-02/resumen.json` y `detalle-privado.json`; consultas reproducibles en [diagnosticar.py](herramientas/diagnosticar.py).

## Inventario

| Entidad | Cantidad / condición | Implicación |
|---|---|---|
| Personas | 78 activas; ninguna inactiva | Validar vigencia; actividad en catálogo no confirma identidad |
| Duplicados | Cero grupos de nombres normalizados idénticos; un par similar con umbral diagnóstico 0,82 | El par es candidato de revisión, no una duplicación demostrada |
| Cuentas | Una activa, sin Persona vinculada; 78 personas sin cuenta | Decidir quién necesita cuenta y Mi ficha; no implica crear 78 usuarios |
| Grupos | Cinco activos, 78 pertenencias activas, cero inactivas | Ninguna persona activa sin grupo ni con más de un grupo activo |
| Responsables de grupo | Sin responsables ausentes ni coincidencia superintendente/auxiliar | Consistencia de referencias; vigencia debe confirmarla un responsable |
| Reuniones | Ocho VM y tres Públicas; las 11 en borrador | Cero publicadas; todas tienen fecha pasada |
| Actividades / puestos / apoyo | 110 / 130 / 20 | Granos diferentes: no sumarlos como personas o programas |
| A02 | 130 Por definir; 55 con participante, 75 vacíos | Todos requieren decisión de obligatoriedad; no se infiere por ocupación |
| Duraciones / tipos | 45 duraciones pendientes; 70 actividades sin clasificar | Revisión de contenido; no se agregaron nuevas reglas obligatorias |
| Apoyo | Cinco reuniones con algún apoyo; seis sin apoyo cargado | No equivale a exigir siete funciones en cada programa |
| Predicación | 25 borradores en tres semanas: nueve presenciales, 16 telefónicos | 16 sin conductor; ninguno con conductor inactivo |
| Territorios de salidas | 25 relaciones distribuidas; cuatro salidas sin territorios | 25 relaciones no equivalen a 25 salidas cubiertas: 21 tienen al menos uno |
| Encuentros presenciales | Cero lugares; las nueve salidas presenciales carecen de punto de encuentro | Falta dato operativo; no se importaron domicilios por suposición |
| Territorios | 56 activos, ninguno sin geometría, color inválido o geometría estructuralmente inválida | No certifica topología ni aprobación humana de límites |
| Manzanas | 255 puntos, sin coordenadas ausentes/inválidas ni etiquetas normalizadas duplicadas por territorio | 51 territorios tienen puntos; cinco no |
| Geografía a revisar | Tres puntos fuera del rectángulo envolvente del territorio asociado | Advertencia de coherencia, sin mover coordenadas ni cambiar territorios |
| Teléfonos de manzana | Cero activos, cero inactivos | Solo metadatos; no se extrajeron números |
| Trabajo / campañas / No llegar | Cero registros en cada conjunto | No implica que nunca se trabajaron territorios ni que no existan restricciones fuera de esta base |
| Limpieza | Cinco borradores | Sus períodos ya terminaron |
| Responsabilidades | 18 activas | Vinculadas a personas activas; vigencia por confirmar |
| Precursores | Diez activos | Fecha de referencia 01/09/2021; vigencia confirmada anteriormente por el usuario, sin alterar esa referencia |
| Integridad | Cero referencias inexistentes en 30 relaciones FK, incluidas intermedias | Sin defectos P0 de referencia detectados por estas consultas |
| Esquema | Una migración de etiquetas pendiente | No aplicada; autorización separada |

No se observaron diferencias de hora habitual en reuniones: VM 19:30 y Pública 10:00. El martes 10/11 permanece como excepción de fecha confirmada; no se trató como un error por no ser viernes.

## Vigencia

| Conjunto | Intervalo existente | Registros hoy o futuros |
|---|---|---:|
| Reuniones | 25/09–10/11/2026 | 0 |
| Salidas | 30/09–17/10/2026 | 0 |
| Limpieza: fecha final | 11/10–08/11/2026 | 0 |

Las fechas pasadas describen una carga histórica; **no se corrigieron ni se publicaron como agenda actual**. La fecha de referencia de precursores no es fecha de caducidad. No se deduce vigencia de responsabilidades a partir de una fecha que el modelo no almacena.

## Prioridades

| ID | Prioridad | Hallazgo / impacto | Corrección posible, aún no autorizada |
|---|---|---|---|
| DAT-01 | P1 | No hay agenda futura cargada | Elegir semana efectiva y preparar programas nuevos con responsables, sin retimar históricos |
| DAT-02 | P1 | Los 11 borradores están bloqueados por A02 | Clasificación explícita por puesto, coordinada con identidades |
| DAT-03 | P1 | 75 puestos y 16 conductores sin persona | Revisar las apariciones del plan; no asignar por similitud |
| DAT-04 | P1 | Nueve presenciales sin encuentro y cuatro salidas sin territorios | Confirmar esquina/dirección pública y territorios por salida; alta de lugar por separado |
| DAT-05 | P1 condicional | Sin vínculos cuenta–Persona para Mi ficha o acceso telefónico personal | Definir usuarios necesarios y autorizar altas/vínculos individualmente |
| DAT-06 | P2 | Tres puntos geográficos y cinco territorios sin puntos | Revisar en origen; puede ser cobertura parcial o geometría aproximada, no error confirmado |
| DAT-07 | P2 | Tipos, minutos y apoyo pendientes de revisión | Confirmar formato/datos reales, sin cantidades ni tiempos inventados |
| DAT-08 | P2 | Falta confirmar vigencia de listas y textos públicos | Responsable de cada conjunto revisa su contenido; no hay aprobación automática |

Los problemas de contenido no son nuevos defectos del editor. Se mantienen separados de P3 estético. No se fusionaron personas ni se dieron por correctas las correspondencias propuestas.

## Privacidad y límites

Se inventariaron 511 campos públicos con contenido, **no 511 incidencias**: nombres, títulos, roles y textos de actividades. La lista privada indica modelo/ID/campo para inspección por riesgo, sin exportar el contenido de notas privadas. Los textos públicos pueden contener información sensible pegada por error; no se certificó su clasificación semántica mediante una expresión regular.

La geometría se comprobó con el validador existente y coordenadas de manzanas con su regla actual. El control de envolvente es básico: un punto dentro del rectángulo puede quedar fuera de un polígono cóncavo o dentro de un hueco. No se introdujo GIS nuevo ni se certificaron límites territoriales.

Las fuentes de conciliación siguen siendo los archivos conservados de la carga del 16/10. Se verificaron sus huellas locales, no se revalidaron contra una web actual ni se descargaron datos personales. Las decisiones de vigencia y de identidad son humanas.
