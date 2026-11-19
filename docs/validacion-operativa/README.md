# Entrega 4: protocolo de aceptación funcional

**Estado vigente,21/10/2026:** preparación técnica4C aprobada. Piloto local VM y consulta pública habilitado, **pendiente de que el usuario confirme el momento de comenzar**. [Lista previa y acompañamiento](inicio-piloto-4c.md), [consignas del participante](consignas-piloto-4c.md), [guion del facilitador](piloto-4c.md) y [ficha vacía](observacion-piloto-4c.md). Sesión humana no iniciada; no hay resultados ni aceptación. Computadora local primero; teléfono físico para validación posterior. Loopback127.0.0.2:18001, sin LAN/Internet. [Informe técnico previo](informe-preparacion-4c.md). Estados siguientes conservados como antecedentes.

**Actualización 20/10/2026:** protocolo aprobado; exclusivamente 4A autorizada y preparada. Véase [informe de preparación 4A](preparacion-4a.md). 4B/4C siguen pendientes; resultados de aceptación No ejecutado. El texto original siguiente documenta el antecedente, no el estado posterior a 4A.

Estado: **preparado para aprobación; no ejecutado**. El cierre técnico de la Entrega3 fue aceptado para los escenarios verificados. No equivale a aceptación operativa. Esta preparación no crea entornos, usuarios, datos ni permisos y no modifica el producto.

## Materiales

1. [Matriz de recorridos y escenarios críticos](escenarios.md): perfiles, datos, estado inicial, pasos, expectativas y casillas de resultados.
2. [Guion para responsables y facilitador](guion.md).
3. [Hoja de resultados y observación](resultados.md), copiar una por participante/dispositivo.
4. [Registro de incidencias](incidencias.md), copiar una ficha por problema.
5. [Preparación, datos, permisos y limpieza](entorno.md), para el coordinador técnico.
6. Criterios de aceptación y pendientes antes de producción: en este documento.

Los materiales anteriores de [Vida y Ministerio](../prueba-responsables-vida-y-ministerio.md) se conservan como antecedente. Para esta entrega prevalecen la navegación actual «Más fechas» y los escenarios aquí definidos. Las métricas de [Entrega3](../entrega3-implementacion-visual.md) son evidencia técnica previa: no completar con ellas las casillas de una sesión humana.

## Plan de ejecución propuesto

- **Antes de convocar:** aprobar este protocolo; elegir responsables por función, facilitador, coordinador técnico, dispositivos y fecha. Registrar participantes con códigos; comunicar credenciales por medio privado, nunca en Git. No enviar invitaciones desde esta preparación.
- **Puerta técnica:** preparar base/usuarios ficticios según `entorno.md`, comprobar nombre de base/rol/configuración, probar acceso y validar que las vistas contienen exclusivamente ejemplos. Registrar commit exacto y datos iniciales. Si falla el aislamiento, no iniciar ninguna sesión.
- **Sesión1:** consulta pública y Vida y Ministerio. Continuar con Pública y Predicación en sesiones separadas si el volumen provoca fatiga. Una reserva de45–60 minutos por sesión es orientación de agenda, **no umbral de aceptación**.
- **Sesión2:** Pública/Predicación, personas y territorios, según la responsabilidad de cada participante. No conceder todos los permisos para facilitar la prueba.
- **Sesión3:** organización, permisos, concurrencia y accesibilidad manual. Las comprobaciones técnicas de rutas y auditoría corresponden al facilitador/coordinador, no al usuario sin conocimientos técnicos.
- **Después:** consolidar resultados/incidencias, distinguir fallos técnicos, dificultades de uso y preferencias; proponer correcciones concretas y repetir casos afectados. No cambiar el producto durante la sesión ni realizar conciliaciones.
- **Cierre:** presentar evidencia al usuario. Solo una decisión explícita puede aceptar operación; las pruebas aprobadas no autorizan por sí mismas usar datos reales o desplegar.

Todos los escenarios comienzan como **No ejecutado**. Si falta un requisito, marcar Bloqueado, con causa. Un escenario bloqueado, omitido o no aplicable no cuenta como aprobado; justificar cualquier exclusión antes de cerrar.

## Criterios de aceptación propuestos

Separar dos evaluaciones por tarea:

- **Funcional:** resultado esperado completo, persistencia comprobada, información íntegra y permisos correctos. Una publicación inválida debe rechazarse sin alteraciones parciales; un conflicto no debe sobrescribir el cambio de otra persona.
- **Usabilidad:** responsable termina sin que el facilitador tenga que operar por él ni utilizar herramientas técnicas. Registrar ayudas y tiempo; una tarea técnicamente exitosa con intervención del operador queda pendiente de evaluación de autonomía.

Condiciones para recomendar aceptación funcional, **aún sin cumplir**:

1. Todos los recorridos principales y casos críticos ejecutados en la revisión identificada y con los perfiles previstos.
2. Ningún defecto Crítico o Alto abierto sobre seguridad, pérdida de datos o tareas principales. Los Medios requieren decisión y responsable; preferencias visuales no bloquean automáticamente.
3. Borradores incompletos se conservan al reabrir; reglas A02 claras; no se publica información incompleta ni se retiran programas al preparar correcciones.
4. Publicación/corrección solo explícitas; consulta anónima y documentos excluyen información restringida. Teléfonos solo para conductor activo asignado, salida telefónica publicada y día correspondiente en Montevideo.
5. Concurrencia, errores y recuperación reproducidos sin sobrescritura ni cambios parciales. Los responsables comprenden si algo está guardado, pendiente o publicado.
6. Uso móvil y manual de zoom nativo200%, teclado/foco, lector de pantalla, contraste e impresión registrados. Ningún problema que impida el recorrido básico sin alternativa comprensible.
7. Cada función cotidiana evaluada por un responsable representativo; accesibilidad asistida por alguien que conozca la herramienta de lectura utilizada. No atribuir una prueba simulada a una persona que no participó.
8. Usuario revisa resultados y decide aceptar, aceptar con condiciones o repetir. No se establece todavía un tiempo máximo ni porcentaje arbitrario de éxito: la primera sesión aporta la línea base.

Clasificación de ayudas: **A0** ninguna; **A1** pista general; **A2** instrucción de un paso; **A3** el facilitador opera o resuelve con herramientas técnicas. Anotar cada intervención. La ayuda prevista para una comprobación técnica no se cuenta como dificultad del responsable; distinguirla de ayudarlo en una tarea cotidiana.

Severidad: **Crítico** compromete seguridad/datos o impide operar sin alternativa; **Alto** bloquea/dificulta una tarea principal; **Medio** afecta claridad/comodidad o recuperación; **Bajo** ajuste visual/secundario. Una sospecha de exposición privada exige detener el caso y registrar evidencia ficticia, aunque no esté confirmada todavía.

## Puertas pendientes antes de producción

| ID | Pendiente y evidencia exigida | Estado actual |
|---|---|---|
|P01|Este protocolo aprobado y sesiones con responsables documentadas; incidencias resueltas/reensayadas.|Pendiente|
|P02|Zoom **nativo**200% y navegación asistida manual. El zoom CSS de la Entrega3 no los sustituye; no declarar conformidad WCAG.|Pendiente|
|P03|Nginx/Linux real: `nginx -t`, carga válida3MiB/10MiB, archivo10MiB+1 rechazado por Django y cuerpo>12MiB rechazado con413 JSON; sesiones/CSRF correctos a través del proxy.|Pendiente, PROD-01|
|P04|Revisión humana de identidades y clasificación de puestos operativos, con autorización separada para aplicar correspondencias/cargas. Confirmar vigencia; cifras anteriores no son un nuevo diagnóstico.|Pendiente; sin conciliaciones autorizadas|
|P05|Copia diaria, cifrado previo al envío, almacenamiento externo y retención elegidos/configurados; al menos una restauración completa externa verificada, con responsables y registro.|Pendiente; proveedor sin decidir|
|P06|Región/capacidad, costos previstosUSD0, almacenamiento, red y riesgo de recuperación de VM revisados antes de crear recursos; dominio temporal/definitivo y TLS decididos.|Pendiente; sin recursos Oracle ni despliegue|
|P07|Ejecución Linux/ARM, HTTPS, cookies seguras, CSRF, firewall, PostgreSQL local, secretos externos a Git, actualizaciones, logs y procedimiento de recuperación comprobados.|Pendiente|
|P08|Migración real, cuentas operativas y permisos revisados con autorización específica; plan de reversión y aprobación expresa de despliegue.|No autorizados por esta entrega|

La aceptación funcional local no cierra P03–P08 ni garantiza disponibilidad/costo del alojamiento. Ver [copias](../copias-seguridad.md), [despliegue futuro](../despliegue.md) y [decisiones pendientes](../decisiones-alojamiento.md).

## Resultado de esta preparación

Solo se contrastaron documentos, componentes, modelos y permisos existentes para redactar el protocolo. **No se ejecutó la validación, no se levantó una base, no se crearon usuarios, no se modificaron datos/permisos/estilos ni se desplegó.** Los resultados observados permanecen vacíos. Esperar aprobación antes de preparar el entorno o convocar responsables.
