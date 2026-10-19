# Estado de Git y propuesta de consolidación

Corte inicial de esta tarea: 18/10/2026, Montevideo. Comprobación de solo lectura, antes de editar materiales. Último commit: `b8611f1` («Documentar contexto y pasos para continuar con Codex local»), sobre `ab60f98` (base Etapa 2). Hay una acumulación de implementación posterior todavía sin confirmar. Índice vacío: no había archivos preparados para commit. No se crearon commits, no se hizo push ni se publicó el repositorio.

`git diff --stat` mostraba 34 archivos ya seguidos modificados, 2.812 inserciones y 298 eliminaciones; **no incluye los archivos nuevos sin seguimiento**. Esas cifras corresponden al corte inicial, no al estado posterior a estos documentos. No confundir que un archivo esté sin seguimiento con que sea nuevo de esta tarea: gran parte pertenece a etapas anteriores.

## Resumen por grupos de archivos

| Grupo | Cambios pendientes de consolidación |
|---|---|
| Entorno y configuración | `.gitignore`, `.node-version`, `.python-version`, ejemplos de entorno; `backend/manage.py`, `config/settings.py`, `wsgi.py`, requisitos; configuración npm/Vite e índice HTML. |
| Dominio | Modelos de congregación, organización, predicación y reuniones; apps y migraciones de los cuatro módulos. Incluye `reuniones/0003_asignacion_requerido.py`, sin reescribir migraciones aplicadas. |
| Backend funcional | `config/cartelera.py`, `dominio.py`, `serializers.py`, `panel.py`, editores de reuniones/predicación, mapa, teléfonos, PDF, importación de Guía e historial; `urls.py`, `views.py`, `permisos.py`; Admin/forms/horarios/privacidad/publicación de reuniones; comandos de permisos/importaciones y generador de plan de lectura. |
| Pruebas | `backend/config/test_*.py`, `config/tests.py`, pruebas de Guía/importación/plan, pruebas frontend de calendario y formularios. Mantener cada regresión junto a la función que verifica. |
| React y diseño | `frontend/src/app/App.tsx`, `lib/api.ts`, librerías de cartelera/mapa/cambios pendientes, componentes de consulta, editores, panel, personas/historial, ficha, privados, teléfonos, importador y mapa; estilos, favicon e imágenes de portada. |
| Preparación Linux | `deploy/*`, requisitos de producción y ejemplos de Nginx/systemd/entorno. Son archivos ya preparados, **no infraestructura creada ni despliegue autorizado**. |
| Documentación | README, API, continuidad, estado, propuestas/especificaciones, informes de validación, guías de uso, fuentes/importaciones, seguridad/copias y preparación del alojamiento. |

Se revisó el inventario completo con `status --short --untracked-files=all`. Los modelos, endpoints y componentes comparten archivos con cambios de varias etapas: no se puede crear un commit A02 autónomo seleccionando solo su migración si el dominio previo aún no está confirmado.

## Propuesta de commits, en este orden

1. **`chore: fijar entorno local y exclusiones`**: versiones, ejemplos sin secretos, requisitos/lockfiles y exclusiones. Revisar fragmentos compartidos de configuración para que el commit no importe módulos que todavía no existen.
2. **`feat: consolidar dominio y API de etapa 3 con sus pruebas`**: modelos y migraciones en orden, permisos/Admin/forms, API y comandos; incluir C01/A02, Guía, historial, teléfonos y sus regresiones. Es un bloque amplio por dependencias reales; no fingir un historial incremental de cambios ya mezclados. Ejecutar comprobaciones Django y tests en base aislada sobre ese estado.
3. **`feat: consolidar consulta y editores React`**: componentes, navegación, estilos, assets revisados y tests frontend; mantener package/lock coherentes con el primer bloque. Compilar y probar el flujo contra el backend del bloque anterior.
4. **`chore: documentar y preparar ejecución Linux sin desplegar`**: plantillas/scripts existentes de `deploy`, ejemplos seguros, tests de producción local y documentación asociada. Verificar sus referencias al backend del bloque 2; sin ejecutar despliegues ni conexiones externas.
5. **`docs: cerrar A02 y preparar validación operativa`**: informes restantes, continuidad y materiales de esta tarea; incluir únicamente agregados/cuadernos sin datos personales ni salidas sensibles.

Usar selección explícita de archivos y, donde se comparten cambios, revisión por fragmentos. No usar `git add .` ni `git add -A`. Si no es posible dejar un bloque funcional coherente, unir bloques relacionados y explicar la dependencia, en lugar de introducir commits rotos. Después de consolidar: revisar lo preparado con `diff --cached`, probar cada estado que se quiera conservar y verificar que el índice no contiene datos privados. No ejecutar esta propuesta sin la revisión solicitada por el usuario.

## Exclusiones y revisión previa

Ya se ignoran `datos-locales/`, archivos `.env` salvo `.env.example`, bases/entornos locales, logs y evidencias principales. En el inventario apareció **`frontend/output/playwright/selector-personas-movil.png`**, que no estaba cubierto por la regla raíz `output/playwright/`. Se añadió la exclusión específica **`frontend/output/playwright/`**, sin borrar la captura. No se abrió ni se asumió que su contenido sea público.

`git ls-files` no mostró respaldos, planes privados, datos-locales, PDFs ni credenciales; los archivos de entorno seguidos eran los ejemplos y la declaración TypeScript `vite-env.d.ts`. Esto comprueba rutas, **no sustituye revisar el contenido antes de un commit**. Auditar ejemplos, fixtures, notebooks (incluidas salidas/metadata), documentos y assets: una imagen de portada también merece revisar procedencia y ausencia de información sensible. No se ha certificado una auditoría exhaustiva de secretos de todo el repositorio.

No incluir respaldos, credenciales, planes/revisiones privados, detalle por persona ni fichas de sesión completadas. El diagnóstico público utiliza solo agregados, tipos y localizadores de programa/actividad, sin nombres/títulos. La consulta reproducible no contiene credenciales ni resultados individuales. No cambiar permisos de `.git`, borrar historia o hacer reset para consolidar.
