# Prueba de Cartelera en Vercel y Neon

La prueba usa un proyecto Vercel Hobby y un proyecto Neon Free separados del entorno operativo. Vercel sirve React y Django desde la misma URL. React muestra la portada y el panel. Django atiende la API, la cuenta y Django Admin. Neon almacena los datos y las sesiones.

## Configurar el proyecto de prueba

1. Creá un proyecto Neon Free vacío, destinado al ensayo ficticio. Anotá por separado las URLs de conexión agrupada y directa.
2. Importá el repositorio en Vercel Hobby con el directorio raíz del repositorio. `vercel.json` define los dos servicios y sus rutas.
3. En Vercel, configurá estas variables del lado del servidor para el entorno que vas a desplegar. Usá el hostname exacto que abre el navegador.

| Variable | Valor |
| --- | --- |
| `DATABASE_URL` | Conexión agrupada de Neon con `sslmode=require` |
| `DJANGO_SECRET_KEY` | Clave exclusiva de la prueba |
| `DJANGO_ALLOWED_HOSTS` | Host de la prueba, sin `https://` |
| `DJANGO_CSRF_TRUSTED_ORIGINS` | Origen HTTPS de la prueba, sin barra final |
| `DJANGO_DEBUG` | `false` |

Para cada dominio adicional de prueba, agregá el host y el origen HTTPS correspondientes a las listas separadas por comas. Guardá las credenciales en las variables privadas de Vercel.

## Inicializar la base ficticia

Desde `backend/`, con las dependencias Python instaladas, ejecutá los comandos en una terminal con las variables de prueba. Para esta operación, usá la URL **directa** del proyecto Neon ficticio como `DATABASE_URL`.

```sh
python manage.py migrate --settings=config.vercel_settings
python manage.py createsuperuser --settings=config.vercel_settings
```

Ingresá la contraseña de la cuenta de prueba de forma interactiva. El despliegue web usa la URL agrupada. Las migraciones son una operación aparte.

## Comprobar por HTTPS

Abrí la portada y comprobá que `/panel/` cargue al refrescar. Iniciá sesión, abrí Django Admin y verificá que carguen sus estilos. Creá un borrador ficticio, guardalo y publicalo. Abrí otra sesión para confirmar que el programa publicado aparece y que la API del panel exige autenticación.

Para pasar a datos reales, verificá primero una restauración desde una copia cifrada fuera de Neon. Este ensayo usa exclusivamente la base ficticia.

[Vercel Services](https://vercel.com/docs/services) · [Django en Vercel](https://vercel.com/docs/frameworks/full-stack/django) · [Conexión a Neon](https://neon.com/docs/connect/connect-from-any-app)

## Actualizaciones desde GitHub

Antes de conectar el proyecto que sirve Cartelera Real, incorporá al repositorio privado la configuración y el código que está ejecutando el sitio. En Vercel, entrá a **Settings → Git** del proyecto existente y conectá ese repositorio. Si el repositorio no aparece, concedé a la aplicación de GitHub de Vercel acceso a ese repositorio. Seleccioná `main` como rama de producción. Las demás ramas pueden generar vistas previas con la base ficticia.

Si un cambio incluye migraciones de Django, verificá el respaldo y aplicá las migraciones compatibles al destino correspondiente antes de publicar un código que las necesite. La compilación de Vercel no ejecuta `migrate`.

[Integración de Vercel con GitHub](https://vercel.com/docs/git/vercel-for-github)

## Automatización de Cartelera Real

El flujo **Validar y desplegar Cartelera Real** prueba las migraciones y la aplicación en PostgreSQL temporal en cada actualización de `main` o de `ci/neon-vercel`. La rama de prueba usa credenciales ficticias y nunca ejecuta el trabajo de producción.

Para activar producción, primero comprobá una ejecución exitosa de la rama de prueba. Configurá estos valores en **Settings → Secrets and variables → Actions** del repositorio. El trabajo de producción solo se ejecuta desde `main`. Los secretos de repositorio permiten usar GitHub Free, por lo que el acceso de escritura al repositorio debe limitarse a personas de confianza.

| Nombre | Ubicación | Valor |
| --- | --- | --- |
| `NEON_DATABASE_URL_DIRECT` | Secreto del repositorio | URL directa de la rama principal de `cartelera-real` con TLS |
| `NEON_HOST_ESPERADO` | Variable del repositorio | Host exacto de esa conexión directa de Neon |
| `VERCEL_TOKEN` | Secreto del repositorio | Token de Vercel con acceso al proyecto Cartelera Real |
| `CARTELERA_DEPLOY_AUTOMATICO` | Variable del repositorio | `true` únicamente al terminar el cambio de disparador |

Con el flujo ya en `main`, ejecutalo manualmente con **ensayo** activado. Vercel prepara la compilación y Django comprueba el estado de Neon en solo lectura. El ensayo requiere que la base esté al día y conserva la versión pública.

Antes de habilitar la variable del repositorio, deshabilitá el despliegue Git nativo de Vercel para `main` con `git.deploymentEnabled.main: false` en `vercel.json`. Las vistas previas pueden seguir usando su flujo actual. Con el flujo activo, un push a `main` valida el código, prepara el despliegue sin cambiar el dominio público, aplica las migraciones en Neon y después promueve la versión. GitHub Actions muestra la etapa fallida si el proceso se interrumpe.

Las migraciones automáticas deben ser compatibles con la versión que todavía está sirviendo Vercel. Para retirar columnas o restricciones usadas por la versión anterior, separá la transición en despliegues distintos y verificá el respaldo antes del cambio. Revertir código en Vercel no revierte el esquema de Neon.

[Despliegue desde CI/CD externo](https://vercel.com/docs/git/external-pipelines) · [Configuración de despliegues Git](https://vercel.com/docs/project-configuration/git-configuration)
