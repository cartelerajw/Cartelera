# Preparación de despliegue

Esta etapa no realiza despliegue. El sitio actual permanece sin modificaciones. Las [verificaciones locales](verificacion-etapa-2.md) pasaron; las comprobaciones bajo el alojamiento y dominio reales siguen pendientes.

## Arquitectura prevista

Un único origen HTTPS:

- / y los assets del compilado: React.
- /api/, /cuenta/ y /admin/: Django.
- /static/: archivos de Django Admin y formulario de acceso.
- PostgreSQL: base única, sin exposición directa al navegador.

El proxy de Vite solo existe durante desarrollo. En producción estas rutas debe resolverlas el servidor web o el servicio de alojamiento. No basta con publicar frontend/dist en GitHub Pages.

## Procedimiento que deberá completar el administrador

1. Elegir alojamiento compatible con Python/WSGI y PostgreSQL. La elección sigue pendiente; no se contrataron recursos.
2. Instalar las versiones registradas en requirements.txt y package-lock.json; probar cualquier actualización antes de publicar.
3. Configurar variables en el alojamiento: clave nueva de Django, credenciales PostgreSQL, hosts y origen HTTPS real.
4. Establecer DJANGO_DEBUG=False. Las cookies se configuran automáticamente como Secure.
5. Usar un usuario PostgreSQL de aplicación con permisos sobre su base, sin CREATEDB de pruebas.
6. Configurar TLS de PostgreSQL de acuerdo con el proveedor; preferir POSTGRES_SSLMODE=verify-full cuando esté disponible su certificado.
7. Instalar backend y ejecutar python manage.py migrate.
8. Desde frontend, ejecutar npm ci con el lockfile verificado y npm run build.
9. Desde backend, ejecutar python manage.py collectstatic --noinput.
10. Configurar un servidor WSGI de producción para config.wsgi:application. No usar runserver como servidor público.
11. Configurar el servidor web para servir dist/assets y backend/staticfiles y dirigir las rutas Django al WSGI. Conservar Host y transmitir el protocolo real.
12. Crear el usuario administrativo mediante createsuperuser, sin contraseñas incluidas en scripts o código.
13. Ejecutar python manage.py check --deploy y corregir lo que corresponda al alojamiento.
14. Verificar login/logout, CSRF, permisos, API, PostgreSQL y acceso a Admin bajo el dominio HTTPS real.
15. Configurar copias y probar restauración antes de añadir datos operativos.

No se agregan Gunicorn, Nginx, Docker u otras dependencias de alojamiento en esta entrega. El administrador seleccionará lo necesario para su plataforma.

## Variables de producción

- DJANGO_SECRET_KEY: clave privada y nueva, configurada fuera del repositorio.
- DJANGO_DEBUG=False.
- DJANGO_ALLOWED_HOSTS: nombre real del sitio, sin esquema ni puerto.
- DJANGO_CSRF_TRUSTED_ORIGINS: origen HTTPS exacto si el alojamiento lo requiere; retirar los orígenes locales.
- POSTGRES_*: valores reales del proveedor, fuera del repositorio.

No guardar credenciales en variables VITE_, ya que se incorporarían al JavaScript del navegador.

La configuración de redirección HTTPS, HSTS y confianza en cabeceras del proxy debe adaptarse al alojamiento. No se añade SECURE_PROXY_SSL_HEADER sin conocer y controlar el proxy.

Este documento describe preparación, no un despliegue verificado. Configurar el proveedor y publicar requerirá aprobación cuando exista una propuesta concreta.

