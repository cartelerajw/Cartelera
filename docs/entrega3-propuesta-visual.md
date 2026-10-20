# Entrega 3: diagnóstico y propuesta visual

19/10/2026 · **Para revisión; no implementada en el producto.**

API-01, COMP-01 y PERF-01 tienen cierre técnico aceptado. PROD-01 está implementado, con integración real Nginx/Linux pendiente. Esta entrega se limita a observar, documentar y preparar una maqueta separada. No autoriza operación, producción ni ampliación funcional.

## Material para evaluar el diseño

- [Prototipo navegable, con ejemplos ficticios](propuestas/entrega3/index.html). Abrir el archivo en un navegador; funciona sin Django y sin conexión a la API. Permite alternar entre ambos programas, letra grande, contraste y una demostración de los controles visibles con sesión. **Iniciar sesión en esta maqueta no autentica a nadie** ni cambia permisos; solo muestra la presentación propuesta. Guardar/publicar no están implementados.
- [Comparación antes/propuesta](../output/playwright/entrega3/comparacion.html): capturas reales del producto aislado y de la maqueta, con los mismos datos ficticios, seleccionables por programa y resolución. Abrir como archivo local. Las imágenes se conservan en esa carpeta ignorada; no son parte del producto ni deben confundirse con resultados de usuarios.
- Evidencia original local: `output/playwright/entrega3/original-<pagina>-<ancho>.png`. **No distribuir ni añadir a Git:** puede contener nombres e información de acceso de la fuente. La comparación distribuible no reproduce esos datos.

La banda «Propuesta para revisión» y la muestra de formulario pertenecen exclusivamente a la maqueta; no se proponen para la cartelera pública. Las fotografías de la portada no se sustituyen ni recrean. Se dejan para revisión la propuesta en http://127.0.0.1:18003/ y comparación en http://127.0.0.1:18004/, solo localhost y archivos ficticios, sin backend/base. Ver [instrucciones](propuestas/entrega3/README.md). Se verificaron mediante HTTP; la automatización bloquea `file:`, por lo que no se declara probado ese acceso automatizado.

## 1. Método y límites

Se revisó la [cartelera original de Punta Gorda](https://puntagorda.github.io/cartelera/) en Chromium y las capturas de la [auditoría anterior](auditoria/comparacion-estetica.md). Se tomaron capturas nuevas de portada, Vida y Ministerio, Reunión Pública y Predicación en **390×844,768×1024 y1280×900**:12 originales y12 actuales. Se esperó la carga remota de los programas originales; en la portada actual se cargaron las imágenes diferidas antes de capturar.

La aplicación actual se sirvió desde Django con PostgreSQL ficticio independiente. Vida y Ministerio tiene14 actividades de ejemplo y cinco secciones; Pública tiene cuatro actividades. No son programas oficiales ni plantillas obligatorias. Se utilizaron únicamente personas ficticias. No se leyó ni modificó información operativa para preparar estas vistas.

Se midieron tamaños, posiciones, alturas de controles, etiquetas y estilos calculados. Se probaron teclado, búsqueda, diálogo del historial, foco y un error de vista previa del editor actual. No participaron responsables reales ni usuarios de lector de pantalla. No se ejecutó un certificador WCAG y no se declara conformidad integral. La revisión detallada del editor se hizo sobre Vida y Ministerio; no equivale a recorrer exhaustivamente todos los formularios de los otros módulos.

Se compararon huellas SHA-256 de149 archivos de `backend/`, `frontend/` y `deploy/`, incluidos los cambios previos no confirmados: **sin diferencias durante esta fase**. No se modificaron componentes, CSS del producto, endpoints, modelos, permisos, publicaciones ni dependencias. Las nuevas escrituras se limitan a documentación/maqueta y fixtures/evidencias aislados. No se volvió a ejecutar la suite164/7: su resultado pertenece a la Entrega2; aquí no cambió el producto.

## 2. Comparación con la referencia e identidad que conservar

| Elemento | Referencia observada | Aplicación actual | Propuesta |
|---|---|---|---|
| Organización | Portada de una columna, categorías Predicación/Reuniones/Congregación | Misma estructura y nueve fotografías locales | **Conservar** categorías, nombres y recorrido corto. Sin indicadores, gráficos ni dashboard. |
| Portada | Fondo `#f0f2f5`, título azul `#1e3a5f`, tarjetas fotográficas, radios12px y sombra suave | Fondo coincidente; marca `#203f66`; tarjetas aprox.512px frente500px en referencia | Conservar fotografías, recortes reconocibles, degradado oscuro y tarjeta completa como enlace. Diferencias de unos píxeles son secundarias. |
| Tipografía | Portada system UI; programas declaran Noto Sans y fallbacks. H1 de38,4px escritorio/24,8px móvil | System UI, títulos36,8/24px; texto base16px | Mantener system UI inicialmente: ya está disponible, no hay descarga/dependencia nueva. Jerarquía y tamaño importan más que sustituir la fuente. Noto exacta requeriría una decisión posterior. |
| Encabezados | Título centrado; cabecera semanal dorada `#efe4b5 → #efe0a1` | Bloque de título grande, relleno de color diferente en cada página | Título centrado más corto y fecha semanal dorada en ambos programas. Mantener marca y login pequeño; retirar altura ornamental, no información. |
| Secciones VM | Tesoros gris `#585858 → #4b4b4b`, Maestros dorado `#d4a600 → #c89b00`, Vida Cristiana rojo `#c50000 → #b30000` | Todas las partes reciben la misma banda oliva | Recuperar señales gris/dorado/rojo, una por tramo de sección. Apertura y cierre neutros. Texto además de color. Ajustar dorado para contraste. |
| Tarjetas de programas | Fondo blanco, borde fino, radios14px, sombra discreta | Estética cercana; demasiados bloques y etiquetas repetidos | Una tarjeta por reunión, filas separadas por líneas suaves. Sin sombras anidadas. |
| Participantes | Columna de asignaciones junto al tema, también en móvil | En390 se apilan título, hora, duración, detalle y lista | Columna tema/asignaciones cuando hay ancho útil; salto a una columna si hace falta. Roles y nombres permanecen explícitos. |
| Iconografía | Pocos indicadores decorativos | PG, flecha de retorno y controles con texto | Mantener texto claro; iconos opcionales decorativos, nunca único nombre accesible. Sin biblioteca de iconos. |
| Edición | No tiene equivalente de editor integrado | Misma cartelera con edición solo por permiso y panel de encargados | **Adaptación intencional que se conserva.** El público no recibe herramientas de edición; la consulta mantiene prioridad visual. |
| Accesos privados | La referencia muestra información que aquí es restringida | Protegidos por permisos del servidor | La fidelidad estética **no incluye copiar esa exposición**. No cambia SEC-01 ni C01. |

Agasajo de Oradores sigue siendo una diferencia de alcance; no se propone crearlo. Exhibidores continúa oculto por decisión anterior. El alias del mapa ya está corregido; no se vuelve a presentar como pendiente.

## 3. Diagnóstico visual y de uso

| ID / prioridad / tipo | Problema y evidencia reproducible | Propuesta mínima |
|---|---|---|
| V03-01 · **Alta** · Inconsistencia confirmada | `Programa.tsx`, bucle de partes:14 etiquetas para14 actividades del ejemplo VM; todas oliva. Comparar `actual-vida-390.png` con referencia y maqueta. | Encabezados semánticos por tramos consecutivos de `seccion`, con colores reconocibles. No agrupar secciones separadas ni reordenar actividades. |
| V03-02 · **Alta** · Presentación confirmada | Primera actividad VM comienza aY1008 en390, fuera de la primera pantalla; tarjeta mide3157px. En escritorio el grid coloca cada hermano sucesivo en nuevas filas: tema, horas y lista dejan espacios. `main.css`, reglas `.parte` y grid a48rem. | Envolver tema/metadatos y asignaciones en dos zonas claras; una fila por actividad. Mantener todas las referencias y participantes visibles. |
| V03-03 · **Alta** · Inconsistencia confirmada | Pública comparte el listado genérico de partes: banda «Programa» repetida cuatro veces y misma jerarquía para apertura, discurso y estudio. `actual-publica-*.png`. | Fecha/hora dominantes; actividad y detalle a la izquierda, roles/nombres a la derecha. Mostrar títulos reales del discurso/estudio y datos complementarios existentes. |
| V03-04 · **Media** · Mejora de presentación | Bloque de título, imprimir, retorno, selector, seis botones de periodo y texto del intervalo preceden al programa. Primer programaY784 en móvil. `Consulta.tsx`. No son filtros inútiles ni funciones a eliminar. | Fila de consulta más compacta. Mes y próxima reunión visibles; restantes acciones dentro de «Más fechas». El mes anterior se deja visible en la maqueta. Mantener intervalo elegido y todas las opciones actuales. **Requiere aprobación de esta reorganización.** |
| V03-05 · **Media** · Riesgo potencial | Login20px, retorno22px y summary de fechas22px de alto. Eso solo no demuestra incumplimiento WCAG, pues hay excepciones por separación/contexto. | Objetivos cómodos de44px en controles principales, apariencia discreta mediante padding transparente; comprobar separación y nombres. |
| V03-06 · **Media** · Limitación de comodidad | Editor VM de14 actividades:126 controles visibles, barra fija182px en1280/768 y165px en390. No hay desbordamiento ni controles sin etiqueta en esa muestra. La cantidad corresponde a datos reales del programa, no a un fallo por sí sola. | Jerarquía de sección coherente con consulta; conservar navegación «Ir a sección», revisión rápida y selector/historial. Reducir repeticiones visuales y comprobar foco bajo barra. No eliminar campos ni cambiar a otro editor. |
| V03-07 · **Media** · Adaptación pendiente | Predicación conserva modalidad, conductor y territorios pero usa tarjetas más altas que las filas de la referencia. Sin desbordamiento en las tres vistas. | Mantener personalidad verde y filas por salida; alinear hora/modalidad/ubicación/participantes. No mostrar acceso privado ni teléfonos en la vista pública. |
| V03-08 · **Baja** · Mejora opcional | Portada ya conserva fotografías, categorías y columna única. Preferencias/login añaden altura. | Ajustes pequeños de espaciado después de los programas; no rehacer portada ni incorporar nuevos módulos. |

No se detectó desbordamiento horizontal en las12 vistas actuales medidas. Eso no prueba por sí solo comodidad: la densidad y el desplazamiento vertical siguen siendo los problemas principales observados.

## 4. Sistema de diseño propuesto

Valores iniciales para revisar, no nuevos estilos aplicados a la app:

| Uso | Valor propuesto | Motivo |
|---|---|---|
| Fondo / superficie / texto | `#f0f2f5` / blanco / `#203449` | Continuidad con portada y producto. |
| Texto secundario / enlace | `#526879` / `#174e70` subrayado | Jerarquía sin texto demasiado pálido. |
| Fecha de programas | `#efe0a1` y texto `#292616` | Familiaridad del programa semanal original. |
| Apertura/cierre/excepciones | Gris muy claro y texto oscuro | No competir con las tres secciones principales. |
| Tesoros | `#545454` / blanco | Referencia gris; contraste7,57:1. |
| Maestros | `#ead17a` / `#342800` | Dorado reconocible, contraste9,59:1. No copiar blanco sobre dorado: en los extremos medidos de la referencia da2,27–2,58:1. |
| Vida Cristiana | `#a6252b` / blanco | Rojo cercano, menos intenso; contraste7,19:1. |
| Texto base / nombres |16px / aprox.15–16px | Evitar obtener densidad reduciendo toda la tipografía. Roles secundarios de la maqueta12,8px: valorar subirlos a14px al implementar y volver a medir. |
| Títulos | Página24–38px; fecha20–24px; secciones16px; actividad16px seminegrita | Jerarquía por nivel, no un nuevo H1 por actividad. |
| Espaciado | Escala4/8/12/16/24px; filas12–16px de padding | Ritmo consistente y menor repetición de márgenes. |
| Borde/radio/sombra |1px `#d9e2e9`; tarjetas12–14px; controles6–8px; sombra suave | Misma familia visual; una superficie por programa. |
| Estados | Hover leve; foco visible contrastado; error con texto y borde; pendiente con etiqueta explícita | No depender solo de rojo/verde ni borrar detalles del servidor. |

Texto `#203449` sobre blanco:12,74:1; secundario `#526879`:5,81:1. Cálculo sRGB sobre estos pares planos, no auditoría completa de fotografías/gradientes/estados. La propuesta respeta el criterio de [contraste mínimo del W3C](https://www.w3.org/WAI/WCAG22/Understanding/contrast-minimum.html) en estos pares; falta revisar todas las combinaciones finales.

No se agregan fuentes, librerías, iconos o dependencias. La futura implementación reutilizaría variables CSS y componentes existentes; la maqueta estática no constituye una segunda arquitectura de frontend.

## 5. Vida y Ministerio

Composición propuesta:

1. Marca/login discreto y preferencias; retorno reconocible.
2. Título centrado, imprimir secundario y consulta de fechas compacta.
3. Una tarjeta con fecha y hora reales. Mostrar fin previsto solo si existe; si es parcial, explicar una vez que faltan duraciones, sin inventar horas.
4. Apertura → Tesoros → Maestros → Vida Cristiana → Cierre **en el orden efectivamente guardado**, que puede incluir otras secciones y excepciones.
5. Cada actividad conserva su título, referencia, duración/hora disponibles y todos los roles/nombres. Canciones y oraciones siguen siendo actividades independientes cuando así están guardadas; no se fusionan por estética.
6. Apoyo después del programa y notas públicas al final. Acceso privado solo con el componente y permiso actuales. Edición contextual solo para quien pueda editar.

La presentación agrupa únicamente **tramos consecutivos** con la misma sección explícita. No deduce tipo a partir del título ni mueve una actividad por reconocer una palabra. Secciones desconocidas, vacías o excepcionales reciben aspecto neutro y su texto real. Si una sección reaparece más adelante, se repite el encabezado allí. Sin cantidades fijas, canciones ni roles obligatorios nuevos.

En390px la maqueta mantiene tema/asignaciones en dos columnas con ajuste de nombres; por debajo de350px pasa a una columna. Ese umbral es provisional: con texto ampliado o nombres largos debe primar legibilidad sobre densidad. No esconder referencias, participantes o notas detrás de desplegables en la consulta pública.

## 6. Reunión Pública

La tarjeta usa fecha/hora y cabecera dorada de la referencia, con filas de actividad más legibles. Roles como Presidente, Orador, Conductor o Lector se muestran **si existen en las asignaciones**, con sus valores reales, sin crearlos o convertirlos en obligatorios. El tema del discurso y del estudio proceden del título de sus actividades; referencias y detalles siguen visibles.

El modelo no tiene un campo independiente `congregacion` en Reunion. En el ejemplo la congregación está expresamente escrita en el texto público de una actividad ficticia y se muestra como texto; no se extrae ni deduce automáticamente de notas/nombres. Si ya existe información de encabezado mediante actividad informativa, se presenta preservando ese registro. Darle un campo nuevo sería otro alcance y **no se propone aquí**.

No imponer una tabla rígida de ocho filas que descarte actividades excepcionales, canciones o cierre. La maqueta muestra cuatro actividades porque esos son sus datos de ejemplo, no porque esa sea la cantidad requerida. Una futura presentación especializada comparte fila de actividad y asignaciones con VM, pero mantiene la jerarquía propia de Pública.

## 7. Responsive y comparación verificable

Medidas sobre los mismos DTO públicos ficticios. «Primera actividad» es posiciónY desde el inicio del documento. La maqueta incluye la banda de revisión que no iría al producto; las cifras no son un compromiso exacto del futuro CSS.

| Programa / ancho | Primera actividad actual → propuesta | Altura de tarjeta actual | Desbordamiento actual/propuesta |
|---|---|---|---|
| VM1280 |893 →591px|3010px|No / No|
| VM768 |887 →575px|3292px|No / No|
| VM390 |1008 →699px|3157px|No / No|
| Pública1280 |893 →548px|1140px|No / No|
| Pública768 |887 →532px|1140px|No / No|
| Pública390 |1008 →648px|1201px|No / No|

La página completa VM390 baja4043→2553px en este ejemplo; no usar esa reducción para comparar programas con contenido diferente. Se conservan14 actividades, cinco tramos de sección, participantes, apoyo y notas. Pública conserva sus cuatro actividades y asignaciones. La maqueta también se comprobó en390 con letra20px sin desbordamiento.

Plan por tamaño:

- **1280:** contenido máximo cercano a1000px; tema/asignaciones alineados; fechas y acciones en pocas filas. Portada continúa estrecha y en una columna.
- **768:** mismas zonas, sin saltos extra por elementos hermanos del grid; controles envuelven sin desbordar.
- **390:**16px de margen, controles cómodos, metadatos juntos, actividades completas. Si dos columnas dejan de ser legibles, apilar tema y asignaciones dentro de la misma fila, sin pérdida de contenido.
- **Texto ampliado/zoom:** permitir reflujo y crecimiento de controles; comprobar320px y zoom200% durante implementación. La prueba de20px de la maqueta no reemplaza esa verificación.
- **Impresión:** conservar información y ocultar acciones. Evitar partir una actividad entre páginas, sin obligar a que una reunión larga quepa entera en una hoja. No cambia el generador PDF del backend.

## 8. Accesibilidad y comportamientos que ya funcionan

Verificaciones del producto actual:

- En una pestaña nueva, primerTab alcanza «Saltar al contenido»; Enter lleva el foco a `contenido`. Un primer ensayo conservaba el foco de navegación previa y se descartó como medición inválida.
- Selector de persona: búsqueda por teclado disponible; el diálogo de historial cierra con Escape y restaura foco en su botón.
- Editor VM:126 controles visibles en la muestra, ninguno sin etiqueta accesible detectada. No desbordó en las tres resoluciones.
- Título vacío y **Vista previa**:400, mensaje «Tema o título: Este campo no puede estar en blanco», foco en bloque `role=alert` y estado sin guardar visible. No se guardó ni publicó el formulario.

Mejoras propuestas, no implementadas:

1. Encabezados semánticos de sección y orden lógico DOM: fecha → actividad → metadatos → roles. El diseño por columnas no debe alterar la lectura asistida.
2. Ampliar objetivos de interacción. La recomendación de44px es una preferencia de comodidad; [WCAG2.5.8](https://www.w3.org/WAI/WCAG22/Understanding/target-size-minimum.html) establece24px y excepciones de separación/contexto. Las alturas20/22px no se etiquetan automáticamente como incumplimientos.
3. Revisar contraste de estados, foco, enlaces y texto sobre fotos. Mantener preferencia de alto contraste y reducción de movimiento ya disponibles.
4. Conservar el mensaje de error completo y su foco; valorar, después de aprobar alcance, asociación `aria-describedby`/`aria-invalid` en campos concretos, sin duplicar validación de Django ni crear otra capa de reglas.
5. Comprobar que la barra fija no tape el campo enfocado, conforme a [foco no oculto del W3C](https://www.w3.org/WAI/WCAG22/Understanding/focus-not-obscured-minimum.html). La altura medida es un riesgo a evaluar, no evidencia de un fallo ya reproducido.
6. Conservar etiquetas contextuales de participantes repetidos, texto de estado de guardado y separación entre guardar borrador/publicar corrección. Ninguna compactación debe ocultar advertencias o confirmaciones.
7. Validar con lector de pantalla y responsables reales antes de aceptar uso operativo; no deducir facilidad de uso solo por capturas o pruebas DOM.

## 9. Plan de implementación propuesto

Cada bloque se revisaría por separado; no está autorizado todavía modificar componentes.

| Orden / componente / archivos | Solución e impacto | Riesgo y criterio de aceptación |
|---|---|---|
|1 · VM · `Programa.tsx`, `main.css`; pequeño componente de actividad solo si evita duplicación real | Agrupar tramos de sección; envolver tema/metadatos/asignaciones; paleta y cabecera semanal. Primera mejora de consulta pública. | No perder partes sin título, secciones desconocidas/repetidas, canciones o puestos vacíos. Misma cantidad, orden y contenido que DTO; texto accesible y colores distinguibles; sin exposición privada. |
|2 · Pública · `Programa.tsx`, mismo CSS y fila compartida | Jerarquía fecha/actividad/asignaciones. Datos complementarios existentes, sin inferir campos. | No duplicar Presidente/Orador al intentar resumir encabezado ni ocultar actividades. Programas excepcionales conservados; referencias y roles íntegros. |
|3 · Responsive/fechas · `Consulta.tsx`, `main.css`, `App.tsx` solo si requiere ajuste de cabecera | Compactar título y filtros; «Más fechas» agrupa acciones secundarias. Mantener retorno/login y todas las consultas. | Aprobación necesaria del agrupamiento. Probar mes, Hoy,7días, próxima, anterior/seleccionado/siguiente e intervalo, sin cambiar API, permisos ni fechas.390/768/1280 sin desbordamiento. |
|4 · Predicación · `Programa.tsx`, `Consulta.tsx`, CSS | Filas compactas propias, verde y navegación coherente. | Mantener distinción telefónica/presencial, territorios y PDF; ningún teléfono/acceso privado en público. SEC-01 y teléfonos se repiten como regresión. |
|5 · Editor/formularios · `EditorReunion.tsx`, `EditorPredicacion.tsx`, `SelectorPersona.tsx`, `Panel.tsx`, CSS según problema concreto | Compartir señales de sección y ajustar espaciado/tamaño de controles, manteniendo componentes de búsqueda/historial. No reescribirlos. | No ocultar clasificación de puestos, mensajes, cambios sin guardar ni publicación/corrección. Teclado/foco bajo barra, móvil y errores; cambios ARIA se prueban individualmente. |
|6 · Portada/panel · `Portada.tsx`, `App.tsx`, CSS solo si se justifica | Ajustes mínimos de espaciado/consistencia después de los programas. | Mismas fotos y categorías, columna única, acceso discreto y panel solo según permisos. No dashboard ni nuevos módulos. |

Después de cada bloque aprobado: capturas en tres resoluciones, teclado y contenido antes/después. Antes de cerrar la implementación: TypeScript/Vite, pruebas frontend y suite Django completa, especialmente SEC-01, DAT-01, C01, A02, publicación/correcciones, teléfonos y PDF. Sin migraciones ni datos reales. Si se necesita una regla/estructura de datos nueva, detener ese cambio y solicitar decisión.

## 10. Git: revisión y consolidación propuesta

Al comenzar seguían sin confirmar las dos entregas anteriores. Los cambios incluyen privacidad/concurrencia en Admin/panel/editor, robustez y rendimiento de Predicación, alias del mapa, límites de Guía, pruebas y documentación. No había cambios staged; no se hicieron commits ni push en esta fase. La propuesta añade solo documentación y cuatro archivos de maqueta con datos ficticios.

Unidades propuestas de commits locales, con compilación/pruebas apropiadas antes de cada punto:

1. **Seguridad e integridad (Entrega1):** `predicacion/privacidad.py`, `admin_privacidad.py`, `config/admin_integridad.py`, Admin de los cuatro módulos/cuentas, política del panel/editor, frontend de privados y `test_p0_seguridad.py`/adaptaciones de tests. Mantener privacidad y coordinación juntas: los mixins tienen dependencias cruzadas.
2. **Editor Predicación: entradas y SQL (Entrega2):** validación de tipos y `Prefetch` en `editor_predicacion.py`, pruebas de entradas/DTO/presupuesto en `test_editor_predicacion.py`.
3. **Compatibilidad del mapa:** alias en `urls.py` y únicamente su prueba en `test_produccion.py`.
4. **Guía PDF:** límite compartido, importador/helperfrontend, Nginx y sus pruebas; documentación de importación/despliegue.
5. **Evidencia documental de auditoría y cierres:** informes y sondas revisados, continuidad y guías relacionadas. Mantener evidencia histórica identificada como histórica.
6. **Propuesta visual:** este informe y `docs/propuestas/entrega3/`, sin CSS/componentes del producto.

`editor_predicacion.py` y `test_produccion.py` mezclan entregas: no se deben añadir completos en el primer commit. Revisar por bloques y validar cada estado intermedio. Evitar `git add .`. Esta fase deja preparada la división para revisión; **los puntos de recuperación aún requieren materializar esos commits**, no se declara que ya existan.

Exclusiones verificadas: credencial ficticia, capturas/logs originales y actuales, planes privados, respaldos, `.env` reales, dependencias instaladas y `dist` están fuera de la selección. `git check-ignore` confirmó las capturas y credencial; solo `.env.example` aparece entre archivos de entorno versionados. No se revisaron ni copiaron los secretos locales. Las capturas originales nunca deben incluirse aunque su web sea pública. Las imágenes de comparación usan exclusivamente personas ficticias y también se mantienen en la carpeta de evidencia ignorada.

Antes de confirmar: revisar el diff staged y nombres de nuevos archivos; detectar credenciales reales y salidas de cuadernos, distinguiendo claves ficticias de tests; ejecutar tests pertinentes. Los informes/sondas contienen rutas y fixtures, no deben incorporar respuestas privadas. Esto no es una certificación exhaustiva de ausencia de secretos en toda la historia Git.

## 11. Decisiones que quedan para aprobación

1. Aprobar las bandas gris/dorado con texto oscuro/rojo y apertura-cierre neutros, manteniendo la identidad original.
2. Aprobar cabecera de página más corta y consulta de fechas compacta con acciones secundarias bajo «Más fechas», conservando todas las funciones.
3. Aprobar la presentación tema/asignaciones a dos columnas cuando resulte legible, con apilado al faltar espacio. Definir tras prueba visual si los roles secundarios deben ser14px como mínimo.
4. Confirmar system UI sin nuevas fuentes por ahora y la cabecera dorada compartida para ambos programas.
5. Aprobar el orden de implementación: VM → Pública → responsive/consulta → Predicación → formularios → ajustes menores de portada/panel.
6. Revisar la división de commits de las entregas anteriores antes de consolidar. PROD-01 continúa pendiente de Nginx real; la aceptación visual no cierra esa verificación ni habilita producción.

**Esperar aprobación antes de modificar el producto.** La maqueta demuestra una alternativa visual, no validación con responsables ni aceptación operativa. No se modificaron datos operativos, no se publicaron programas reales, no se aplicaron conciliaciones, no se cambiaron permisos/modelos ni se configuró alojamiento.
