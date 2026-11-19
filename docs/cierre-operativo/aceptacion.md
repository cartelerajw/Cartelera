# Aceptación humana — sesiones no ejecutadas

La prueba automatizada no acepta el producto en nombre de los responsables. Todas las sesiones de esta matriz están **No ejecutadas**. No hay tiempos humanos, opiniones ni aprobación operativa registrados.

## Preparación de cada sesión

El facilitador acuerda participante/función, dispositivo y una base ficticia identificada. Verifica URL, aviso, rol, permisos, Guía y ficha vacía; entrega credencial temporal privadamente. No reutilizar sin revisión los fixtures acumulados ni restaurar sobre `.4`, `.5` o UAT. Para una línea base limpia, preparar otro destino nuevo y autorizado mediante el procedimiento de aislamiento; conservar los ensayos previos.

El entorno `.5` contiene pruebas técnicas y programas ficticios publicados. Puede servir para explorar, pero **no se presenta como semilla limpia de aceptación**. Se preparó otro destino nuevo: `http://127.0.0.6:18006/`, base `cartelera_aceptacion_20261119`, sin restaurar ni resembrar los anteriores. UAT y 4C conservan su procedimiento y sus autorizaciones propios. No se inician tareas ni sesión del participante por él.

La preparación `.6` tiene aviso ficticio, cookie propia, 56 territorios activos, 14 cuentas ficticias sin último acceso y cero sesiones. `UAT-PILOTO-VM-01` no existe. Guía compatible verificada por SHA-256; respaldo custom validado, manifiesto de 33 tablas normalizadas a UTC y ficha `observacion-A01.md` nueva y vacía. Todo se conserva en `datos-locales/aceptacion-preparada-20261119`, fuera de Git. No se inició sesión en esa base. La cuenta temporal de Reuniones está disponible; sus claves se entregan privadamente y no figuran aquí.

Antes de la sesión, comprobar de nuevo fecha, identidad, manifiesto y disponibilidad; las reglas telefónicas usan el día real. La preparación no autoriza iniciar 4C ni ejecutar una tarea humana automáticamente. No ejecutar `preparar` otra vez sobre esa base.

## Matriz de sesiones

| ID | Responsable / escenario | Tareas y resultado esperado | Estado |
|---|---|---|---|
| A01 | Vida y Ministerio: semana completa | Importar Guía, revisar, asignar, clasificar, apoyo, guardar/reabrir, previa y publicar ficticio sin ayuda técnica continua | No ejecutado |
| A02 | Vida y Ministerio: corrección | Corregir tema/persona, comparar público antes/después, rechazar y aceptar reemplazo explícito; sin retirar programa | No ejecutado |
| A03 | Reunión Pública | Crear o reutilizar, revisar actividades y apoyo, guardar, previa, publicar y consultar | No ejecutado |
| A04 | Predicación: semana | Preparar presencial y telefónica, conductores/auxiliares/lugar/territorios; guardar semana completa | No ejecutado |
| A05 | Predicación: corrección/PDF | Corregir y confirmar período, descargar PDF, encontrar dirección y comprobar legibilidad | No ejecutado |
| A06 | Territorios móvil | Consultar códigos, seleccionar ficha, cambiar vista autorizada, recuperar fondo de calles; revisar límites por responsable competente | No ejecutado |
| A07 | Limpieza y responsabilidades | Encontrar semana/función, crear, editar, cancelar cambios y guardar; consultar resultado público correspondiente | No ejecutado |
| A08 | Personas y grupos | Buscar, editar ficticios, seleccionar responsables/integrantes, reconocer inactivos y dudas de identidad; no conciliar reales | No ejecutado |
| A09 | Mi ficha | Cuenta ficticia vinculada ve ficha básica, grupo y asignaciones propias; no otra ficha privada | No ejecutado |
| A10 | Consulta pública en teléfono físico | Sin sesión: portada, programas, tablas, dirección, mapa y PDF; sin controles de edición | No ejecutado |
| A11 | Permisos y privacidad | Dos roles ficticios distintos; no editar otro módulo ni consultar números ajenos/fuera del día | No ejecutado |
| A12 | Recuperación de errores | Campo inválido, cambios pendientes, cancelación, conexión interrumpida y edición concurrente guiadas sin perder la referencia guardada | No ejecutado |

## Guion A01 — instrucciones al participante

No leerle la solución paso a paso del manual antes de observar. Entregar este encargo; el manual puede consultarse y ese uso se registra como ayuda documental.

1. Inicia sesión con la cuenta temporal entregada y encuentra Vida y Ministerio.
2. Elige la semana indicada por el facilitador. Crea un programa o importa la Guía compatible suministrada.
3. Comprueba fecha efectiva, hora, referencia, secciones, orden, temas y duraciones. Identifica qué falta.
4. Completa participantes utilizando las personas ficticias. Consulta historial si lo consideras útil.
5. Clasifica los puestos indicados por el escenario como necesarios u opcionales; deja pendiente un caso para reconocer el mensaje de publicación. No se evalúa conocimiento de reglas religiosas no suministradas.
6. Completa los apoyos requeridos por el escenario ficticio.
7. Guarda el borrador. Sal y vuelve a abrirlo. Comprueba que se conservaron tus datos.
8. Revisa la vista previa e intenta publicar. Interpreta el pendiente dejado a propósito y resuélvelo.
9. Publica **solo el programa ficticio** y confirma que aparece en la consulta pública.
10. Prepara una corrección. Antes de confirmarla, comprueba desde una ventana sin sesión que la versión anterior sigue visible.
11. Revisa la corrección, rechaza una confirmación y comprueba que aún no cambió lo público. Luego confirma su publicación y verifica el resultado.
12. Describe qué resultó fácil, qué fue repetitivo y en qué momento habrías preferido Excel.

El facilitador no completa puestos ni adelanta la solución. Si debe intervenir, registra tarea, motivo y ayuda exacta. Un riesgo de privacidad o modificación del entorno equivocado detiene la sesión.

## Ficha nueva para copiar en archivo privado

```text
Sesión ID:
Fecha/hora y entorno/base:
Participante (identificador privado) / función:
Dispositivo / navegador / resolución / teclado o táctil:
Escenario y versión Git:
Inicio:
Final:
Tiempo total:
Intervenciones: cantidad, momento y motivo:
Tarea / resultado esperado / observado:
Errores técnicos (evidencia, pasos, impacto):
Dificultades de uso (etiquetas, navegación, búsqueda, clasificación):
Preferencias personales (separadas de fallos):
Claridad de mensajes y pendientes de publicación:
Guardar, salir y retomar:
Vista previa:
Escritorio / móvil:
Opinión sobre el flujo completo:
Resultado: No ejecutado
Observaciones / acuerdos / firma o confirmación:
```

La ficha anterior es una plantilla vacía. Crear una copia nueva para cada sesión; no completar resultados por anticipado. No subir comentarios identificables ni capturas de personas a Git.

## Criterios

- **Aprobado sin ayuda:** completa las tareas y comprobaciones esenciales sin instrucciones del facilitador, sin pérdida inadvertida ni exposición; puede usar las ayudas de la propia interfaz.
- **Aprobado con observaciones:** completa el flujo sin riesgo, pero necesita ayuda puntual/documental o hay obstáculos; registrar cuáles y acordar su tratamiento.
- **Bloqueado:** no completa una tarea esencial, necesita intervención técnica extraordinaria, hay pérdida no controlada, permiso indebido o publicación equivocada.
- **No ejecutado:** no se realizó con el participante y dispositivo previstos; una automatización no cambia este estado.

No se impuso un tiempo de aprobación inventado. Acordar el objetivo con el responsable y compararlo con su proceso Excel, usando tareas equivalentes. La aceptación conjunta requiere revisar observaciones y datos, no solo contar sesiones aprobadas.
