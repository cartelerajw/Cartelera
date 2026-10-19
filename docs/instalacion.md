# Instalación y ejecución local

Esta guía se sigue desde la carpeta raíz que contiene backend/, frontend/ y docs/. Requiere acceso a Internet para instalar paquetes.

## 1. Requisitos

- Python 3.12 o posterior compatible con Django 5.2; se recomienda Python 3.12 para esta base.
- Node.js 22.12 o posterior. Usar Node 22 LTS simplifica mantener el entorno.
- PostgreSQL 14 o posterior, ejecutándose localmente.
- Dos terminales.

Instala PostgreSQL con el instalador de tu sistema desde [postgresql.org](https://www.postgresql.org/download/). No se requiere Docker.

Comprueba versiones:

```sh
python --version
node --version
npm --version
psql --version
```

En Windows puede ser necesario usar `py` en lugar de `python`.

## 2. Crear la base local

Abre psql con un administrador PostgreSQL:

```sh
psql -h 127.0.0.1 -U postgres
```

En Linux con autenticación local por usuario de sistema puede corresponder `sudo -u postgres psql`. Elige el acceso que configuró tu instalación.

Dentro de psql:

```sql
CREATE ROLE cartelera LOGIN CREATEDB;
\password cartelera
CREATE DATABASE cartelera OWNER cartelera;
\q
```

`\password` pide la contraseña sin incluirla en el comando SQL. Guarda esa contraseña en tu backend/.env local.

CREATEDB permite a Django crear **test_cartelera** al ejecutar pruebas. Se usa solo en el entorno de desarrollo/pruebas. El usuario de producción no debe recibir ese atributo.

Si ya existen el rol o la base, reutilízalos y ajusta el .env; no ejecutes órdenes de borrado.

## 3. Preparar Django

Linux/macOS:

```sh
cd backend
python -m venv .venv
source .venv/bin/activate
python -m pip install -r requirements.txt
cp .env.example .env
```

Windows PowerShell:

```powershell
cd backend
py -m venv .venv
.\.venv\Scripts\Activate.ps1
python -m pip install -r requirements.txt
Copy-Item .env.example .env
```

Si no se puede activar el entorno, usa directamente `.venv/bin/python` en Linux/macOS o `.venv\Scripts\python.exe` en Windows.

Genera una clave propia:

```sh
python -c "import secrets; print(secrets.token_urlsafe(64))"
```

Edita **backend/.env**:

- Pega la clave generada en DJANGO_SECRET_KEY.
- Completa POSTGRES_PASSWORD con la contraseña del rol local.
- Revisa POSTGRES_DB, POSTGRES_USER, POSTGRES_HOST y POSTGRES_PORT.
- Mantén DJANGO_DEBUG=True para desarrollo.
- No cambies el motor a SQLite.

El archivo de ejemplo contiene valores vacíos: copiarlo no basta para configurar el acceso. No publiques tu .env.

Desde backend/ con el entorno activo:

```sh
python manage.py check
python manage.py migrate
python manage.py createsuperuser
python manage.py runserver 127.0.0.1:8000
```

createsuperuser pide las credenciales de tu administrador; no hay un usuario predeterminado ni datos reales precargados.

Las migraciones crean las tablas estándar y los modelos funcionales de los cuatro módulos. Ejecuta también `python manage.py configurar_permisos` para preparar los grupos de permisos; no asigna usuarios automáticamente.

## 4. Preparar React

En una segunda terminal, desde la raíz:

```sh
cd frontend
npm ci
npm run dev
```

Abre **http://127.0.0.1:5173/**. El puerto está fijo: si está ocupado, detén el otro proceso antes de iniciar Vite.

No necesitas crear frontend/.env para los valores predeterminados. Para cambiar el puerto de Django, copia frontend/.env.example a frontend/.env y ajusta DJANGO_PROXY_TARGET. Después reinicia Vite.

Las solicitudes /api/, /cuenta/, /admin/ y /static/ pasan por Vite hacia Django. No abras la API directamente desde otro dominio ni configures CORS.

Usa siempre el mismo nombre de equipo: 127.0.0.1 en esta guía. Si eliges localhost, úsalo en todas las páginas. No mezcles ambos al comprobar sesiones.

## 5. Comprobar el conjunto

Abre «Estado del sistema» desde el pie de página para las tres tarjetas y las comprobaciones técnicas. Para las funciones operativas, sigue [la guía de uso](uso-aplicacion.md).

1. La tarjeta “Página web” debe indicar que React está funcionando.
2. La tarjeta “Servidor” debe mostrar una respuesta de Django.
3. La tarjeta “Base de datos” debe confirmar la conexión PostgreSQL.
4. Sin sesión, “Comprobar permisos” debe mostrar rechazo 403.
5. Pulsa “Iniciar sesión” e introduce el superusuario.
6. Al volver al inicio, la página debe identificar la sesión.
7. “Administración” debe abrir Django Admin con esa misma sesión.
8. “Comprobar escritura” debe confirmar el guardado de una fecha en la sesión.
9. “Cerrar sesión” debe devolver al inicio y el acceso protegido debe rechazarse otra vez.

El usuario de una persona y sus permisos se gestionan en Django Admin; no existe registro público.

## 6. Pruebas y compilación

Terminal backend, con el entorno activo:

```sh
python manage.py makemigrations --check --dry-run
python manage.py migrate --check
python manage.py test
```

Django crea una base de pruebas PostgreSQL separada y la elimina al terminar. El rol de desarrollo necesita CREATEDB o acceso a una base de pruebas preparada por el administrador.

Terminal frontend:

```sh
npm run check
npm run build
```

Tras compilar, también puedes abrir **http://127.0.0.1:8000/**: Django sirve el index compilado y los assets solo durante desarrollo con DEBUG=True. El login y la API siguen en el mismo origen.

`npm run preview` sirve archivos estáticos y no tiene el proxy de desarrollo configurado. No usarlo para validar login/API de manera independiente. La comprobación integrada del compilado se realiza desde Django.

## 7. Repetir la instalación

package-lock.json ya contiene las versiones resueltas y verificadas. Usa npm ci para repetir la instalación. Usa npm install solo cuando decidas actualizar dependencias y conserva el lockfile resultante junto al código.

requirements.txt fija las versiones Python verificadas. Para actualizar un paquete, modifica su versión, reinstala y ejecuta las pruebas; revisa también sus dependencias indirectas. Consulta [las versiones y resultados registrados](verificacion-etapa-2.md).

La comprobación de esta entrega utilizó PostgreSQL temporal en el puerto 55432 porque el entorno no tenía un servicio instalado. Eso no cambia el puerto 5432 del ejemplo ni exige compilar PostgreSQL para instalar el proyecto. Los servicios temporales se detuvieron al finalizar; prepara tu propia base y .env siguiendo esta guía.

