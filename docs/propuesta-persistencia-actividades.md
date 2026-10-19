# Persistencia mínima de actividades y puestos pendientes

Propuesta técnica para aprobación. No implementada: sin cambios de modelos, archivos de migración, base de datos ni editor.

## Alternativas evaluadas

| Alternativa | Evaluación |
| --- | --- |
| Deducir estructura desde títulos/posición o reconstruir solo desde plantilla | No conserva cambios personalizados; descartada por requisito explícito. |
| JSON con tipos y roles dentro de Parte | Permite guardar puestos vacíos, pero duplica asignaciones o exige reconciliar dos fuentes. Pierde claridad de relaciones, formularios y restricciones; no recomendado. |
| Nuevo modelo Puesto y asignaciones asociadas | Válido si un puesto debe agrupar varios participantes o tener reglas propias complejas. Añade relaciones y migración de asignaciones sin necesidad demostrada. |
| Tipo explícito en Parte y persona opcional en Asignacion | **Recomendado:** conserva entidades actuales, relaciones y puestos pendientes sin modelos nuevos. |

## Modelo recomendado

Cada Parte sigue siendo una actividad ordenada. Cada Asignacion pasa a representar **un puesto de un rol**, cubierto o pendiente. Una fila no desaparece al quitar su participante; solo se vacía persona. Quitar el puesto es otra operación explícita. No crear Personas ficticias como “Por asignar”.

### Cambios estrictamente necesarios

| Modelo/campo | Definición propuesta | Información almacenada |
| --- | --- | --- |
| Parte.tipo_actividad | CharField de código estable, choices, no nulo; predeterminado `sin_clasificar` | Tipo que seleccionó el responsable, independiente de tema, texto y orden. |
| Parte.duracion_minutos | PositiveSmallIntegerField nullable y blank, con validación mínimo 1 y restricción de base: NULL o mayor que cero | Minutos previstos; NULL significa pendiente en actividades temporizadas. Cambio ya aprobado conceptualmente. |
| Asignacion.persona | ForeignKey existente con `null=True, blank=True`, conservando PROTECT | NULL representa un puesto pendiente; una referencia identifica a la persona asignada. |

Tipos técnicos propuestos: sin_clasificar, informativa, cancion, oracion, introduccion, conclusion, expositiva, preguntas_respuestas, lectura, demostracion, estudio, aviso y otra. Este vocabulario es ampliable; no impone cantidades, roles, canciones ni duraciones de plantilla. Sus etiquetas finales se revisarán con la referencia actualizada.

`informativa` identifica contenido explícitamente sin tiempo: duración NULL obligatoria, sin sumar al horario. Los demás tipos admiten duración pendiente. `sin_clasificar` no permite inferir tiempos de textos históricos: se muestra horario no determinable hasta clasificar/completar. No añadir simultáneamente un booleano sin_tiempo: duplicaría la información de tipo. Si en el futuro una misma categoría debe admitir modalidades temporizadas/no temporizadas, se revisará esa necesidad; no introducirla ahora por suposición.

### Campos conservados, sin duplicaciones

- Parte.seccion y Parte.orden conservan ubicación y secuencia, con su restricción única por reunión. No añadir posición paralela ni entidad Seccion.
- Parte.titulo y Parte.texto conservan temas/referencias/textos introducidos. El editor debe mapearlos explícitamente y sin sobrescribirlos; inicialmente título = tema o referencia principal, texto = referencia/detalle adicional. No ofrecer dos campos independientes tema y referencia con persistencia ficticia en uno solo. Si se exige título, referencia y descripción independientes, justificar un campo adicional antes de implementarlo.
- Asignacion.rol guarda el rol esperado incluso cuando persona es NULL. IDs existentes distinguen puestos; creación múltiple conserva orden por PK, como hoy. No agregar otro catálogo de roles ni lista de roles esperados en Parte.
- No guardar cantidad de pendientes, nombres duplicados, estado de puesto, horas calculadas ni semana derivada.
- No agregar `obligatorio` a puestos todavía: las reglas de publicación se definirán con la referencia real y se aprobarán antes de aplicarlas. Esta propuesta conserva puestos, pero no inventa su obligatoriedad.

## Ejemplo ficticio de respuesta administrativa

```json
{
  "id": 120,
  "tipo_actividad": "demostracion",
  "seccion": "Seamos mejores maestros",
  "orden": 4,
  "titulo": "Conversación ilustrativa",
  "texto": "Referencia ficticia A",
  "duracion_minutos": 4,
  "asignaciones": [
    {"id": 310, "rol": "Estudiante", "persona": 21},
    {"id": 311, "rol": "Ayudante", "persona": null}
  ]
}
```

Al reabrir: demostración, sección/orden conservados, cuatro minutos, tema/referencia intactos, estudiante seleccionado y selector de ayudante vacío. Cambiar el tema o mover la parte no cambia el tipo ni los puestos. Vaciar Estudiante mantiene el puesto 310. Quitar Ayudante elimina el puesto 311 únicamente al confirmar y guardar con autorización sobre un borrador.

Parte informativa: tipo informativa, duración NULL, texto público, normalmente sin puestos. Actividad temporizada pendiente: tipo expositiva, duración NULL; no equivale a duración cero ni a información sin tiempo.

La restricción actual `(parte, rol, persona)` sigue evitando la misma asignación cubierta duplicada. En PostgreSQL los NULL no se consideran iguales en esa restricción: puede haber dos puestos pendientes con el mismo rol. Eso permite varios participantes del mismo rol sin nueva entidad; no deduplicarlos automáticamente ni imponer unicidad parte/rol. El guardado identifica puestos por ID, rechaza IDs repetidos en el envío y confirma cuántos se agregan. Si se requiere orden manual o etiquetas individuales entre puestos del mismo rol, será una extensión futura, no un requisito cubierto por esta propuesta.

## Migración concreta propuesta — no ejecutar

Crear una migración nueva posterior a la última de reuniones (actualmente 0001_initial), sin editar la inicial:

1. AddField tipo_actividad con valor de compatibilidad sin_clasificar para partes existentes.
2. AddField duracion_minutos nullable, con NULL para todas las existentes.
3. AlterField persona en Asignacion para admitir NULL, manteniendo FK/PROTECT y referencias actuales.
4. AddConstraint para duración NULL o positiva; otra restricción impide duración no nula en tipo informativa. Model.clean comparte el mensaje comprensible con los formularios.

No necesita RunPython que interprete textos, copie asignaciones ni cree puestos. Secciones, orden, IDs, títulos, textos, personas y estados no cambian. Los programas existentes no se despublican ni se validan retroactivamente contra reglas nuevas. Tipo/duración se completan por selección explícita posterior, nunca por heurística.

Antes de aplicar tras aprobación: copia de seguridad, ensayo en base aislada con reuniones ficticias publicadas/borradores, verificación de filas/IDs/relaciones y presentación pública, y revisión del SQL. Adaptaciones de código y migración se entregan coordinadas: hacer nullable la FK sin adaptar consumidores no es una entrega completa.

Retroceso: quitar duración/tipo perdería esos datos nuevos. Revertir persona a NOT NULL falla si hay puestos pendientes; no borrarlos ni inventar personas automáticamente. Verificar ausencia de NULL o exportar y resolverlos explícitamente antes de revertir. El retroceso no es sin pérdida después de empezar a usar las nuevas capacidades.

## Impacto por capa

**Django Admin:** añadir tipo/duración a Parte y sus inlines; persona opcional en AsignacionInline. Mostrar “Ayudante: pendiente” en vez de “None”; permitir completar el puesto más adelante. Mantener apoyo como está: las siete funciones ya conocidas se muestran sin fila hasta asignar persona. No aplicar reglas de publicación únicamente en React; compartirlas entre escrituras autorizadas, incluido Admin, cuando se acuerden.

**Endpoints:** lectura administrativa incluye tipo, duración y todos los puestos con IDs y persona nullable. Escritura conjunta guarda puestos vacíos y completos; diferencia vaciar persona de eliminar puesto. Versión del conjunto incluye estos campos y todas las filas, también pendientes. Endpoints actuales de partes/asignaciones deben admitir los nuevos campos y preservar los existentes si no se envían; un cliente antiguo no debe borrar metadatos que desconoce. Cambiar tipo no elimina puestos silenciosamente.

**Consulta pública:** preservar contrato actual de nombres/personas cubiertas y excluir puestos vacíos de serializadores públicos; no mostrar “None”. Vista previa administrativa puede indicar puestos pendientes con una capa de avisos claramente diferenciada. Tipo/duración se pueden exponer como campos públicos adicionales para presentación y horarios, sin incluir IDs de personas ni información privada. Mi ficha continúa usando relaciones de personas reales: puestos vacíos no corresponden a nadie. Revisar búsqueda, __str__, serializadores y demás consumidores de persona para soportar NULL.

**React:** conserva tipo desde el servidor, sin deducirlo del texto. Mantiene los puestos como filas con ID, rol y persona opcional; los controles cambian con el tipo seleccionado, pero puestos personalizados permanecen accesibles. Al cambiar tipo, cualquier propuesta de quitar puestos debe ser explícita, no un efecto automático. Reabrir recupera datos directamente. Base/plantilla conservan los puestos, limpian personas y campos variables, generan IDs nuevos y dejan intacto el origen. No hay catálogo obligatorio de roles ni plantilla fija hasta aprobar la referencia actualizada.

## Compatibilidad, riesgos y límites

- Sin modelos nuevos ni dependencias. Conviven programas antiguos sin clasificar y nuevos tipados. Una parte antigua puede editarse conservadoramente sin perder sus roles/textos; clasificación manual si se quiere la interfaz especializada.
- El concepto Asignacion cambia de significado: puesto cubierto o pendiente. Hay que adaptar todos sus consumidores; no basta con alterar la columna.
- NULL no implica que publicar esté prohibido: faltan reglas sobre roles obligatorios. No convertir todos los puestos pendientes en un bloqueo sin aprobación.
- La auditoría registra operaciones; no constituye versionado recuperable. Correcciones publicadas conservan el enfoque aprobado, sin retirada automática.
- Conservamos secciones como texto libre: no imponer agrupación nueva a datos antiguos. El editor ofrecerá etiquetas reconocibles y mantendrá secciones excepcionales.
- No incluye salas paralelas, orden manual de puestos, obligatoriedad configurable por puesto ni tres campos independientes tema/referencia/descripción. Si la referencia real los exige, presentar la necesidad antes de ampliar.
- PostgreSQL impone un límite técnico de almacenamiento para PositiveSmallIntegerField; no es una duración funcional recomendada ni una regla por sección.

**Aprobación solicitada:** tipo explícito en Parte, duración nullable positiva y persona nullable en Asignacion, sin nuevos modelos. La plantilla funcional y sus requisitos de publicación siguen pendientes de una referencia real actualizada. No aplicar migración ni implementar editor hasta aprobación del usuario.
