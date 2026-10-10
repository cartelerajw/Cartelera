# Contexto para continuar el proyecto localmente

## Proyecto y repositorio

Cartelera Digital de la Congregación Punta Gorda.

- Repositorio privado: https://github.com/DavidVaaa/Cartelera
- Rama publicada: main.
- Commit de la base de Etapa 2: ab60f980cba21940acaa2cb7533e0c42635a27da.
- Sitio actual: https://puntagorda.github.io/cartelera/. Debe permanecer intacto.

Este documento resume las decisiones y el estado del trabajo. No contiene el historial completo del chat ni credenciales. Se preparó después de publicar la Etapa 2; no forma parte del commit indicado arriba.

## Instrucciones del usuario

Mantener un único repositorio con backend/, frontend/ y docs/. Usar Python, Django, Django REST Framework, Django ORM y autenticación estándar de Django; React, TypeScript y Vite; PostgreSQL como única base, también en pruebas.

La prioridad absoluta es la simplicidad estructural y el mantenimiento por personas con conocimientos básicos de programación. Priorizar Django Admin; reservar interfaces React administrativas para procesos que necesiten una experiencia específica. Mantener reglas de negocio, validaciones y permisos en Django. Usar sesiones y CSRF, con frontend y backend bajo el mismo origen.

Evitar microservicios, JWT sin necesidad concreta, Redis, Celery, Docker obligatorio, capas redundantes y dependencias sin beneficio demostrado. Toda la interfaz debe estar en español, ser responsive y accesible. Tailwind y shadcn/ui forman parte del stack previsto, pero se pospusieron hasta que existan pantallas que los necesiten; esta base utiliza CSS sencillo.

Trabajar de manera incremental, documentar y comprobar resultados. No presentar como completadas verificaciones que no se hayan ejecutado. No incluir credenciales reales ni alterar el sitio desplegado.

## Estado y autorizaciones

1. Etapa 1, inventario: aprobada. Documentos de referencia: inventario.md, fuentes-de-datos.md y migracion.md.
2. Etapa 2, base del proyecto: implementada, verificada localmente y publicada en GitHub.
3. Etapa 3: todavía no autorizada. Esperar autorización explícita antes de implementar modelos o módulos funcionales, o migrar datos reales.

El usuario confirmó que se utilizan las tres funciones auxiliares: «Borrador para conductores», «Arreglos de exhibidores» y «Datos de publicadores». La migración futura debe conservar todos los datos históricos disponibles. Las fuentes que no pudieron inspeccionarse siguen pendientes; sus modelos deberán considerarse provisionales y no se deben inventar campos.

## Base implementada

- backend/config/: una configuración Django, URLs, vistas de comprobación y pruebas.
- Cuatro aplicaciones Django sin modelos funcionales: congregacion, reuniones, predicacion y organizacion.
- Tablas y migraciones estándar de Django para usuarios, permisos, Admin y sesiones.
- Django Admin en español; LoginView y LogoutView estándar. Logout por POST con CSRF.
- API mínima: GET /api/estado/, GET /api/sesion/ y GET/POST /api/comprobacion/.
- Estado y sesión públicos; comprobación restringida a personal administrativo. La escritura guarda únicamente una fecha en la sesión PostgreSQL.
- /api/estado/ no intenta autenticar ni leer sesiones: puede informar una caída de PostgreSQL con HTTP 503.
- React muestra el estado de los servicios, el estado de sesión y botones para comprobar permisos y escritura.
- Vite sirve en 127.0.0.1:5173 y dirige /api/, /cuenta/, /admin/ y /static/ hacia Django en 127.0.0.1:8000, conservando Host/Origin.
- Django permite comprobar el React compilado en desarrollo, con DEBUG=True.
- Zona horaria America/Montevideo. No hay registro público ni autenticación personalizada.
- requirements.txt y package-lock.json registran las versiones verificadas.

## Verificaciones ya realizadas

Entorno comprobado: Linux, Python 3.12.14, Node 24.19.0, npm 11.9.0 y PostgreSQL 16.15.

- Django check: sin problemas.
- 18 migraciones estándar aplicadas.
- makemigrations --check --dry-run: sin cambios.
- migrate --check: sin migraciones pendientes.
- 23/23 pruebas Django aprobadas, con PostgreSQL y enforce_csrf_checks=True.
- npm ci, TypeScript y compilación de producción aprobados.
- collectstatic: 164 archivos copiados.
- Recorrido en Chromium mediante Vite y mediante React compilado servido por Django: API, login, Admin, escritura con CSRF, persistencia y logout.
- Acceso anónimo y POST autenticado sin CSRF: HTTP 403.
- Caída real de PostgreSQL con cookie de sesión presente: estado HTTP 503 con JSON correcto.
- Vista móvil de 390 px sin desbordamiento horizontal.

Consultar verificacion-etapa-2.md para el registro completo. Estos resultados no sustituyen las comprobaciones del entorno local nuevo.

## Límites del entorno anterior

PostgreSQL se compiló y ejecutó temporalmente en /tmp, en el puerto 55432. Los servicios se detuvieron, los usuarios artificiales se retiraron y las credenciales locales de verificación se eliminaron. No se migró información de la congregación.

El .git de /workspace estaba restringido y no era un repositorio válido. Se preparó una copia Git en /tmp y se publicó mediante la conexión GitHub. En la computadora local, clonar el repositorio crea un repositorio Git normal. Las rutas /workspace y /tmp del entorno anterior no son rutas del equipo del usuario.

No se verificaron Windows/macOS, HTTPS de producción, cookies Secure bajo HTTPS, despliegue WSGI/proxy ni copia/restauración. El alojamiento sigue sin elegirse.

## Cómo continuar desde otra sesión

1. Clonar el repositorio privado con una cuenta que tenga acceso.
2. Abrir la carpeta en Codex local o en el editor elegido.
3. Guardar este documento en docs/continuidad-local.md si no está en la copia clonada.
4. Leer README.md y docs/instalacion.md. Preparar PostgreSQL y un backend/.env local; no hay credenciales predeterminadas.
5. Verificar el entorno nuevo siguiendo docs/verificacion-etapa-2.md.
6. Mantener pendiente la Etapa 3 hasta recibir autorización explícita.

Mensaje sugerido para la nueva sesión:

> Continúa la Cartelera Digital de Punta Gorda. Lee docs/continuidad-local.md, README.md y la documentación de docs/. La Etapa 2 está implementada y verificada; la Etapa 3 todavía no está autorizada. Revisa primero el estado del repositorio y ayúdame a preparar y comprobar mi entorno local. Mantén la simplicidad, PostgreSQL como única base, Django Admin y sesiones con CSRF. No migres datos reales ni alteres el sitio actual.
