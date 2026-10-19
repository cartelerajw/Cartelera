# Etapa 2 — Base del proyecto

Este documento describe la entrega histórica de Etapa 2. La implementación vigente de Etapa 3 está en [etapa-3-implementacion.md](etapa-3-implementacion.md); la autorización posterior reemplaza el límite de no avanzar indicado aquí.

Referencia: [inventario aprobado](inventario.md). El usuario autorizó esta etapa y exigió no avanzar a Etapa 3.

## Qué se implementó

- Configuración Django con Django REST Framework y cuatro aplicaciones vacías: congregacion, reuniones, predicacion y organizacion.
- PostgreSQL como única base de datos, también en las pruebas.
- Sistema de migraciones habilitado. Los modelos y migraciones actuales son los estándar de Django para usuarios, permisos, sesiones y administración.
- Django Admin en español.
- Sesiones de Django almacenadas en PostgreSQL.
- LoginView y LogoutView estándar, con un formulario de Django en español. Logout solo por POST.
- Middleware CSRF y validación adicional de DRF para solicitudes autenticadas.
- Tres endpoints de comprobación: estado, sesión y acceso/escritura administrativa.
- Página React con estado real de API y base de datos, enlaces de acceso y prueba de escritura en la sesión.
- Proxy Vite para /api/, /cuenta/, /admin/ y /static/.
- Variables de entorno de ejemplo sin credenciales.
- Pruebas Django de integración con PostgreSQL y comprobaciones de caída de la base.

Se verificaron servicios, migraciones, sesiones, permisos y CSRF, incluyendo el recorrido integrado en Chromium. Consulta [resultados y límites](verificacion-etapa-2.md). No se verificó un despliegue de producción.

## Estructura

```text
cartelera/
├── .gitignore
├── README.md
├── backend/
│   ├── .env.example
│   ├── requirements.txt
│   ├── manage.py
│   ├── config/
│   │   ├── settings.py
│   │   ├── urls.py
│   │   ├── views.py
│   │   ├── tests.py
│   │   └── wsgi.py
│   ├── congregacion/
│   ├── reuniones/
│   ├── predicacion/
│   ├── organizacion/
│   ├── templates/
│   │   └── registration/
│   └── static/
├── frontend/
│   ├── .env.example
│   ├── package.json
│   ├── package-lock.json
│   ├── index.html
│   ├── vite.config.ts
│   ├── tsconfig.json
│   ├── tsconfig.node.json
│   └── src/
│       ├── app/
│       ├── components/
│       ├── lib/
│       └── styles/
└── docs/
```

Cada aplicación Django contiene apps.py, models.py vacío e inicialización de migrations/. No se generan migraciones de dominio sin modelos aprobados. Las carpetas de funcionalidades React se crearán cuando exista la primera funcionalidad; no se añaden archivos vacíos sin utilidad.

Las dependencias se instalaron en backend/.venv/ y frontend/node_modules/. Estos directorios, dist/, staticfiles/ y .env son archivos locales/generados ignorados. requirements.txt y package-lock.json sí forman parte del proyecto.

## Dependencias directas y motivo

| Paquete | Versión verificada | Motivo |
|---|---|---|
| Django | 5.2.18 LTS | ORM, migraciones, Admin, usuarios, sesiones y CSRF estándar. |
| djangorestframework | 3.16.1 | Respuestas JSON, autenticación de sesión y permisos de API. |
| psycopg[binary] | 3.2.13 | Controlador PostgreSQL sin exigir compilación local. |
| python-dotenv | 1.2.4 | Leer un .env local; evita configurar variables una por una al empezar. |
| react / react-dom | 19.3.0 | Interfaz y montaje en el navegador. |
| vite | 7.3.7 | Servidor de desarrollo, proxy y compilación. |
| @vitejs/plugin-react | 5.2.0 | Transformación de React y recarga durante el desarrollo. |
| typescript | 5.9.3 | Comprobación estricta de tipos. |
| @types/react / @types/react-dom | 19.3.0 | Tipos de React. |
| @types/node | 22.20.5 | Tipos de process y de la configuración de Vite. |

requirements.txt fija las versiones Python verificadas, incluidas asgiref 3.12.1, sqlparse 0.6.0 y typing_extensions 4.16.0, que requieren las dependencias principales. El extra binary instala psycopg-binary 3.2.13. package-lock.json fue generado por npm y se comprobó mediante npm ci. No se añadió un framework de pruebas frontend al proyecto: se usó el Playwright ya disponible en el entorno para el recorrido integrado.

Esta página usa CSS pequeño. Tailwind y componentes shadcn/ui del diseño aprobado se incorporarán al desarrollar pantallas que los necesiten; no se añaden a una comprobación técnica sin beneficio concreto.

## Decisiones para simplificar

- Una configuración Django, alimentada por variables de entorno. No hay jerarquías de settings ni capa de repositorios.
- Un usuario estándar de Django; no hay modelo de usuario personalizado.
- El formulario de acceso lo sirve Django y React navega hacia él. No hay una segunda implementación del login.
- /api/sesion/ inicializa también la cookie CSRF; no se crea un endpoint adicional solo para obtenerla.
- La comprobación administrativa requiere is_staff. Es una política técnica de esta etapa, no el diseño definitivo de permisos funcionales.
- La prueba POST escribe solo una fecha en la sesión. No se inventa un modelo para probar escrituras.
- El estado de la base se comprueba con SELECT 1 usando la conexión Django; las sesiones prueban persistencia mediante los modelos estándar.
- Las consultas de estado y sesión se lanzan en paralelo en React.
- No hay React Router, biblioteca de estado, Axios ni servicios genéricos innecesarios.
- El proxy conserva Host/Origin para CSRF. La sesión sirve también para Admin.
- La zona horaria es America/Montevideo y la interfaz está en español.

## Límites y asuntos pendientes

No se implementan reuniones, salidas, territorios, grupos, precursores, limpieza, responsabilidades ni datos personalizados. Todos sus modelos siguen pendientes; las fuentes no inspeccionadas siguen siendo provisionales.

La configuración de alojamiento, dominio HTTPS y servidor WSGI requerirá elegir un entorno real antes del despliegue. No se autorizó ni realizó despliegue.

El directorio .git provisto por el entorno no es un repositorio Git válido y está restringido. No se inicializó otro repositorio ni se modificaron remotos. Todos los archivos se mantienen en una única raíz de proyecto preparada para versionarse.

No hay una nueva decisión de arquitectura que bloquee esta base. Los criterios de aceptación local se comprobaron; alojamiento, HTTPS y despliegue siguen pendientes. La Etapa 3 requiere nueva autorización.


Actualización de alojamiento (11/10/2026): Oracle Cloud Always Free es la opción principal, aún sin recursos ni despliegue autorizado. Consultar docs/despliegue.md. La Etapa 3 ya fue autorizada y desarrollada localmente, como recoge continuidad-local.md.

