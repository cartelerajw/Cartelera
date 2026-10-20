# Oracle Cloud Always Free: preparación de producción

Decisión del 11/10/2026. No se crearon recursos ni se desplegó. El sitio actual y los datos operativos permanecen intactos. Los comandos siguientes son un procedimiento futuro sujeto a aprobación.

## Arquitectura

Una VM Ubuntu Server 24.04 ARM64 con Nginx, Gunicorn, Django/DRF y PostgreSQL local. React/TypeScript/Vite compilado, sesiones Django y CSRF, un repositorio y un origen HTTPS. Sin Docker, Redis, Celery ni SDK Oracle.

| Ruta | Responsable |
| --- | --- |
| `/` | React público |
| `/panel/` | Panel React de trabajo, mismo compilado |
| `/api/`, `/admin/`, `/cuenta/` | Django mediante Gunicorn |
| `/static/` | Nginx: backend/staticfiles |
| `/assets/` | Nginx: frontend/dist/assets |

La edición habitual se realiza en el panel React autorizado por el usuario; Django Admin conserva cuentas, permisos y funciones avanzadas. Ambos reutilizan formularios/validaciones y permisos Django. El bundle público no concede permisos. Ver panel-de-trabajo.md.

## Recursos y riesgos

La [documentación operativa Oracle](https://docs.oracle.com/en-us/iaas/Content/FreeTier/freetier_topic-Always_Free_Resources.htm), consultada el 11/10/2026, indica para cuentas gratuitas A1 1.500 OCPU-h y 9.000 GB-h mensuales: 2 OCPU/12 GB totales. Indica 200 GB combinados de discos y cinco copias de volumen en la región principal. Propuesta conservadora: **1 OCPU, 6 GB y disco de 50 GB**, condicionada a elegibilidad y cuotas de la cuenta. No asumir 4 OCPU/24 GB: hay páginas comerciales con cifras distintas y condiciones para cuentas de pago.

La capacidad A1 puede agotarse; no se comprobó disponibilidad en una cuenta. Elegir región principal, revisar imagen Ubuntu ARM64 y etiqueta Always Free antes de crear. Oracle puede recuperar instancias inactivas tras siete días con CPU percentil 95, red y memoria A1 por debajo del 20%. No se describe suspensión tras minutos sin visitas, pero el tráfico pequeño puede cumplir esos criterios. No generar actividad artificial. No prometer disponibilidad permanente ni alta disponibilidad.

[Red Oracle](https://www.oracle.com/cloud/networking/virtual-cloud-network/pricing/) anuncia 10 TB de salida gratuita mensual. Confirmar en consola estimación de todos los recursos, IP, discos, copias, tráfico y cuotas al aprobar. Recursos fuera de región/cuota y servicios adicionales pueden generar costos. No añadir balanceador o NAT Gateway: subred pública e Internet Gateway bastan. Alertas de presupuesto no son topes de gasto. No convertir la cuenta a pago automáticamente; revisar también el [fin del período de prueba](https://docs.oracle.com/en-us/iaas/Content/FreeTier/freetier.htm).

## Instancia y Ubuntu: procedimiento futuro

1. Crear compartimento dedicado en región principal, revisar cuotas y costos. Seleccionar Ubuntu 24.04 ARM64 y VM.Standard.A1.Flex, 1 OCPU/6 GB/50 GB, con elegibilidad confirmada. Si no hay capacidad, detenerse y decidir.
2. Crear VCN/subred pública, ruta 0.0.0.0/0 a Internet Gateway e IP pública. Entrar por SSH como ubuntu; clave privada fuera del repositorio.
3. NSG/security list: TCP 22 solo desde IP administrativa; 80/443 públicos. No abrir 5432/8000. IPv6 solo si se configura en todas las capas.
4. Permitir SSH antes de activar UFW y probar una segunda conexión. No vaciar reglas preexistentes de OCI ni bloquear servicios de plataforma.

```bash
sudo apt update
sudo apt upgrade
sudo apt install python3 python3-venv python3-pip postgresql postgresql-client nginx certbot git ufw gnupg unattended-upgrades
sudo ufw allow from IP_ADMINISTRADOR to any port 22 proto tcp
sudo ufw allow 80/tcp
sudo ufw allow 443/tcp
sudo ufw enable
sudo adduser --disabled-password --gecos '' cartelera
sudo install -d -o cartelera -g cartelera -m 755 /srv/cartelera
sudo install -d -o root -g cartelera -m 750 /etc/cartelera
sudo install -d -o postgres -g postgres -m 700 /var/backups/cartelera
```

Verificar `sudo ss -lntp` y `sudo -u postgres psql -c 'SHOW listen_addresses'`: PostgreSQL solo localhost. Configurar actualizaciones de seguridad y revisar reinicios pendientes.

## Herramientas y código

Ubuntu 24.04 usa Python 3.12; Windows local usa 3.13. `.python-version` registra la versión local, no obliga a reemplazar Python de Ubuntu. Descargar Node 22 mantenido, mínimo 22.12, desde [distribuciones oficiales](https://nodejs.org/dist/), variante linux-arm64; validar SHA256 contra SHASUMS256.txt del mismo lanzamiento. Instalar en /opt y enlazar node/npm/npx a /usr/local/bin. La versión local probada es 22.19.0; revisar parches de seguridad antes de publicar y probar la actualización. Comprobar `node -p process.arch` = arm64.

Clonar el repositorio privado como cartelera en /srv/cartelera/app, con acceso GitHub de lectura. Registrar commit aprobado. No copiar credenciales locales.

```bash
sudo -u cartelera git clone git@github.com:DavidVaaa/Cartelera.git /srv/cartelera/app
sudo -u cartelera python3 -m venv /srv/cartelera/venv
sudo -u cartelera /srv/cartelera/venv/bin/pip install -r /srv/cartelera/app/backend/requirements-production.txt
```

## PostgreSQL y variables

En `sudo -u postgres psql`, interactivamente:

```sql
CREATE ROLE cartelera LOGIN NOSUPERUSER NOCREATEDB NOCREATEROLE;
\password cartelera
CREATE DATABASE cartelera OWNER cartelera;
```

Usar SCRAM para TCP localhost, nunca trust. Copiar deploy/production.env.example a /etc/cartelera/cartelera.env, root:cartelera, modo 640. Cambiar CARTELERA_DOMAIN, DJANGO_ALLOWED_HOSTS, DJANGO_CSRF_TRUSTED_ORIGINS, contraseña y clave Django por secretos nuevos. Generar clave con secrets.token_urlsafe(64) en sesión privada. No guardar secretos VITE_, ni copiar .env local. El env es compatible con systemd; no ejecutarlo mediante source.

```bash
cd /srv/cartelera/app
sudo -u cartelera /srv/cartelera/venv/bin/python deploy/run.py /etc/cartelera/cartelera.env python deploy/build.py
sudo -u cartelera /srv/cartelera/venv/bin/python deploy/run.py /etc/cartelera/cartelera.env python deploy/release.py
cd backend
sudo -u cartelera /srv/cartelera/venv/bin/python ../deploy/run.py /etc/cartelera/cartelera.env python manage.py createsuperuser
```

build instala dependencias, npm ci/build, collectstatic y check --deploy. release aplica migraciones y configura grupos/permisos, sin importar datos ni crear usuarios. Corregir errores y revisar advertencias: HSTS inicialmente una hora; includeSubDomains/preload desactivados deliberadamente.

Nginx necesita lectura solo de dist y staticfiles: directorios 755, archivos 644. No aplicar chmod recursivo al repositorio ni publicar secretos.

## Servicios y HTTPS

Copiar deploy/cartelera.service a /etc/systemd/system/. Gunicorn corre como cartelera en localhost:8000, dos workers, logs journal.

```bash
sudo install -m 644 /srv/cartelera/app/deploy/cartelera.service /etc/systemd/system/cartelera.service
sudo systemctl daemon-reload
sudo systemctl enable --now cartelera
sudo systemctl status cartelera
```

Crear DNS A del dominio hacia la IP. Crear /var/www/letsencrypt. Generar la configuración bootstrap desde variables, instalarla en sites-available, enlazar en sites-enabled y desactivar default. Las plantillas no deben instalarse sin generar. Ejecutar nginx -t antes de recargar. Bootstrap solo permite ACME y no publica login por HTTP.

```bash
sudo mkdir -p /var/www/letsencrypt
sudo -u cartelera /srv/cartelera/venv/bin/python /srv/cartelera/app/deploy/run.py /etc/cartelera/cartelera.env python /srv/cartelera/app/deploy/render_nginx.py --bootstrap > /srv/cartelera/nginx-generated.conf
# Comprobar que el comando terminó correctamente antes de instalar.
sudo install -m 644 /srv/cartelera/nginx-generated.conf /etc/nginx/sites-available/cartelera
sudo ln -s /etc/nginx/sites-available/cartelera /etc/nginx/sites-enabled/cartelera
sudo unlink /etc/nginx/sites-enabled/default
sudo nginx -t
sudo systemctl reload nginx
sudo certbot certonly --webroot -w /var/www/letsencrypt -d DOMINIO_REAL
```

Generar nuevamente con render_nginx.py sin --bootstrap y reemplazar el archivo anterior; las rutas de certificado usan el dominio configurado. Ejecutar `sudo nginx -t`, `sudo systemctl reload nginx`. El proxy sobrescribe X-Forwarded-Proto; Gunicorn debe ser inaccesible externamente. DJANGO_TRUST_PROXY=True solo detrás de este proxy. Cookies Secure y CSRF continúan activos.

La Guía conserva máximo de archivo10MiB. La plantilla admite cuerpo12MiB solo en su ruta exacta, con margen multipart; las demás rutas mantienen2MiB. Django rechaza archivos mayores aunque quepan en ese cuerpo; Nginx devuelve413 JSON si se excede el cuerpo. Antes de desplegar, verificar en Linux aislado `nginx -t`, cargas de3MiB/10MiB/exceso, JSON de error y CSRF real. Esta integración todavía no se ejecutó en Windows; ver [Entrega2](entrega2-robustez-2026-10-19.md).

```bash
sudo certbot renew --dry-run
sudo systemctl list-timers
sudo systemctl stop cartelera
sudo systemctl start cartelera
sudo systemctl restart cartelera
sudo journalctl -u cartelera -n 100 --no-pager
sudo tail -n 100 /var/log/nginx/error.log
```

Rotar registros y revisar retención; evitar parámetros con información personal en access_log. No compartir logs privados sin revisión.

## Actualización y traslado

Antes de actualizar: copia externa verificada y commit anterior registrado. Como cartelera, git fetch origin, revisar commit aprobado y git checkout COMMIT_APROBADO. Detener servicio, ejecutar build/release con env, iniciar y verificar. No hacer pull ciego ni reset destructivo. Volver a código anterior no revierte migraciones: revisar esquema y restaurar en base nueva si corresponde.

Trasladar: repetir paquetes en otro Linux, instalar el commit registrado, crear rol/base, restaurar copia, compilar, probar con origen HTTPS temporal, cambiar DNS y conservar servidor anterior hasta validar. Código independiente de Oracle. Secretos y DNS se trasladan aparte.

## Verificaciones y pendientes

Se descargaron todas las dependencias Python para Linux ARM64/Python 3.12 sin compilación: psycopg-binary, Pillow y charset-normalizer tienen wheels aarch64; Django/DRF/ReportLab/Gunicorn son universales. Esto no sustituye ejecución nativa ARM. Nginx/PostgreSQL se instalarán desde Ubuntu ARM64; Node ofrece linux-arm64. Probar versiones y actualizaciones reales antes de publicar.

Pendientes: cuenta/tipo, región/capacidad, imagen disponible, dominio/DNS, IP administrativa, costos estimados, responsable de mantenimiento, destino y retención externos de copias, ejecución ARM, Nginx/HTTPS reales y aprobación. Exigir restauración, renovación TLS, puertos externos y permisos verificados antes de cargar datos reales. Ver [copias](copias-seguridad.md).


Resultados ejecutados y límites: [verificación de producción local](verificacion-produccion-local.md).
