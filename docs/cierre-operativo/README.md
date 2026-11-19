# Cierre integral local — 18–19/11/2026

Estado: **regresión técnica local aprobada en los escenarios descritos; aceptación humana y datos operativos pendientes**. No equivale a autorización de uso operativo, a cierre de 4C ni a producción.

Backend y frontend base se comprobaron el 18/11, hora de Montevideo. Navegador: 22 escenarios/599 comprobaciones el 18 y dos adicionales/125 comprobaciones el 19. El 19 también se completaron documentación, disponibilidad, matriz HTTP renovada, regresión versionable de los tres editores y preparación humana nueva. No se presentan todas las pruebas como ejecutadas de nuevo el 19/11.

Se conservó la arquitectura Django/DRF/PostgreSQL + React/TypeScript/Vite/Leaflet, con edición integrada, sesiones y Django Admin avanzado. No se añadieron módulos, dependencias nuevas, modelos ni migraciones. No hubo push, despliegue, configuración Oracle, conciliaciones ni cambios en UAT o bases operativas.

## Resultado verificable

| Área | Resultado actual |
|---|---|
| Protección inicial | Preimágenes de 59 archivos y manifiesto SHA-256 privados, anteriores a la consolidación |
| Git | Nueve commits locales de implementación, seguridad y pruebas; documentación de cierre en commit posterior |
| Backend | 174 pruebas aprobadas en PostgreSQL nuevo; `makemigrations --check --dry-run`: sin cambios |
| Frontend | 27 pruebas de formularios + una de calendario; TypeScript y compilación Vite aprobados |
| Navegador | 24 escenarios, 724 comprobaciones aprobadas: 599 el 18/11 y 125 adicionales el 19/11; no sumar repeticiones como cobertura adicional |
| Catálogos | Las 18 tareas: creación, guardado, recarga, conflicto 409 y escrituras negativas 403 por API; edición/cancelación por interfaz |
| Seguridad | 810 peticiones, 15 perfiles ficticios, sin errores 500 ni marcadores privados en las respuestas públicas revisadas |
| Vida y Ministerio | Guía compatible, 16 actividades, 15 participantes, siete apoyos, borrador, reapertura, vista previa, publicación y corrección ficticias |
| Mapa | 56 polígonos públicos activos, región limitada, selección y recuperación tras error de teselas simuladas |
| Recuperación | `deploy/backup.py`, checksum y restauración en destino nuevo: 33 tablas coincidentes; origen sin modificaciones |
| Entorno anterior `.4` | Recuperado sin resiembra; 32 tablas coinciden con la referencia tomada al inicio, incluida autenticación; sesiones excluidas explícitamente |
| Preparación humana nueva `.6` | Base ficticia independiente, respaldo, manifiesto de 33 tablas UTC y ficha vacía; 14 cuentas ficticias sin acceso previo, cero sesiones; no se ejecutaron tareas humanas |

Estas son comprobaciones acotadas, no una prueba de todos los cuerpos, identificadores y combinaciones posibles. Las sesiones automatizadas no demuestran que el trabajo sea cómodo para los responsables.

## Cambios de producto durante el cierre

1. DRF 3.16.1 → 3.18.2 y Pillow 12.3.0 → 13.0.0 por avisos públicos de seguridad. Probados en instalación aislada; no se actualizó el intérprete compartido con UAT. Se descargaron los requisitos de producción y sus dependencias para Python 3.12/Linux ARM64, sin ejecución en hardware ARM.
2. PDF de Predicación: las salidas breves permanecen juntas al cambiar de página. Se conserva el contenido público, el escape de texto y la posibilidad de dividir notas que superan una página.

Los cambios preexistentes se consolidaron primero, separados de estas correcciones. Ver [registro y severidades](defectos.md).

## Documentos de trabajo

- [Pruebas, comandos y alcance](pruebas.md).
- [Estado de entornos y Git](entornos-y-git.md).
- [Calidad y preparación de datos](datos.md).
- [Manual para responsables](manual-responsables.md).
- [Sesiones y ficha de aceptación humana](aceptacion.md).
- [Recuperación y condiciones de producción](recuperacion.md).
- [Inventario HTTP y matriz ejecutada](seguridad-http.md).

## Qué sigue

1. Revisar este cierre y realizar la sesión de Vida y Ministerio con responsable: programa completo y corrección publicada, solo en un entorno ficticio acordado.
2. Registrar obstáculos reales, especialmente el trabajo por renglón, antes de introducir nuevas modificaciones funcionales.
3. Autorizar separadamente una lectura actualizada de la base de carga operativa, identificando base y alcance. Las cifras históricas no fueron sustituidas por cifras ficticias.
4. Revisar identidades, grupos, vinculación de cuentas, A02 y vigencia. Aprobar una identidad no autoriza crear ni aplicar registros.
5. Después, realizar las demás sesiones de aceptación y decidir el paso a UAT. No se trasladó ningún dato ni configuración a UAT.

Producción continúa bloqueada por aceptación, decisiones de datos, infraestructura, HTTPS y respaldo externo cifrado operativo con restauración comprobada desde ese destino. El objetivo USD 0 no constituye una garantía de costo ni disponibilidad.
