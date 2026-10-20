# Entrega 3: implementación visual y verificación

20/10/2026 UTC, sesión del19/10 en Montevideo. Diseño autorizado en `docs/entrega3-propuesta-visual.md`, implementado por bloques después de consolidar las entregas anteriores. **Pendiente de revisión del usuario; no implica aceptación operativa ni preparación para producción.**

## Resultado y archivos modificados

| Bloque | Implementación | Archivos |
|---|---|---|
|1 · Vida y Ministerio|Bandas gris/blanco, dorado/texto oscuro, rojo/blanco; apertura/cierre neutros. Encabezados por tramos consecutivos, no por actividad. Fecha semanal dorada, actividades con contenido/metadatos y asignaciones.|`Programa.tsx`, nuevo `PartesReunion.tsx`, nuevo `lib/presentacionReunion.ts`, `styles/main.css`|
|2 · Reunión Pública|Cabecera semanal dorada y filas para actividades reales, títulos, referencias, roles, nombres y detalles. Reutiliza fila de reunión sin imponer una lista fija de campos. Conserva sección explícita y excepciones.|`Programa.tsx`, `PartesReunion.tsx`, mismo CSS|
|3 · Navegación/responsive|Título y filtros compactos. Mes anterior/próxima reunión visibles; Hoy,7días, mes seleccionado/siguiente e intervalo personalizado dentro de «Más fechas». Todas las consultas conservadas. Login/retorno/preferencias con área de interacción mayor.|`Consulta.tsx`, mismo CSS|
|4 · Predicación|Dos zonas para conductor/auxiliar y territorios cuando caben. Tarjetas menos altas, tipografía y navegación consistentes. Modalidades, notas públicas, enlaces y descarga PDF conservados.|`Programa.tsx`, mismo CSS|
|5 · Editores/formularios|Señal de sección en el borde del editor VM, etiquetas/metadatos secundarios de14px, controles más cómodos. Barra estática en móvil/tablet o ventanas de poca altura; escritorio conserva barra fija con márgenes de desplazamiento para foco.|`EditorReunion.tsx`, mismo CSS. Sin reescritura de editores/selección/historial.|
|6 · Portada/panel|Se conservan componente de portada, nueve fotografías, categorías y columna única. Solo tamaño/área de preferencias y login; panel con controles más cómodos y texto secundario de14px.|Solo CSS; sin cambios en `Portada.tsx`, `Panel.tsx`, permisos o navegación administrativa.|

Pruebas frontend nuevas en `frontend/tests/formularios.mjs`: conservación de orden/objetos al agrupar, secciones repetidas y excepcionales, vacías y color neutro. No hay cambios backend, modelos, migraciones, dependencias ni lockfiles.

La agrupación usa `seccion` explícita y conserva los objetos originales: si una sección reaparece tras otra, recibe un encabezado nuevo en su posición. No se deduce el tipo por título. Las actividades sin título conservan referencia y asignaciones. «Sin sección» es una etiqueta visual para el valor vacío, no una escritura a la base.

Los nombres especialmente extensos (más de48 caracteres o rol de más de40) activan apilado para facilitar lectura, incluso en escritorio. Es una heurística de presentación, no validación de nombres ni límite de datos: no trunca ni rechaza texto. Para los demás casos, una consulta de contenedor permite dos columnas solo desde30rem de espacio útil. En móvil se prioriza apilado y16px de texto normal sobre la densidad de la maqueta.

## Capturas antes/después

[Comparación interactiva de capturas](../output/playwright/entrega3-implementada/revision/index.html), con selección de VM/Pública y390/768/1280px. Usa **la aplicación implementada**, no la maqueta anterior. Imágenes de ambos lados con los mismos datos ficticios; ninguna imagen original con información personal.

Vistas directas:

- [Vida y Ministerio antes,390px](../output/playwright/entrega3/actual-vida-390.png) → [implementado,390px](../output/playwright/entrega3-implementada/final-vida-390.png).
- [Vida y Ministerio implementado,1280px](../output/playwright/entrega3-implementada/final-vida-1280.png).
- [Reunión Pública antes,390px](../output/playwright/entrega3/actual-publica-390.png) → [implementado,390px](../output/playwright/entrega3-implementada/final-publica-390.png).
- [Reunión Pública implementada,1280px](../output/playwright/entrega3-implementada/final-publica-1280.png).
- [Predicación móvil](../output/playwright/entrega3-implementada/final-predicacion-390.png), [portada móvil](../output/playwright/entrega3-implementada/final-portada-390.png), [panel móvil ficticio](../output/playwright/entrega3-implementada/bloque6-panel-390.png).
- [Impresión VM de prueba](../output/playwright/entrega3-implementada/impresion-vm.pdf), dos páginas, con personas ficticias.

Las imágenes/logs/PDF están en `output/playwright/entrega3-implementada/`, ignorado por Git. Están disponibles localmente para revisión; no se publicaron ni se incorporan al repositorio. Se revisaron visualmente capturas de escritorio/móvil y la impresión renderizada. La referencia sigue siendo la [cartelera original](https://puntagorda.github.io/cartelera/); se conservaron fotografías, organización y señales de sección aprobadas.

## Mediciones responsive finales

Mismo ejemplo VM14 actividades y Pública4 actividades del diagnóstico, con personas ficticias. Y indica inicio de primera actividad desde la parte superior del documento; no es tiempo de carga.

| Ancho | VM antes → implementado | Pública antes → implementada | Desbordamiento final |
|---|---|---|---|
|1280|893 →624px|893 →624px|No|
|768|887 →617px|887 →617px|No|
|390|1008 →761px|1008 →761px|No|
|320|Sin captura previa comparable →874px|Sin captura previa comparable →874px|No|

Altura VM390:4043→3199px, conservando14 actividades, cinco tramos, asignaciones, apoyo y notas. Pública390:2086→1622px. No se alcanzan exactamente las alturas de la maqueta: se aumentaron roles/metadatos a14px y se apila antes para favorecer legibilidad. En320px el programa aún requiere desplazamiento para llegar a la primera actividad; no se ocultan referencias ni avisos para evitarlo.

Portada: nueve fotografías cargadas y sin desbordamiento en las cuatro anchuras; sin cambio de categorías. Predicación, panel y editores también sin desbordamiento en320/390/768/1280.

## Accesibilidad y recorridos

| Prueba | Resultado / alcance |
|---|---|
|Contenido y orden|Comparación con DTO público: todos los títulos, referencias, roles y participantes presentes; mismo orden. VM14/Pública4. Apoyo y notas conservados.|
|Excepciones en interfaz|DTO ficticio sustituido solo en navegador: apertura, Tesoros consecutivos, sección extraordinaria, Tesoros reaparece, sección vacía/actividad sin título y cierre. Siete actividades/seis tramos, orden y detalle intactos en cuatro anchos. Nombres largos apilados sin truncar. No se alteró la base.|
|Fuentes|Roles y metadatos normales comprobados≥14px. Texto general16px; tipografía system UI existente.|
|Contraste|Pares aprobados mantenidos: blanco/gris7,57:1; oscuro/dorado9,59:1; blanco/rojo7,19:1. Alto contraste sigue disponible. Esto no equivale a una auditoría completa de cada estado/fotografía.|
|Teclado público|PrimerTab a Saltar al contenido; Enter enfoca contenido. Foco visible. Enlaces/mapa operativos.|
|Foco editor|Recorrido de todos los controles visibles habilitados:250 en escritorio y252 en las otras vistas de esa muestra (incluye botones y summaries). Ninguno oculto por la barra. En768/390/320 la barra es estática.|
|Búsqueda/historial|Activación por teclado, búsqueda de persona ficticia, diálogo, Escape y restauración al botón de historial aprobados. No se cambiaron sus componentes.|
|Errores/cambios sin guardar|Título vacío + Vista previa devuelve400, mantiene mensaje concreto, foco en `role=alert` y estado sin guardar. No se guardó ni publicó el formulario.|
|Texto ampliado|Preferencia existente21px en390; VM/Pública/Predicación sin desbordamiento. Alto contraste conservado.|
|Ampliación200%|Contenido CSS ampliado al200% en1280×900: VM/Pública/Predicación sin desbordamiento. Editor:234 controles habilitados recorridos, sin foco tapado. **No se presenta como zoom nativo del navegador.** Los atajosCtrl+Plus de Chromium automatizado no cambiaron escala/DPR. Comprobación manual del zoom nativo200% sigue pendiente.|
|Fechas|Mes anterior, siguiente/seleccionado, Hoy,7días, intervalo y siguiente reunión comprobados con respuestas200. Selector mensual conserva consulta. Alias y selección de territorioFICTICIO-01 funcionan.|
|Impresión|Estilo print oculta filtros/acciones; VM se distribuye en dos páginas. Extracción del PDF verifica los14 títulos/referencias y nombres, apoyo/notas, sin marcadores privados. Páginas renderizadas e inspeccionadas.|
|Consulta pública|Contexto anónimo separado: ninguna acción de edición ni marcador privado en16 combinaciones de página/tamaño. Se mantienen los controles de permisos del servidor.|

No participaron responsables reales ni usuarios de lector de pantalla. No se declara certificación WCAG. Falta evaluar comodidad y tiempos con responsables; las medidas y pruebas automáticas no sustituyen esa sesión.

## Pruebas completas

- Base anterior a cambios:164/164 Django,39,739s. Final: **164/164**,40,681s, base PostgreSQL de pruebas creada/destruida por Django; system checks sin incidencias.
- Incluye SEC-01, DAT-01 y su concurrencia PostgreSQL, C01, A02, publicación/correcciones, teléfonos, permisos del panel, importación y PDF. No se tocaron los módulos backend.
- Frontend: **9/9** (calendario1, formularios8; dos pruebas nuevas), TypeScript y compilación Vite aprobados. Versión definitiva: JS466,74kB /140,68kB gzip; CSS38,34kB /11,74kB gzip.
- `makemigrations --check --dry-run`: sin diferencias; `migrate --check`: sin pendientes, ambos exclusivamente contra la base ficticia. Ninguna migración aplicada a datos operativos.
- Revisión React: componentes de presentación sin estados/efectos duplicados, claves por registro, contenido derivado sin mutar DTO, sin librerías adicionales ni nuevas peticiones. Búsqueda, historial y lógica de edición existentes reutilizados.
- `git diff --check`: sin errores. Pruebas/scripts de navegador y PDF de ensayo permanecen fuera del producto.

No se detectó una regresión funcional confirmada del producto en los escenarios ejecutados. Se corrigió una colisión de especificidad CSS: el estilo antiguo de h3 prevalecía sobre tamaño/márgenes de los títulos de tramo; se ajustó el selector y se repitieron capturas, ampliación, impresión y compilación. También se corrigieron supuestos de las sondas: esperar carga del editor antes de medir; no esperar una petición cuando se selecciona el periodo ya activo; no asumir que navegar al mismo fragmento cierra el editor. Se repitieron y pasaron. Estos errores de automatización no se atribuyen a la aplicación.

## Consolidación Git previa

Se revisaron y separaron los archivos compartidos mediante contenido de índice, sin alterar el árbol de trabajo final. Los seis commits locales previos a la implementación:

| Commit | Unidad |
|---|---|
|`dfff6e8`|Privacidad y concurrencia en editores/panel/Admin|
|`27a6349`|Entradas y N+1 de Predicación|
|`b3017ee`|Alias del mapa|
|`30750fc`|Límite y errores de PDF|
|`9d60df0`|Auditoría y verificaciones|
|`6c4d977`|Propuesta visual independiente|

No se incluyeron `.env` reales, credenciales, respaldos, planes privados, capturas originales, dependencias instaladas o `dist`. No hubo push. Los informes anteriores conservan sus estados históricos; este informe y continuidad describen la consolidación actual.

## Riesgos y pendientes

1. Revisión visual del usuario sobre las capturas y versión implementada; validación operativa con responsables aún sin realizar.
2. Zoom **nativo**200% y lector de pantalla requieren comprobación manual. Lo verificado automáticamente es texto ampliado y zoom del contenido; no ocultar esta diferencia.
3. El apilado temprano ofrece legibilidad pero implica más altura que la maqueta. Revisar con nombres reales solo en una sesión autorizada; no se cargaron datos reales para diseñar.
4. PROD-01 mantiene pendiente la integración Nginx real en Linux. Sin alojamiento, Oracle, recursos externos ni despliegue.
5. La base y cuentas ficticias se retiran al finalizar. Las capturas permanecen para revisión, sin información personal real. El servidor local normal usa el nuevo compilado; eso no publica programas ni cambia su estado.

**Datos operativos intactos.** Sin conciliaciones, cuentas definitivas, publicaciones reales, cambios de permisos, reglas de negocio o esquema. Esperar revisión antes de validación operativa o despliegue.
