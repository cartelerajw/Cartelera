# Cartelera Digital — Congregación Punta Gorda

Monolito modular: Django + Django REST Framework, React + TypeScript + Vite y PostgreSQL.

**Etapa actual: base del proyecto implementada y verificada localmente.** Pasaron las migraciones, las pruebas Django, TypeScript, la compilación y el recorrido en navegador con PostgreSQL. No hay datos reales ni modelos operativos. La Etapa 3 requiere autorización.

## Empezar

1. Sigue [Instalación y ejecución](docs/instalacion.md).
2. Abre React en http://127.0.0.1:5173/ y comprueba los tres servicios.
3. Inicia sesión y entra a Django Admin desde esa misma página.
4. Ejecuta los comandos de [Verificación](docs/verificacion-etapa-2.md).

No basta con que la página abra: PostgreSQL, sesiones y CSRF deben comprobarse también.

## Documentación

- [Base del proyecto y decisiones técnicas](docs/base-proyecto.md).
- [Instalación y ejecución](docs/instalacion.md).
- [API mínima](docs/api.md).
- [Administración y mantenimiento](docs/mantenimiento.md).
- [Preparación de despliegue](docs/despliegue.md).
- [Pruebas, resultados y limitaciones](docs/verificacion-etapa-2.md).
- [Inventario aprobado de Etapa 1](docs/inventario.md).
- [Fuentes de datos](docs/fuentes-de-datos.md).
- [Alcance de migración histórica](docs/migracion.md).

## Organización

- `backend/`: configuración Django, autenticación estándar, API y módulos de dominio.
- `frontend/`: React, configuración Vite, componente de estado y cliente HTTP.
- `docs/`: procedimientos y decisiones.

No se usan SQLite, JWT, Redis, Celery, microservicios ni Docker. Esta entrega no modifica el sitio actual ni publica otro sitio.

