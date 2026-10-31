# Implementación del editor visual de Vida y Ministerio

**30/10/2026, America/Montevideo. Fases A y B.** Implementación funcional, integrada con Django/DRF existentes, y ajustes visuales de portada y consulta. **Reunión Pública y Predicación conservan sus editores anteriores; fases C/D pendientes de revisión y aprobación.** No se declara aceptación humana ni producción preparada.

## 1. Resultado

Vida y Ministerio se prepara sobre una hoja del programa: actividades agrupadas por sus secciones, temas y minutos contextuales, participantes editables directamente y apoyo al final. La clasificación A02 y las opciones estructurales siguen disponibles en paneles secundarios. Guardar, vista previa, publicar, corregir, retirar y cancelar conservan sus contratos y confirmaciones.

No es la maqueta: las acciones trabajan contra los endpoints reales. No hay autoguardado. Se utilizó una base ficticia nueva para todas las escrituras de verificación. **Las33 tablas de UAT coinciden con la huella tomada antes de implementar**, incluyendo datos y autenticación; no se vació ni resembró esa base. No se abrió una base operativa.

## 2. Diagnóstico y referencia

El editor anterior repetía grandes bloques de tema, detalle, formato, duración, rol, selección y clasificación. La búsqueda y el historial añadían controles por cada puesto. El rechazo del usuario fue global; no se inventan tiempos de uso, ayudas o resultados de tareas humanas a partir de ese comentario.

Se siguió la referencia de [puntagorda/cartelera, revisión b75a1b8](https://github.com/puntagorda/cartelera/tree/b75a1b859b2db00eadb4bd0d2802fcbd205db76e) y las capturas identificadas en [la propuesta](README.md). El original proporciona principalmente consulta, no un editor integrado que pueda copiarse directamente.

La síntesis técnica comunicada antes de implementar fue: conservar un único documento/contrato de edición y las acciones existentes; separar solo presentación, campos contextuales, selector y ajustes; no modificar Django, esquema ni permisos. No surgió una necesidad de cambiar esos contratos.

## 3. Arquitectura

| Pieza | Responsabilidad |
|---|---|
| `EditorReunion.tsx` | Mantiene el único Documento editable, carga, copia, importación, CSRF, If-Match, guardado, vista previa y acciones de estado. Selecciona la nueva hoja solo para `entre_semana`. |
| `HojaVidaMinisterio.tsx` | Presenta encabezado, secciones consecutivas sin reordenarlas, actividades, participantes, clasificación agrupada, estructura, apoyo y notas. Todos los cambios vuelven al Documento. |
| `CampoContextual.tsx` | Texto habitual; al activarlo muestra input/textarea. Enter/Listo aplica al estado local; Escape/Cancelar restaura. Tab permite continuar. No realiza peticiones. |
| `SelectorPersonaIntegrado.tsx` | Combobox con búsqueda, selección, limpieza y acceso secundario al historial existente. Solo lo usa la hoja VM; el selector anterior permanece para los editores no autorizados a rediseñar. |
| `Programa` / `PartesReunion` | Se reutilizan para consulta y vista previa. No se genera un segundo contrato público. |
| `hoja-vida.css` / `main.tsx` | Estilos encapsulados de la hoja y fidelidad visual autorizada; importación de la nueva hoja CSS. |
| `Portada.tsx` / `Consulta.tsx` | Textos de tarjetas y ajustes de consulta; impresión VM desde vista previa cuando se está editando. |

La huella de la última lectura/guardado permite recuperar el estado «Guardado» al cancelar una edición contextual que no deja otros cambios. Es un dato de seguimiento, no una segunda copia editable. La vista previa es el DTO derivado devuelto por el servicio existente. Estado de búsqueda, expansión de detalles e historial son transitorios de interfaz.

No se añadieron bibliotecas ni cambios a package.json/lock. Noto Sans se sirve localmente en WOFF2, con licencia SIL OFL incluida en `frontend/src/assets/fonts/OFL-NotoSans.txt`:35.820 bytes latino y167.960 latino extendido. No requiere llamadas a Google desde la aplicación. Fotografías originales intactas.

## 4. Decisiones de experiencia

- **Temas y minutos:** se ven como texto con señal de edición; activarlos abre el campo. Guardar en servidor sigue siendo una acción explícita. Cancelar una referencia nueva tampoco deja una actividad informativa vacía.
- **Detalles:** contenido conservado; los textos extensos pueden resumirse a tres líneas y expandirse. La edición contextual permite revisar su totalidad y mantener saltos de línea. Su valor está asociado accesiblemente al control de edición.
- **Personas:** escribir filtra en el mismo selector; flechas/Enter eligen, Escape cierra sin alterar la selección, Tab avanza. Limpiar e historial están en el desplegable. El historial mantiene su diálogo y devuelve el foco al cerrar.
- **Listas grandes:** índice normalizado por catálogo compartido dentro de la hoja, filtrado local sin búsquedas HTTP por cada letra y resultados por bloques de50 con Mostrar más. No se incorporó virtualización ni otra librería.
- **Inactivos:** no se ofrecen para una nueva selección; la persona inactiva ya asignada se conserva e identifica. Los nombres largos pueden leerse completos bajo el campo.
- **Estructura:** Ajustar actividad conserva sección, tipo, roles, puestos, orden y bajas autorizadas de borradores. Agregar una actividad o excepción no impone cantidades, personas o duraciones. El cambio de tipo no deduce roles del título.
- **A02:** resumen y panel de todos los puestos; clasificación editable y enlace Ir al puesto. Los estados se muestran junto al participante. El servidor sigue decidiendo si se puede publicar. No se convierten todos los puestos en necesarios automáticamente.
- **Apoyo:** siete funciones del catálogo disponibles, más Usa imágenes. No se declara obligatorio todo el apoyo. La protección anterior frente a quitar apoyo de un publicado sigue activa con el aviso del editor.
- **Entrada y navegación:** al abrir/preparar una hoja se lleva el foco al área de trabajo. No se repite ese desplazamiento por cada cambio o guardado. Se mantienen Ir a sección y recorrido de puestos sin persona, aclarando que este último incluye opcionales.

## 5. Fidelidad visual y diferencias frente a la maqueta

Portada: mismo fondo gris, encabezado azul, fotografías y distribución en columna. Las tarjetas miden500px a1280 y370px a390, como la referencia; altura145px y radios12px. Se conservan nueve tarjetas funcionales: no se inventó Agasajo para alcanzar las diez del original ni se reactivó Exhibidores.

Programas: superficie blanca, fondo cálido, encabezado beige, gris/dorado/rojo y Noto Sans. La banda dorada mantiene texto oscuro para contraste. Los roles conservan tamaños legibles y foco visible; no se copian bloqueo de zoom, exposición de accesos privados ni supresión de indicadores de foco.

Frente a la maqueta, el producto incluye todas las actividades importadas, fechas, referencia, horas calculadas, roles variables, clasificación, apoyo completo, notas, excepciones y estados reales. El texto de la Guía puede ser más extenso que un ejemplo estático. No se recorta el programa para simular una hoja más corta. La referencia informativa se conserva como actividad explícita además del encabezado editable; no se altera su almacenamiento por presentación.

La consulta usa los mismos componentes que la vista previa, sin selectores o acciones de edición para visitantes. El editor conserva señalización de estado y controles necesarios que no existen en la cartelera estática. No se ofrece pegado de rangos, fórmulas o autoguardado.

## 6. Contratos preservados

- Modelos, migraciones, duración nullable y representación de roles/puestos: sin cambios.
- Endpoints de editor, importación, vista previa, historial y consulta: sin cambios.
- Borradores incompletos; publicación A02; transacciones y auditoría: sin cambios.
- Sesiones, permisos por tarea, privados y CSRF: sin cambios.
- If-Match y conflicto409: preservados, sin reintento silencioso ni sobreescritura del otro editor.
- Un publicado permanece visible mientras se prepara/cancela una corrección. Confirmarla sustituye atómicamente el contenido. Retirada y cancelación son acciones explícitas separadas.
- Copia de programas: estructura/horarios y limpieza de variables conforme a las opciones existentes; original intacto. Importación sin asignación automática ni inferencias nuevas.

## 7. Aislamiento de las pruebas

| Entorno | Destino / alcance |
|---|---|
| UAT de aceptación conservada | `cartelera_validacion_operativa`, hostHTTP127.0.0.2:18001. Solo lecturas y arranque del servidor existente; sin login por el agente. Huellas antes/después de33 tablas idénticas. |
| Recorridos de navegador | **`cartelera_editor_visual_20261030`**, hostHTTP127.0.0.3:18003. Semilla ficticia nueva y escrituras técnicas solamente aquí. |
| Suite Django | **`test_cartelera_editor_visual_20261030`**, independiente tanto de UAT como del navegador. `keepdb`, sin reutilizar la suite anterior ni borrar evidencia. |

Ambas bases nuevas pertenecen al rol mínimo `cartelera_validacion`, sin ampliar privilegios ni membresías. Creación desde mantenimiento `postgres`, nunca desde una conexión operativa. Se aplicaron migraciones existentes en las bases nuevas; no se crearon ni alteraron archivos de esquema.

Configuraciones, claves ficticias, estados de navegador, guiones y resultados en `datos-locales/editor-visual-20261030/`, ignorado por Git con ACL David/SYSTEM. Cookies de sesión de pruebas propias y CSRF estándar sobre otro host loopback. Correo dummy. No se limpiaron UAT ni las evidencias4B/4B.1/4C.

El PDF original del Escritorio ya no estaba disponible. Se descargó de la [fuente oficial](https://www.jw.org/es/biblioteca/guia-actividades-reunion-testigos-jehova/) una copia en `datos-locales/editor-visual-20261030/mwb_S_202611.pdf`: SHA256 `900859a7801085f21ce4aab6941ee9291e8aff86462a6a2dcc83ad7b9ebfed89`, idéntico al documento utilizado previamente. No se modificó la extracción ni se inventó contenido oficial. Las modificaciones de temas/minutos de los escenarios se identificaron como pruebas ficticias.

## 8. Resultados automatizados

| Comprobación | Resultado |
|---|---|
| Django completo sobre PostgreSQL separado | **167/167**,92,554s. `suite.log`. |
| Migraciones | `makemigrations --check --dry-run`: **No changes detected**. |
| Frontend existente | **9/9**: calendario1 y formularios8. Logs finales guardados. |
| TypeScript / Vite | Compilación final aprobada; `build-final.log`. |
| Dependencias y backend | Sin cambios de package.json/lock, requisitos, modelos, permisos o código backend. |
| UAT |33 tablas con iguales conteos y hashes de todas sus filas antes/después de implementar. No es una comparación contra una semilla histórica anterior a los accesos humanos. |

Se revisaron los componentes con la checklist de React Best Practices: hooks estables, estado único, datos derivados/memoizados donde se repiten búsquedas, JSX escapado, callbacks sin peticiones implícitas, foco, etiquetas y render de listas acotado. Se usó Prettier ya disponible en caché, sin instalar dependencias.

## 9. Matriz de navegador real

Edge controlado mediante Playwright, perfiles ficticios separados, contra Django/PostgreSQL reales del entorno independiente. No sustituye una evaluación humana. Los archivos citados están en el directorio privado anterior.

| Grupo | Casos comprobados / evidencia |
|---|---|
| Importación y edición | PDF9 semanas, semana9–15/11,16 actividades/15 puestos; análisis sin escrituras; tema/minutos contextuales; Escape; selección/búsqueda/limpieza; exclusión de inactivos; historial y Escape. `regresion-guia.log`. |
| Persistencia | Borrador, cierre/reapertura y comparación completa del DTO; tipos, secciones, orden, referencias, minutos, clasificaciones, vacantes, participantes y apoyo. Vista previa sin guardado ni privados. `regresion-guia.log`. |
| Estructura | Vacío, plantilla flexible sin partes inventadas, roles/sección/tipo, detalle multilineal, abrir/cerrar ajustes, altas/bajas y reordenación. `estructura-ui.log`. |
| Errores y red |400 real por duración; valor conservado, mensaje asociado y foco en aviso. Abort de PUT antes de enviarlo, servidor intacto, nota local retenida y reintento explícito200. `estructura-ui.log`. No simula pérdida de respuesta después de confirmar una escritura. |
| Cancelación puntual | Escape/Cancelar restauran tema, minutos NULL y referencia nueva sin dejar actividad extra; seguimiento vuelve a Guardado si no hay más cambios. Tab aplica solo localmente. `cancelacion-final.log`. |
| Publicación A02 | Por definir incluso asignado400; necesario vacío400; opcional vacío permitido200; mensaje y valores conservados. `regresion-publicacion.log`. |
| Corrección y conflicto | Público anterior idéntico mientras cambia el editor; vista previa actualizada; cancelar confirmación no sustituye; confirmar200; dos perfiles200/409 con valores de B conservados y A sin sobreescritura. `regresion-publicacion.log`. |
| Privacidad | Control privado positivo preparado por coordinador ficticio, editor A sin ese permiso lo conserva; omitido de API pública, cartelera y PDF. El coordinador no sustituyó al perfil ordinario en la prueba de edición. |
| Seguridad | Autorizado/CSRF válido200, token inválido403, origen ajeno403; anónimo y autenticado sin permisos no leen ni escriben editor. `seguridad-integracion-ui.log`. |
| Operaciones separadas | Retirar y cancelar mediante GUI/confirmación sobre copias ficticias; usar como base limpia personas/fecha y conserva original. `seguridad-integracion-ui.log`. |
| Bajas guardadas | Quitar parte y puesto ya persistidos, guardar200, LogEntry DELETION para ambos y8 personas conservadas. `impresion-y-bajas.log` y comprobación ORM de solo lectura. |
| Extensión | Programa60 actividades editado y guardado íntegro. Catálogo10.000 personas adicionales simulado solo en respuesta del navegador:50 resultados iniciales, Mostrar más y búsqueda/selección correctas. `visual-teclado-extenso.log`, `visual-final.log`. No se insertaron10.000 personas ni se midió velocidad humana. |
| Teclado | Flechas/Enter, opción activa ARIA, Escape sin cambiar persona, foco conservado, Tab y devolución de foco desde historial. `visual-final.log`. |
| Responsive |1280×900,768×1024,390×844 y320×740:16 actividades conservadas y sin desborde horizontal; barra estática en pantallas reducidas. `visual-final.log`. Simulaciones de escritorio, no teléfonos físicos. |
| Consulta y portada |9 tarjetas, anchos500/370/300 en1280/390/320; consultas Pública, Predicación, Limpieza, Grupos, Precursores y Responsabilidades disponibles anónimamente, sin editores. Cero excepciones JS en ese recorrido. `consulta-visual-final.log`. |
| Impresión |Vista previa VM imprimible sin guardar, todos los16 títulos en A4 y Letter,3 páginas cada uno, controles y marcadores privados ausentes. Extracción y render de páginas; revisión visual de páginas representativas. `impresion-final.log`, `impresion-contenido.json`. Impresión física pendiente. |

## 10. Problemas encontrados y corregidos

1. **Estilos antiguos dominaban los nuevos controles:** se corrigió especificidad; los campos cerrados vuelven a parecer texto editable, no inputs administrativos permanentes.
2. **Salto de sección excedía el ancho móvil:** etiqueta/select ahora se reorganizan y limitan al ancho disponible; no se ocultó el problema con overflow global.
3. **Cancelación podía dejar el indicador sucio o una referencia vacía:** restauración del contexto inicial y comparación contra la última lectura/guardado, comprobadas en GUI.
4. **Impresión inicial de preview incompleta:** el primer PDF conservaba encabezado/apoyo pero omitía actividades. Se separó la representación de preview del fieldset de controles y su ocultamiento de impresión. A4/Letter finales contienen16 títulos; el PDF defectuoso previo se conserva como evidencia privada. No se aceptó solo la visibilidad del artículo exterior como prueba.

También se corrigieron localizadores de los guiones (opciones nativas ajenas al selector, etiqueta de select con opciones y botón cuyo nombre cambiaba Mostrar/Resumir). Se distinguieron de defectos del producto. No se afirman pruebas aprobadas a partir de esos intentos fallidos.

## 11. Evidencia visual

Capturas y PDF en `output/playwright/editor-visual/`, ignorados por Git:

- `editor-1280.png`, `editor-768.png`, `editor-390.png`, `editor-320.png`.
- `consulta-final-1280.png`, `consulta-final-390.png` y `portada-1280/390/320.png`.
- `conflicto-409.png`, `estructura-y-recuperacion.png`, `guia-borrador.png`.
- `vista-previa-final-A4.pdf`, `vista-previa-final-Letter.pdf` y páginas PNG renderizadas.

Las capturas de la referencia original permanecen separadas e ignoradas: no se incorporan nombres, accesos o evidencias personales a Git. Los contenidos de original, maqueta y casos técnicos no son idénticos; no se calcula una supuesta mejora de velocidad o fidelidad porcentual comparando sus alturas. La consulta y preview actuales sí utilizan los mismos componentes y datos públicos derivados.

## 12. Límites y riesgos pendientes

- Aceptación humana del nuevo editor **pendiente**. La apariencia y facilidad de uso deben revisarse con el usuario antes de extender el enfoque.
- Zoom **nativo**200%, lector de pantalla con operador e impresión física no se declaran ejecutados. Se verificaron teclado y estados accesibles; no equivalen a esos controles manuales. Teléfono físico pendiente, sin habilitar LAN/túneles/Internet.
- Los recorridos de navegador son guiones locales privados contra fixture; no se añadió una biblioteca de pruebas de componentes ni un pipeline CI nuevo.
- La prueba de10.000 personas mide interacción técnica de un catálogo simulado, no consultas PostgreSQL de ese tamaño ni preparación humana comparable con Excel.
- La Guía PDF sigue necesitando revisión contra el original; extracción ambigua no se corrige mediante inferencias. El horario final puede seguir pendiente por duraciones desconocidas legítimas.
- El aviso de red puede conservar la descripción técnica del navegador. La recuperación funciona, pero no se rediseñó la política general de errores ajena al editor.
- Las bases de pruebas se conservan para inspección. El entorno técnico contiene registros de casos anteriores y no debe presentarse como una semilla humana limpia. UAT original permanece aparte.
- Sin evaluación/declaración de producción, despliegue, Oracle, restauración nueva, conciliaciones ni publicación real.

## 13. Git

Base inicial `87c27f7a0ef378dba9dc3453f642a09130479409`. Ya existían cambios documentales y herramientas de4C pendientes; se conservaron y no se mezclan con la implementación. Los cambios funcionales son exclusivamente frontend y assets tipográficos licenciados. La reindentación del bloque legado de Pública/Especial al introducir la rama VM explica parte del diff de EditorReunion; sus acciones/contratos se conservan. Revisar también ignorando espacios para separar presentación de cambios lógicos.

Implementación frontend consolidada en el commit local `d718339`; informe, referencia y maqueta en un segundo commit documental. Selección explícita de archivos, sin `git add .`, secretos, env, estados autenticados, respaldos o evidencias. No push. Los documentos previos de 4C siguen pendientes y separados de estos commits, sin cambios funcionales sueltos.

## 14. Recomendación para el siguiente ensayo

Revisar el nuevo editor y repetir un programa completo con el usuario o responsable, midiendo hechos reales y ayudas. UAT en **http://127.0.0.2:18001/** utiliza el nuevo compilado manteniendo sus datos/credenciales; recargar la página. El entorno técnico separado es **http://127.0.0.3:18003/** y usa credenciales distintas, privadas en su carpeta; no confundirlos.

Antes de la sesión aplicar su puerta de preparación sobre el estado actual, sin reset automático, registrando que la semilla y accesos humanos previos tienen sus fechas originales. Seleccionar la copia íntegra de Guía indicada arriba si el archivo del Escritorio ya no existe. No iniciar P01–P12 por el participante, no completar fichas anticipadamente y no tomar estas pruebas técnicas como aceptación humana.

## 15. Próximos pasos

Esperar revisión del usuario de **Vida y Ministerio y los ajustes públicos**. Solo tras aprobación decidir la adaptación propia de Reunión Pública y después Predicación, manteniendo sus reglas y privacidad. No se implementaron automáticamente esas fases ni nuevas funcionalidades administrativas duplicadas.
