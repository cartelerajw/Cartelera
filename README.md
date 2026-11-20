# Cartelera Digital — Congregación Punta Gorda

Monolito modular: Django + Django REST Framework, React + TypeScript + Vite y PostgreSQL.

**Etapa actual: preparación operativa (Etapa 4).** La base funcional de Etapa 3 y el cierre técnico `136ed8b` se conservan. Edición dentro de la cartelera y Administración para encargados; Django Admin para configuración avanzada. Se realizó una [primera carga pública local](docs/carga-publica-inicial.md); el [diagnóstico operativo autorizado](docs/preparacion-operativa/README.md) prepara su revisión sin aplicar cambios. Aceptación, correcciones de datos autorizadas y despliegue siguen pendientes.

## Empezar

1. Sigue [Instalación y ejecución](docs/instalacion.md).
2. Abre React en http://127.0.0.1:5173/ y sigue la [guía de uso](docs/uso-aplicacion.md).
3. Inicia sesión y edita desde la misma sección de la cartelera. Los encargados disponen además de [Administración](docs/panel-de-trabajo.md) en la cabecera.
4. Consulta [implementación y verificación de Etapa 3](docs/etapa-3-implementacion.md). Para las comprobaciones técnicas, usa «Estado del sistema» en el pie de página.

No basta con que la página abra: PostgreSQL, sesiones y CSRF deben comprobarse también.

## Documentación

- [Preparación operativa: diagnóstico real, matrices privadas y decisiones pendientes](docs/preparacion-operativa/README.md).
- [Cierre integral local — pruebas del 18–19/11/2026, manual y aceptación pendiente](docs/cierre-operativo/README.md).
- [Estado y próximos pasos — revisión del 18/11/2026](docs/estado-actual-2026-11-18.md).
- [Dirección de encuentro pública y mapa a pantalla completa](docs/implementacion/mapa-direccion-publica.md).
- [Cierre de verificación funcional local: resultados actuales y pendientes operativos](docs/cierre-funcional-local.md).
- [Entrega 4: protocolo, entorno ficticio y aceptación humana pendiente](docs/validacion-operativa/README.md).
- [Preparación técnica 4C: respaldo restaurado, semilla y guion piloto](docs/validacion-operativa/informe-preparacion-4c.md).
- [Entrega 4B: resultados técnicos, corrección CSRF UAT y pendientes antes de 4C](docs/validacion-operativa/informe-4b.md).
- [Entrega 4B.1: correcciones y comprobaciones complementarias](docs/validacion-operativa/informe-4b1.md).
- [Preparación de 4C: propuesta pendiente de aprobación](docs/validacion-operativa/preparacion-4c.md).

- [Validación con responsables: guion, ficha, revisión de datos y consolidación Git](docs/preparacion-validacion-responsables.md).

- [Correcciones de seguridad y revalidación de Vida y Ministerio](docs/estabilizacion-vida-y-ministerio.md).
- [A02 implementado: puestos requeridos, migración y validación completa](docs/implementacion-a02-validacion.md).
- [Diseño aprobado de puestos requeridos](docs/propuesta-puestos-requeridos.md).
- [Procedimiento de conciliación de nombres, sin aplicación](docs/procedimiento-conciliacion-nombres.md).

- [Validación funcional de Vida y Ministerio: resultados, riesgos y decisiones](docs/validacion-vida-y-ministerio.md).

- [Precargar Vida y Ministerio desde la Guía PDF](docs/importar-guia.md).

- [Editores integrados, predicación telefónica y campañas](docs/editores-integrados.md).

- [Mapa sin Google, vistas y ampliación de territorios](docs/mapa-territorios.md).

- [Guía de uso de la aplicación](docs/uso-aplicacion.md).
- [Panel de trabajo: crear y editar desde la app](docs/panel-de-trabajo.md).
- [Implementación y verificación de Etapa 3](docs/etapa-3-implementacion.md).
- [Propuesta y decisiones de Etapa 3](docs/propuesta-etapa-3.md).
- [Base del proyecto y decisiones técnicas](docs/base-proyecto.md).
- [Instalación y ejecución](docs/instalacion.md).
- [API mínima](docs/api.md).
- [Administración y mantenimiento](docs/mantenimiento.md).
- [Decisiones pendientes de alojamiento](docs/decisiones-alojamiento.md).
- [Oracle Cloud: preparación de despliegue](docs/despliegue.md).
- [Verificación local de producción](docs/verificacion-produccion-local.md).
- [Copias y recuperación](docs/copias-seguridad.md).
- [Pruebas, resultados y limitaciones](docs/verificacion-etapa-2.md).
- [Inventario aprobado de Etapa 1](docs/inventario.md).
- [Fuentes de datos](docs/fuentes-de-datos.md).
- [Alcance de migración histórica](docs/migracion.md).

## Organización

- `backend/`: configuración Django, autenticación estándar, API y módulos de dominio.
- `frontend/`: React, configuración Vite, componente de estado y cliente HTTP.
- `docs/`: procedimientos y decisiones.

No se usan SQLite, JWT, Redis, Celery, microservicios ni Docker. Esta entrega no modifica el sitio actual ni publica otro sitio.
