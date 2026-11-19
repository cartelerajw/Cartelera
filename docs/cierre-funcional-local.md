# Cierre de verificación funcional local — 02/11/2026

Actualización posterior solicitada por el usuario: [dirección de encuentro pública y mapa a pantalla completa](implementacion/mapa-direccion-publica.md), con cambios y verificación propios. Las cifras y el alcance de este cierre describen la revisión anterior a esa modificación.

Estado: **flujos técnicos evaluados aprobados en entorno ficticio**. No equivale a aceptación operativa, cobertura exhaustiva ni preparación de producción. El usuario pidió completar el funcionamiento; se priorizó comprobar y estabilizar lo existente, sin añadir módulos.

## Entornos y límites

- Aplicación técnica: `http://127.0.0.4:18004/`, base `cartelera_admin_figma_20261101`, rol `cartelera_validacion`.
- Suite Django: `test_cartelera_admin_figma_20261101`, con guardas de identidad antes de ejecutarse. PostgreSQL real; no SQLite.
- UAT `.2:18001`, su semilla y los datos operativos no se modificaron. No se ejecutaron tareas humanas 4C ni se atribuyen resultados a participantes.
- Se guardaron registros y se publicaron/corrigieron programas **exclusivamente ficticios** en la base técnica. No se restablecieron ni limpiaron los ensayos anteriores. No se crearon cuentas operativas.
- Compilado solo en `datos-locales/admin-figma-20261101/dist`. No se sustituyó `frontend/dist`.

## Corrección realizada

**LOCAL-CARGA-01 — recuperación incompleta tras un fallo de lectura; prioridad media.** Panel inicial, catálogo de reuniones, apertura contextual de un programa y semana de predicación no ofrecían en todos los casos una acción directa para recuperar la carga.

Ahora ofrecen **Reintentar carga** cuando falta esa información. Solo repiten lecturas GET; no reenvían guardados ni recargan el navegador. La acción no se ofrece como solución a una escritura fallida ni sustituye un documento local ya abierto. En reuniones se vuelve a solicitar únicamente el catálogo o el programa que falta, preservando un documento ya cargado.

`obtener` explica en español fallos de conexión y JSON ilegible. Conserva cancelaciones, denegaciones de permisos y errores HTTP específicos. No muestra cuerpos técnicos. Sin modificaciones de backend, esquema, contratos, permisos, dependencias ni políticas de publicación.

## Pruebas ejecutadas en esta revisión

**167 pruebas Django aprobadas**, comprobaciones de Django sin incidencias y `makemigrations --check --dry-run` sin cambios detectados. La suite incluye privacidad, publicación, A02, auditoría, historial, mapa, CSRF, concurrencia, teléfonos limitados al conductor y día de salida y comprobaciones de configuración de producción. Esto último no constituye una validación de un servidor de producción.

**27 pruebas de formularios + 1 de calendario aprobadas**, TypeScript y Vite aprobados. Se añadieron tres pruebas para conexión, JSON inválido/válido y conservación de cancelación/permisos.

**503 comprobaciones de navegador aprobadas** en quince guiones. Son comprobaciones de recorridos, con solapamiento entre regresiones; no 503 funcionalidades distintas ni un porcentaje de cobertura.

| Área | Comprobaciones | Resultado y alcance |
|---|---:|---|
| Recuperación de carga | 12 | Seis fallos simulados: tareas del panel, catálogos VM/RP, semana y dos programas individuales; sin escrituras |
| Consulta anónima | 85 | Siete API públicas, nueve rutas privadas denegadas, PDF y diez páginas en 1280×900 y 390×844 |
| 18 catálogos del panel | 152 | Campos conservados, edición por renglón, cancelar, errores y persistencia real ficticia |
| Editores integrados | 20 | VM, Pública y Predicación: validación, cancelación y guardado |
| Seguridad en navegador | 11 | Conflicto 409, CSRF, lectura, denegación y valores locales conservados |
| Guía de Actividades | 13 | PDF compatible de nueve semanas, importación, 16 actividades, puestos, borrador, publicación y corrección ficticias |
| Responsive y teclado | 45 | Lectura/edición en cinco anchos de 320 a 1440; navegación y ausencia de desbordamiento |
| Creación y consulta | 13 | Salida nueva, cancelación, persistencia, publicación ficticia y consulta sin herramientas administrativas |
| Vista previa | 43 | Borradores/publicados VM/RP y salidas nuevas/existentes, Cancelar, foco y servidor intacto |
| Cambios pendientes | 27 | Modificar/restaurar, copias, eliminaciones locales y actualización tras guardar |
| Retorno de foco | 27 | Guardar, cancelar, filtros, creación, orden y fallo de conexión |
| Recuperación de escrituras | 24 | Red, HTML, JSON ilegible y acceso, conservando los formularios |
| Resumen de errores | 9 | Foco, salto a campo, conflictos, red y móvil |
| Búsqueda de opciones | 11 | Coincidencias, selección conservada, acentos, espacios y móvil |
| Selección desde historial | 11 | Cierre, selección, teclado y cancelación restaurando la persona |

Los tests de API pública comprueban la ausencia de cuatro campos privados estructurados. No prueban que cualquier texto libre futuro esté correctamente clasificado: las notas públicas requieren revisión de sus responsables. El PDF se comprobó por respuesta y firma PDF; no se hizo una nueva extracción exhaustiva de su texto en este recorrido. Teléfonos, autorizaciones por tarea y campos privados tienen además pruebas Django, no una simulación de datos personales reales.

## Repetibilidad y evidencias

Guiones nuevos versionados: `frontend/tests/recuperar-carga.js` y `frontend/tests/consulta-publica-cierre.js`; requieren el origen técnico y, para consulta pública, contexto anónimo. Los wrappers de sesión permanecen privados.

El guion de vista previa presuponía que una semana estaba vacía. Se ajustó para identificar el índice de la salida nueva según las filas existentes y comprobar que Cancelar conserva esa cantidad. El ensayo de creación elige una semana vacía mediante GET antes de crear. No se borraron registros para hacer pasar pruebas.

En una ejecución también se observó una comprobación del texto de vista previa demasiado anticipada. El guion espera ahora que el marcador aparezca en el programa renderizado antes de evaluarlo. La ejecución diagnóstica y la repetición final aprobaron los 43 casos; no se cambió la lógica del producto a partir de ese resultado intermitente. Los logs iniciales fallidos se conservan como antecedentes, no se cuentan como aprobados.

Evidencias, sesiones, capturas y manifiesto con recuentos y SHA-256 están **fuera de Git**, en `datos-locales/admin-figma-20261101/` y `output/playwright/admin-figma-20261101/`. `cierre-manifiesto.json` identifica los quince resultados finales. `cierre-django.log`, `cierre-unit.log`, `cierre-calendario.log` y `cierre-build.log` completan la evidencia. No distribuir esas carpetas.

## Qué falta para autorizar el uso cotidiano

1. **Aceptación de los responsables:** preparar una semana completa personalmente y valorar facilidad, tiempos y dudas. La valoración previa de comodidad del renglón no sustituye esta sesión. No se rellenaron fichas humanas.
2. **Datos operativos:** revisar identidades ambiguas, nombres sin vincular, puestos Por definir y programas incompletos. Las 130 asignaciones anteriores y sus clasificaciones no se modificaron. No hay autorización para aplicar conciliaciones ni migraciones reales.
3. **Accesibilidad y dispositivos:** probar en teléfono físico y con lector de pantalla; los anchos simulados y el teclado automatizado no los sustituyen. No se promete compatibilidad exhaustiva entre navegadores.
4. **Producción, fuera del alcance actual:** región/dominio, infraestructura, HTTPS, secretos, servicio y actualizaciones, copia externa cifrada operativa y restauración verificada. No se configuraron cuentas ni conexiones externas. No declarar preparación de producción antes de cumplirlos.

No se identificaron bloqueos técnicos pendientes en los escenarios finalmente evaluados. No se afirma que no existan defectos fuera de esa cobertura.

## Git y continuación

Se mantiene la base Git `68ff42f` y la implementación frontend previa sin confirmar, junto a documentación anterior de 4C. No se hicieron commits, push ni despliegue. `git diff --check` aprobado; no hay cambios de backend o manifiestos de dependencias. Las carpetas privadas comprobadas no están versionadas; esta comprobación no se presenta como una auditoría exhaustiva de secretos.

Consolidación propuesta: componentes/editores/helpers/assets en un commit; pruebas e informes en otro. Selección explícita de archivos y revisión del diff; los documentos/herramientas de 4C deben permanecer separados. No incluir datos, respaldos, credenciales, sesiones ni capturas privadas.

La siguiente fase autorizable es la aceptación operativa con responsables y datos ficticios. La migración real y el despliegue requieren decisiones posteriores independientes.
