# Verificación local en Windows

Fecha: 10 de octubre de 2026, America/Montevideo.

La Etapa 3 continúa sin autorización. Solo se preparó y comprobó la base de Etapa 2; no se migraron datos reales ni se modificó el sitio publicado.

## Entorno preparado

- Python 3.13.14, entorno virtual en `backend/.venv`.
- Node 22.19.0 y npm 10.9.3.
- PostgreSQL 16.15, instalado mediante winget (paquete PostgreSQL.PostgreSQL.16, instalador EDB 16.15-5 con hash verificado).
- Servicio `postgresql-x64-16` activo, puerto 5432.
- Rol `cartelera` con LOGIN y CREATEDB para las pruebas; base `cartelera` de su propiedad.
- `backend/.env` contiene la clave Django y la contraseña del rol local.
- `backend/.env.postgres-admin` contiene la contraseña generada del administrador PostgreSQL. Es privada y no debe compartirse ni versionarse.
- Ambos archivos, el entorno virtual y los archivos generados están ignorados por Git.

## Resultados ejecutados

| Comprobación | Resultado |
|---|---|
| Instalación Python y pip check | Dependencias fijadas instaladas; sin incompatibilidades |
| Django check | Sin problemas |
| Migraciones estándar | 18 aplicadas |
| makemigrations --check --dry-run | Sin cambios |
| migrate --check | Sin pendientes |
| Suite Django con PostgreSQL | 23/23 aprobadas; base de pruebas creada y eliminada |
| npm ci | Completado; auditoría de instalación sin vulnerabilidades |
| npm run build | TypeScript y compilación Vite aprobados |
| collectstatic | 164 archivos copiados |
| HTTP en puertos 8000 y 5173 | Inicio y API de estado disponibles; PostgreSQL confirmado |
| Proxy Vite | Sesión anónima, formulario de login y CSS de Admin responden HTTP 200 |

Una primera consulta HTTP al estado mediante Vite agotó el tiempo de espera; al repetirla, ambos orígenes devolvieron el JSON correcto con la base disponible.

El sandbox no puede ejecutar Python de Microsoft Store y restringe rutas usadas por npm/esbuild. Las instalaciones y comprobaciones afectadas se ejecutaron fuera del sandbox mediante el mecanismo de aprobación. No se modificó la configuración global de Git: se usó una excepción safe.directory limitada a cada comando.

## Uso local y pendientes

Desde la raíz, en una terminal PowerShell:

```powershell
cd backend
.\.venv\Scripts\python.exe manage.py createsuperuser
.\.venv\Scripts\python.exe manage.py runserver 127.0.0.1:8000
```

En otra terminal:

```powershell
cd frontend
npm run dev
```

Abrir http://127.0.0.1:5173/. Si los servidores de esta sesión siguen activos, no iniciar otros sobre los mismos puertos.

No se creó un administrador personal. Queda pendiente crearlo de manera interactiva con `createsuperuser`. Tampoco se ejecutó una caída real del servicio PostgreSQL en este equipo, ni copia/restauración ni pruebas de producción.

## Recorrido en navegador local

Se verificó con Chromium y Playwright CLI el 10 de octubre de 2026:

- Vite muestra React, Django y PostgreSQL en funcionamiento.
- Acceso anónimo rechazado con 403.
- Login estándar y Django Admin con la misma sesión.
- POST autenticado sin CSRF rechazado con 403.
- Botón de escritura correcto y fecha persistente después de recargar.
- Logout correcto y acceso protegido rechazado nuevamente con 403.
- Vista móvil de 390 px: ancho del documento 390 px, sin desbordamiento horizontal; captura revisada en `output/playwright/local-movil.png`.
- React compilado servido por Django: servicios disponibles, login, escritura y logout comprobados.

Se creó un superusuario artificial exclusivamente para este recorrido y se eliminaron su cuenta y contraseña local al terminar. No quedaron administradores personales creados por el asistente.

La consola mostró un 404 de `/favicon.ico` y los 403 esperados de las comprobaciones negativas. El favicon faltante es un detalle visual pendiente. Los artefactos locales de Playwright están excluidos de Git.

## Actualización del 11 de octubre de 2026

- Se añadió un favicon SVG con las iniciales PG. TypeScript y compilación aprobados; el icono responde HTTP 200 en Vite y en Django con el tipo `image/svg+xml`. La consola del compilado no mostró errores ni advertencias.
- Se reinició Django para cargar la plantilla compilada actualizada.
- A solicitud del usuario, se creó el superusuario personal `Administrador`. Su contraseña generada está en `backend/.env.administrador`, excluido de Git. No se muestra en los registros de verificación.
- Se comprobó la autenticación con esa contraseña y el acceso HTTP 200 a Admin. La sesión de comprobación se cerró.

Esto reemplaza los pendientes anteriores de favicon y creación del administrador personal. La Etapa 3 sigue sin autorización.

`psql` no estaba en PATH; puede ejecutarse como `C:\Program Files\PostgreSQL\16\bin\psql.exe`. No se necesita modificar PATH para usar Django.
