# Etapa 3: correcciones y revalidación de Vida y Ministerio

Actualización posterior: A02 fue aprobado e implementado. El [informe vigente de A02](implementacion-a02-validacion.md) documenta la migración verificada, las 139 pruebas y el plan privado de conciliación. Este documento conserva la evaluación previa a esa aprobación.

18/10/2026. Continúa el [informe inicial](validacion-vida-y-ministerio.md) con las correcciones autorizadas por el usuario.

**Estado:** C01 corregido y verificado en las rutas de reuniones inventariadas; A01 y las mejoras menores autorizadas verificadas. A02 parcialmente pendiente de decisión de esquema. La validación funcional no queda aprobada para uso operativo y no se declara preparación para producción.

## 1. Archivos modificados en esta corrección

| Archivo | Cambio |
|---|---|
| `backend/reuniones/privacidad.py` (nuevo) | Política compartida del campo privado; comprobación de permiso y rechazo de envíos no autorizados. |
| `backend/config/editor_reuniones.py` | Respuestas filtradas, campo opcional sin borrado por omisión, control de escrituras y versiones opacas. |
| `backend/config/panel.py` | Formularios, campos, valores iniciales y registros filtrados; guardado conserva el campo omitido; control de envíos y versiones. |
| `backend/reuniones/admin.py` | Ocultación por permiso, rechazo de POST forjado, conservación por omisión, filtros URL protegidos y auditoría sin detalle privado. |
| `backend/config/test_privacidad_reuniones.py` (nuevo) | 15 regresiones de C01. |
| `backend/config/test_editor_reuniones.py` y `test_panel.py` | Ajuste de pruebas al contrato autorizado: un editor sin permiso ya no envía ni recibe el campo. |
| `frontend/src/components/EditorReunion.tsx` | Respeta la autorización privada; error visible/con foco, refresco seguro de catálogo, mensajes de guardado y avisos de apoyo. |
| `frontend/src/components/SelectorPersona.tsx` | Retorno de foco al botón de historial y contexto accesible por actividad/rol. |
| `frontend/src/components/HistorialAsignaciones.tsx` | Cierre por Escape coordinado con el retorno de foco. |
| `frontend/src/styles/main.css` | Barra móvil más compacta y foco visible del aviso de error. |
| Documentación | Este informe; propuesta de puestos requeridos; procedimiento de conciliación; continuidad, README, API y uso. El informe anterior conserva la evidencia original y enlaza esta actualización. |

Sin cambios en modelos, migraciones ni requisitos de dependencias. El servidor principal local se reinició para cargar C01; no es un despliegue.

## 2. Política C01 implementada

Se protege `Reunion.acceso_virtual` con `reuniones.consultar_acceso_virtual`, usando la autorización estándar `has_perm` de Django. El estado de personal, el acceso al panel y el grupo de reuniones no conceden por sí mismos ese permiso. No se modificaron permisos, grupos ni cuentas operativas. Se mantiene la semántica estándar de superusuario Django, que posee todos los permisos.

- Lectura: sin el permiso, el campo se omite, no se sustituye por una cadena vacía ni por un valor enmascarado.
- Modificación: exige el permiso privado y la autorización funcional correspondiente de creación/edición. El permiso privado de lectura por sí solo no autoriza guardar programas.
- Omisión: conserva el valor existente, incluso si el usuario sí tiene permiso privado. En una reunión nueva, la omisión conserva el valor vacío predeterminado del modelo.
- Envío explícito sin permiso: rechazado con 403, incluso si el valor es vacío, NULL o idéntico al existente. No se compara con el secreto ni se devuelve el valor en el error.
- Guardar otros campos: funciona sin autorización privada y sin alterar el secreto.
- Creación/reutilización: no copia el secreto del programa de origen ni modifica ese origen.
- Respuestas públicas y vista previa pública: nunca incluyen el campo, aunque quien solicite la vista previa tenga permiso privado.

### Rutas alternativas revisadas

| Superficie | Protección y resultado |
|---|---|
| `/api/privado/reuniones/<id>/` | Exige el permiso privado. Conserva el alcance existente: para consultar borradores también se necesita lectura de reuniones. |
| Lista/catálogo del editor | Catálogo sin secretos; indica únicamente si el usuario está autorizado a utilizar el campo. |
| GET/POST/PUT del editor completo | Lecturas/respuestas filtradas; comprobación de envío antes de validar/persistir; omisión segura. |
| `/api/editores/reuniones/previsualizar/` | Sin salida privada; rechaza un campo enviado sin permiso. |
| Lista/formularios del panel, creación, edición y «usar como base» | Campo omitido de descripción, iniciales y registros sin permiso; envíos forjados rechazados y omisión conservada. |
| Django Admin: formulario de alta, lectura/cambio e historial | Campo oculto sin permiso, POST forjado rechazado y formulario autorizado conserva omisión. El historial no registra el secreto ni enumera ese campo en los cambios nuevos. |
| Filtros URL de Admin de reunión, parte y apoyo | Se rechazan búsquedas por `acceso_virtual` o relaciones hacia ese campo sin autorización. Impide inferir el secreto observando conteos de resultados. |
| Consulta pública y siguiente reunión | Serializadores explícitos sin el campo, comprobados también con consulta HTTP anónima real. |
| Auditoría | Mensajes de editor/panel genéricos sin valores privados; Admin filtra el detalle del campo, conservando autor/operación y otros cambios. No se borró historia existente. |

Las versiones de reuniones siguen cubriendo el acceso privado para rechazar conflictos. Se firman con HMAC usando Django, sin revelar un hash simple que permita probar candidatos de un secreto de baja entropía. No hay nuevos secretos ni dependencias. Un formulario cargado con una versión anterior puede recibir 409 y deberá reabrirse; no se sobrescribe silenciosamente.

El alcance de C01 es el acceso virtual de reuniones. No se cambió en esta tarea la política de datos privados de salidas ni la restricción de teléfonos por conductor/día. No se afirma haber auditado toda la aplicación o todos los canales posibles.

## 3. A01 y mejoras de uso

Un error de guardado, vista previa o conflicto se presenta en un aviso enfocable. Al terminar la operación, React lleva foco y desplazamiento al aviso; el texto conserva las posiciones de actividad/puesto/campo entregadas por Django. No se duplicaron validaciones de negocio ni se alteraron sus reglas. El documento local permanece intacto; no se recarga automáticamente.

En un 409 se actualizan catálogo y lista, conservando el documento y su versión local para que el usuario decida qué hacer. Al volver a la lista también se refrescan los programas. No se aplica una fusión automática de cambios. El mensaje de guardado correcto se muestra en la barra visible.

El historial devuelve el foco al botón de origen al cerrar mediante Escape, Cerrar o elegir persona. Los selectores de reuniones añaden contexto accesible de actividad/tema/rol; apoyo incluye contexto de la fecha. Se conservan las etiquetas visibles y los componentes compartidos.

La barra conserva todas las acciones; se redujeron tipografía, separación y relleno en móvil. En 390×844 pasó de unos 288px a **193px** en el estado medido (reducción aproximada del 33%). No hubo desbordamiento horizontal. No equivale a haber validado comodidad en un dispositivo físico o con usuarios reales.

## 4. A02: implementado y pendiente

Los borradores siguen admitiendo puestos y duraciones pendientes. La revisión rápida y el contador de puestos continúan mostrando lo que falta. Se añadieron avisos de apoyo sin asignar, salto al bloque y advertencia en confirmación de publicación/corrección. No se exige automáticamente ninguna de las siete funciones del catálogo.

No se convirtió una duración desconocida en cero ni se completaron canciones/oraciones. El programa de prueba conserva hora final pendiente. El parser PDF no cambió; sus pequeños residuos de extracción quedan abiertos.

**No se aplicó todavía un bloqueo por puestos requeridos:** el modelo actual no distingue requerido de opcional, y los roles sugeridos por la Guía no prueban obligatoriedad. Persistir un puesto no basta para inventar esa regla. La publicación sigue admitiendo puestos vacíos si cumple las validaciones actuales; esta limitación impide dar A02 por resuelto.

La [propuesta concreta](propuesta-puestos-requeridos.md) recomienda un único campo nullable `Asignacion.requerido`, sin modelos nuevos, con NULL para datos anteriores o pendientes de clasificar. Explica migración, compatibilidad y el bloqueo propuesto para True sin persona; solicita decidir si NULL también debe impedir publicar hasta clasificar. No se creó ni aplicó esa migración, ni se implementó una excepción genérica.

## 5. Pruebas añadidas y resultados

15 pruebas nuevas de C01, además de las regresiones existentes:

1. Anónimo y autenticado sin permisos: rechazo sin secreto.
2. Lectura de reuniones sin permiso privado: editor, panel y Admin omiten el campo.
3. Editor sin permiso privado: puede editar otros datos y conservar el secreto.
4. Lector con permiso privado: puede consultar, no modificar.
5. Solo permiso privado: consulta la ruta privada de un publicado, sin abrir el editor completo.
6. Envíos explícitos no autorizados, incluso vacíos/iguales: 403 en creación, modificación y vista previa.
7. Editor con ambos permisos: modifica, omite conservando y borra solo con envío vacío explícito.
8. Alta con campo omitido; vista previa, consulta pública y auditoría sin secreto.
9. Panel sin permiso: omisión conserva y envío explícito rechaza.
10. Panel con permiso: modificación y omisión seguras.
11. Admin con/sin permiso: omisión conserva y auditoría segura.
12. Admin forjado rechaza; con ambos permisos modifica; historial visible a lectura no contiene secreto.
13. Cambio privado concurrente invalida versiones de editor/panel sin divulgar el campo.
14. Reutilización del panel limpia el acceso y rechaza envío no autorizado.
15. Filtros URL de Admin y relaciones hijas no permiten inferencia privada.

Resultado final: **123/123 pruebas Django/PostgreSQL aprobadas**; TypeScript y compilación Vite aprobados; calendario 1/1 y formularios 4/4 aprobados. `makemigrations --check --dry-run`: sin cambios. Las pruebas se ejecutaron en bases de pruebas, no sobre los registros operativos.

### Reensayo de extremo a extremo

Base independiente `cartelera_validacion_vm_20261018`, Django 18001 y Vite 15174; cuatro cuentas y 24 personas ficticias. La cuenta principal de edición no tenía permiso privado; otra cuenta ficticia se creó expresamente con él para probar la política. No se copiaron personas operativas ni credenciales reales.

Se repitió la semana 09–15/11/2026 desde el PDF adjunto, página 3, con reunión el martes 10 a las 19:30: creación/importación, 16 actividades, búsqueda y teclado, 15 puestos, siete apoyos, guardado, cierre/reapertura exacta, vista previa y publicación artificial tras confirmar. Una actividad sin tema se rechazó; cancelar la publicación no escribió. Las tres canciones y dos oraciones conservaron duración desconocida.

Se preparó una corrección de título/participante: la consulta pública siguió idéntica mientras se editaba, durante la vista previa y al cancelar. Confirmar sustituyó el mismo registro. Una consulta HTTP anónima real comprobó la ausencia de acceso virtual y contactos ficticios. Tras guardar otros datos y publicar/corregir sin permiso privado, el secreto ficticio seguía intacto. Auditoría sin ese marcador.

Se simuló otro editor modificando el programa y creando un borrador adicional. Se rechazó la versión anterior con 409; los cambios locales siguieron visibles, el aviso recibió foco y el catálogo se refrescó. Al regresar, lista/título nuevos aparecieron. No fue una prueba de carga simultánea.

Se probó duración 0 en la actividad 13 desde escritorio 1280×900 y móvil 390×844: ambos errores 400, texto con actividad/campo, foco en aviso y contenido local conservado. Coordenadas observadas del aviso: y≈206px y y≈217px; ambos dentro del viewport. Capturas revisadas visualmente. Escape/Cerrar devolvieron foco al botón de historial; el guardado correcto quedó visible en la barra.

Reutilizar la reunión corregida conservó estructura y limpió fecha, personas, apoyo y privados; la copia de comprobación no se guardó.

Evidencias locales ignoradas por Git: `output/validacion-vm/correcciones-*.log/json/png`. Scripts de ensayo en `datos-locales/correcciones-vm-*`. Los errores de predicado/selector del script de automatización se corrigieron y no se clasificaron como fallos del producto.

## 6. Datos y conciliación

No se aplicó ninguna correspondencia ni se crearon cuentas definitivas. El [procedimiento de conciliación](procedimiento-conciliacion-nombres.md) define exactos, normalizados, ambiguos, marcadores sin persona, confirmación manual por aparición, procedencia, plan revisable, comprobación de cambios concurrentes e idempotencia futura. No hay un comando de aplicación automático.

La huella de los 19 modelos concretos operativos fue idéntica antes/después: `91e75c72ec617e58b142f54d200b99a37051f5067d41a61827287b3666bfecd0` (no abarca tablas M2M autogeneradas). Las consultas de diagnóstico fueron READ ONLY. Permanecen los 123 casos de vinculación de fuentes y los demás pendientes del informe anterior.

El entorno ficticio, sus cuentas, credencial y procesos se retiraron al terminar. No se modificaron datos operativos, estados de publicación reales ni permisos reales. Sin despliegue ni Oracle, sin dependencias nuevas.

## 7. Estado y decisiones siguientes

| Hallazgo | Estado |
|---|---|
| C01 — Crítico | Corregido y cubierto por matriz de rutas/permisos y regresiones, incluido Admin/filtros. |
| A01 — Alto | Corregido y verificado en escritorio/móvil; sin pérdida de cambios. |
| A02 — Alto | Parcial: avisos implementados; clasificación de puestos y bloqueo pendientes de aprobación. |
| A03 — Alto, datos | Procedimiento preparado; ninguna correspondencia aplicada. |
| Foco, etiquetas, catálogo, barra y guardado | Correcciones autorizadas implementadas y verificadas. |
| Residuos PDF y formatos definitivos | Pendientes; no se alteró el importador. |
| Validación con responsables reales | Pendiente; el recorrido automatizado no sustituye esa prueba. |

Decisiones a aprobar: campo y migración de puestos requeridos; tratamiento de NULL al publicar; conservación de clasificación al reutilizar y quién puede definirla. Las identidades requieren autorización separada de un plan concreto. No hay una excepción de publicación propuesta/implementada en esta entrega.

Siguiente paso recomendado: revisar la propuesta A02 antes de imponer reglas, después repetir VM con esas reglas y un responsable usando datos ficticios. La aplicación permanece en validación local; no se avanza con Pública, Predicación ni producción por esta entrega.
