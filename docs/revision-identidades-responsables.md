# Propuesta de revisión de identidades, sin aplicación

El usuario aprueba el plan como documento de revisión, **no sus correspondencias ni su aplicación**. Se propone un procedimiento con archivos locales, sin construir otra pantalla administrativa ni incorporar dependencias.

Plan de referencia: `a02-20261019T012404Z`, huella canónica `f9380e614c0ac5b2a1ba1d02df5fa5fdf3227fdfe9e8479e062ff89d783b2383`. Carpeta privada: `datos-locales/planes-conciliacion/plan-20261019T012404Z/`. Sus 123 apariciones siguen pendientes. No se ha confirmado identidad alguna en esta entrega.

## Material de revisión

Abrir `LEEME.md` para la lista y `plan.json` para el detalle. Mantener ambos intactos. Usar `revision.json` para las decisiones por `id_aparicion`; un facilitador puede transcribir la decisión del responsable para que este no necesite editar JSON. Añadir una hoja de notas local en Markdown con la ficha de abajo. No usar correo, repositorio o servicios externos para compartir nombres; los revisores necesitan acceso autorizado a los archivos privados.

Las decisiones se registran como `confirmado_manualmente`, `descartado`, `pendiente` o `sin_resolver`, según el procedimiento previo. `persona_confirmada_id` contiene solo una Persona existente cuando hay identidad confirmada; en los demás casos queda null. Revisor y evidencia se consignan sin datos personales innecesarios. La ficha complementaria conserva una propuesta rechazada y la explicación aunque se confirme otro candidato. Estos son documentos de revisión; no hay un importador de decisiones ni comando que las aplique.

## Una aparición a la vez

1. Buscar el `id_aparicion` en plan y revisión. Leer el nombre de origen en privado; no tratar todas las apariciones del mismo nombre como una identidad única automáticamente.
2. Abrir `origen`: archivo/informe, fila o clave disponible, fecha, actividad/rol y contexto. Las huellas de fuentes están en `fuentes`; si la referencia no permite comprobarla, dejar pendiente y pedir evidencia.
3. Leer `destino`: modelo, ID y localizador. Si existe ID físico, es la fila candidata a modificar **en una futura operación autorizada**. Revisar `valores_actuales.persona_id`; si ya tiene persona, no proponer sobrescribirla por coincidencia textual.
4. Contrastar candidatos por ID con el catálogo existente mediante acceso autorizado. La similitud no demuestra identidad. No cambiar fichas, crear personas ni resolver un homónimo por intuición.
5. Elegir: **Confirmar identidad** (persona existente y evidencia suficiente), **Rechazar propuesta** (anotar candidato rechazado y motivo; no equivale a confirmar otro), o **Dejar pendiente** (falta evidencia). Si se confirma otra persona existente, registrar su ID y evidencia explícita, no solo el nombre.
6. Registrar por separado si hay destino físico. Sin él, confirmar identidad solo documenta quién es la persona: **no autoriza crear un apoyo, responsabilidad, precursor ni asignación**. Indicar qué vínculo sería necesario y dejar su autorización pendiente.
7. Revisar el antes/después propuesto. Cerrar la ficha y pasar al siguiente ID. No editar la base ni el plan. El facilitador comprueba que no haya dos decisiones contradictorias para la misma aparición o destino.

## Orden de las colas

| Cola | Casos | Revisión necesaria |
|---|---:|---|
| Variantes textuales | 76 | Confirmar con evidencia que tildes/mayúsculas/espacios corresponden a la misma persona. Nunca aceptación masiva. |
| Ambiguas / similitud | 37 | Contrastar candidatos y contexto; elegir solo si la identidad se puede demostrar. En otro caso, pendiente. |
| Sin candidato | 8 | Consultar catálogo existente y procedencia. Si no se identifica una persona existente, sin resolver; no alta automática. |
| Marcadores | 2 | Confirmar que el texto no representa una persona y rechazar la propuesta de identidad. El puesto puede seguir pendiente. |
| Sin destino físico | 32 | Segunda comprobación transversal: localizar el programa/vínculo y distinguir identidad confirmada de creación no autorizada. |

Las primeras cuatro colas suman **123 apariciones**. Las 32 sin destino físico están dentro de ellas: **no sumar 32 otra vez**. Son 15 apoyos, 11 responsabilidades y seis precursores sin fila destino, frente a 91 destinos existentes (75 puestos y 16 conductores). No hay coincidencias exactas en este corte. Los conteos describen el plan conservado, no decisiones de los revisores.

Se puede comenzar con un lote pequeño de variantes para comprobar que la ficha es comprensible, y continuar por las ambiguas y sin candidato; no cambia el alcance ni autoriza aplicación parcial. Registrar tiempo y dudas del primer lote antes de estimar el trabajo restante.

## Ficha por aparición — ejemplo de estructura vacío

Copiar únicamente a una carpeta privada, fuera de Git.

| Campo | Por completar |
|---|---|
| Versión y huella del plan | ____ |
| ID de aparición / cola | ____ |
| Procedencia y evidencia consultada | ____ |
| Modelo + ID destino existente, o localizador sin fila | ____ |
| Persona actual ID / propuesta del plan ID | ____ / ____ |
| Candidato rechazado y motivo, si corresponde | ____ |
| Decisión de identidad | Confirmar existente / Rechazar propuesta / Pendiente |
| Persona existente confirmada ID y evidencia | ____ |
| ¿Ya estaba resuelto o hay cambio respecto al plan? | ____ |
| ¿Necesitaría crear un registro relacionado? | Sí / No / Por determinar |
| Tipo y localizador del registro que faltaría | ____ |
| Autorización de creación | **No concedida** |
| Autorización de aplicar correspondencia | **No concedida** |
| Revisor (código) / fecha / observaciones | ____ |

## Entrega posterior al usuario

Presentar solo agregados sin nombres: revisadas, confirmadas, rechazadas, pendientes/sin resolver, discrepancias y cuántas requieren creación independiente. Conservar la lista exacta de IDs y antes/después en privado. Contar cada aparición una vez; identificar por separado varios casos que afecten al mismo destino. Congelar también una versión/huella de la revisión antes de solicitar autorización futura.

Antes de cualquier aplicación futura se deberá volver a comprobar origen y valores actuales, manejar cambios concurrentes y obtener autorización sobre plan, revisión y operaciones concretas. Una identidad confirmada no autoriza crear personas, crear vínculos, fusionar, publicar ni cambiar clasificaciones A02. No se implementa esa aplicación ahora.
