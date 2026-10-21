# Entrega 4B.1: correcciones acotadas y comprobaciones complementarias

**Actualización posterior:** cierre técnico aprobado por el usuario. [Preparación técnica 4C completada](informe-preparacion-4c.md); sesión humana pendiente de autorización. Los estados y conteos siguientes son los conservados antes de preparar la nueva semilla.

**20/10/2026, America/Montevideo.** Base de código: `29eb985024fa99660e4cf1337ac7785e259d5ab9`, con las modificaciones locales descritas aquí. 4B aceptada por el usuario para los escenarios evaluados; 4B.1 ejecutada y pendiente de revisión. **4C no autorizada ni iniciada. No equivale a aceptación operativa ni a preparación de producción.**

## Alcance y preservación

Antes de editar se conservaron las evidencias de 4B, sus capturas y las versiones anteriores de los tres archivos de producto afectados. Se generó una copia PostgreSQL en formato custom de la base ficticia: `datos-locales/validacion-operativa/4b1/uat-antes-4b1.dump`, SHA256 `b2834776a5514fa9a572062895cfa0f6567fe0dc09d421db79f3aaa791b20627`. `pg_restore --list` pudo leer su catálogo; **esto no constituye una restauración verificada**. El manifiesto inicial es `preservacion.json`.

Todas las escrituras se limitaron a `cartelera_validacion_operativa`, con el rol `cartelera_validacion`, y a la base independiente de la suite `test_cartelera_validacion_4b1`. Las comprobaciones SQL de identidad precedieron las operaciones. El rol sigue sin CREATEDB, CREATEROLE ni SUPERUSER. La creación de la base de la suite utilizó mantenimiento `postgres`; no se abrió la base operativa. No hubo restablecimiento de UAT, cambios operativos, conciliaciones, cuentas definitivas, despliegue, nuevas dependencias ni push.

## Correcciones implementadas

| ID | Problema y corrección mínima | Evidencia y límites |
|---|---|---|
| AX03 | `frontend/src/components/Panel.tsx`: IDs estables para mensajes, `aria-describedby` combina ayuda y error, `aria-invalid` identifica el campo inválido. Tras terminar una petición se restaura el foco al control anterior si sigue montado. | Error real 400 de fechas de Limpieza, valores conservados y recuperación 200. El árbol de accesibilidad identifica el control Date, su nombre y el mensaje de error. Foco conservado. No se cambiaron validaciones ni permisos. No equivale a una prueba con lector de pantalla. |
| DAT04 | `backend/reuniones/guia.py`: elimina únicamente líneas independientes de al menos 20 guiones bajos. Reconoce completa la duración del pie de apertura para no dejar `.)` al retirar ese pie. | 11 pruebas de extracción aprobadas, incluidas tres nuevas. Conserva puntuación ambigua y separadores internos/cortos. Comparación del PDF proporcionado de noviembre de 2026: nueve semanas con iguales títulos, referencias, duraciones, tipos y roles; ocho detalles normalizados. No actualiza programas ya guardados. |
| PRINT05 | `frontend/src/styles/main.css`: evita el salto inmediatamente anterior a notas de reuniones; permite dividir notas extensas con control de líneas viudas y huérfanas. | 24 PDF virtuales: seis casos × antes/después × A4/Letter. En los dos casos A4 que reproducían la nota breve aislada, pasa a quedar acompañada por contenido. Sin pérdida de títulos o líneas de notas en los 24 documentos. No cambia el generador PDF del backend. |

DAT04 no intenta corregir cualquier texto extraño del PDF. Se conserva lo ambiguo para revisión humana. PRINT05 no promete paginación idéntica en todas las impresoras y navegadores.

## Pruebas ejecutadas

| Comprobación | Resultado reproducible |
|---|---|
| Django completo sobre PostgreSQL independiente | **167/167**, 34,003 segundos; antes había 164. Incluye los contratos existentes de permisos, privacidad, publicación, conflictos y conservación. `suite-completa.log`. |
| Extracción dirigida | **11/11**, `tests-guia.log`. Las tres pruebas añadidas cubren separadores gráficos, texto ambiguo y pie de apertura completo. |
| Frontend | **9/9**: una prueba de calendario y ocho de formularios. `frontend-calendario-final.log`, `frontend-formularios-final.log`. |
| TypeScript y Vite | Compilación aprobada después del último cambio de foco; `build-final.log`. |
| Esquema | `makemigrations --check --dry-run`: sin cambios detectados. No se añadieron ni aplicaron migraciones en esta entrega. |
| Guía real proporcionada | `guia-comparacion.json`: nueve semanas, invariantes estructurales conservadas, sin asignar personas automáticamente. |
| Impresión | `impresion-resultados.json`: corta, larga, varias reuniones, nota extensa, varias notas extensas y reproducción del caso UAT; 24 documentos completos. Revisadas visualmente páginas representativas renderizadas, además de comprobar el texto de todos los documentos. |

La suite conserva su base específica con `keepdb`; nunca vacía UAT. La configuración de suite importa los ajustes normales del producto para comprobar sus contratos, sin imponer el banner o las cabeceras exclusivas de UAT. Su guardia exige el nombre/rol ficticios antes de seleccionar la base de pruebas. Herramienta: `herramientas/uat_suite_settings.py`; ejecutor privado: `4b1/ejecutar-suite.py`.

## Complementos en la interfaz real

| Recorrido | Resultado |
|---|---|
| Programa vacío / plantilla flexible | Ambos abren sin fecha ni actividades, hora inicial 19:30, ayudas diferentes y sin guardado implícito. No se inventaron cantidades ni roles obligatorios. `inicios.log`. |
| Retirar / cancelar | Acciones GUI y confirmación explícita sobre copias ficticias 10 y 11. La primera termina en borrador; la segunda cancelada. No se eliminaron reuniones ni personas. `retirada-ui.yml`, `cancelacion-ui.yml`. |
| Conflicto semanal Predicación | Dos perfiles abren la misma semana y confirman su corrección. A recibe 200; B recibe 409, conserva su texto y el aviso de cambios sin guardar. SQL final confirma que persiste A. `semana-a.log`, `semana-b.log`, `conflicto-semana.yml`. |
| Recuperación de red | Se abortó un PUT antes de enviarlo. Servidor intacto, formulario conservado; reintento explícito 200 y borrador guardado. `red.log`. No simula el caso distinto de pérdida de respuesta después de confirmar una escritura. |
| Personas, grupos e integrantes | Perfil Catálogos: edición 200; auxiliar igual a supervisor produce 400 con error asociado al campo; corrección 200. Integrante desactivado sin eliminar historia. `catalogos.log`. |
| Territorios | Edición del color de un territorio ficticio, 200; geometría conservada. `catalogos.log`. |
| Responsabilidades y precursores | Perfil Organización: ediciones 200 sobre registros ficticios existentes. Sin conceder staff ni superusuario. `catalogos.log`. |

Los controles privados positivos de la salida 8 permanecen almacenados tras la corrección semanal. Las regresiones automatizadas de separación pública/privada siguen aprobadas; la comprobación final ORM verifica su conservación. No se repitió íntegramente la matriz independiente de seguridad de la auditoría ni se afirma una nueva sesión humana.

## Estado final y evidencias

`estado-final.json` confirma: **11 reuniones, 71 partes, 96 asignaciones, 7 apoyos, 9 salidas, 8 personas y 14 cuentas**. No aumentaron estos conjuntos. Hay cambios intencionales de catálogos, notas y auditoría exclusivamente ficticios: este estado evolucionado no es una línea base limpia para participantes nuevos. Reunión 10 en borrador y 11 cancelada; conflicto semanal resuelto sin sobreescribir al ganador. Los datos de 4B no se confundieron con una preparación nueva.

Evidencia privada, ignorada por Git y con acceso local restringido:

- `datos-locales/validacion-operativa/4b1/`: copia previa, preservación de 4B, preimágenes, guiones, resultados, logs y manifiesto final de hashes.
- `output/playwright/4b1/`: capturas de accesibilidad/error, inicios, conflicto semanal, conservación ante fallo de red, PDF y renderizados de impresión.
- Los estados autenticados contienen sesiones y se mantienen privados. No se incluyen en documentación, commits ni manifiestos distribuibles.

## Git y consolidación propuesta

No se crearon commits ni se prepararon archivos en el índice. Permanecen modificados `README.md`, `docs/continuidad-local.md`, los tres archivos de producto señalados y `backend/reuniones/test_guia.py`; `docs/validacion-operativa/` sigue sin versionar. No hay cambios en modelos, permisos o dependencias. `git diff --check` aprobado.

Propuesta de commits locales, **sin ejecutarla en esta entrega**:

1. Documentación y herramientas públicas de validación 4A/4B, revisadas sin datos privados.
2. AX03: asociación accesible de errores y conservación de foco en Panel.
3. DAT04: extracción conservadora y sus tres regresiones.
4. PRINT05: ajuste acotado de paginación.
5. Informe 4B.1, propuesta 4C e índices de continuidad.

Excluir siempre `datos-locales/`, `output/`, `.playwright-cli/`, entornos, respaldos, sesiones, credenciales y evidencias personales. HEAD por sí solo no identifica esta versión aún sin commit: las preimágenes y hashes locales permiten compararla.

## Riesgos y decisiones pendientes

| Prioridad | Tipo | Pendiente |
|---|---|---|
| Media | Limitación de validación | Lector de pantalla, zoom nativo 200 %, impresión física y sesión humana escritorio/móvil aún pendientes. No atribuir comodidad a responsables que no participaron. |
| Media | Riesgo de procedimiento | UAT conserva cambios entre recorridos. Aprobar el procedimiento de preparación y archivo por sesión antes de 4C; no restablecer automáticamente por discrepancias de conteos. |
| Baja | Riesgo de claridad | Fallo simulado muestra «No se completó la operación: Failed to fetch». La recuperación funciona; proponer después un mensaje localizado, sin afirmar una dificultad humana observada ni modificarlo ahora. |
| Baja | Limitación conocida | Extracción ambigua requiere revisión; documentos antiguos no se limpian retroactivamente. Paginación depende del dispositivo. |
| Pendiente de producción | Limitación previa | PROD-01 Linux/Nginx, HTTPS y copia externa con restauración verificada siguen fuera de esta entrega. No habilitan despliegue. |

Se entrega [la propuesta de preparación de 4C](preparacion-4c.md), **sin ejecutarla**. Se requiere revisión del informe, elección/aprobación de la línea base por sesión y autorización expresa de 4C antes de convocar responsables o restablecer datos. Las fichas humanas continúan sin resultados.
