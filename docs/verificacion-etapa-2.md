# Verificación de la Etapa 2

Verificación: 9 de octubre de 2026, America/Montevideo (10 de octubre UTC). Realizada por el asistente en el entorno local de trabajo.

**Estado: criterios de aceptación local comprobados.** No se implementaron módulos funcionales ni se migró información real. La Etapa 3 requiere autorización expresa.

## Entorno y dependencias

| Componente | Versión utilizada |
|---|---|
| Python | 3.12.14 |
| Node.js / npm | 24.19.0 / 11.9.0 |
| PostgreSQL | 16.15, base UTF-8 |
| Django / Django REST Framework | 5.2.18 / 3.16.1 |
| psycopg / psycopg-binary | 3.2.13 / 3.2.13 |
| python-dotenv | 1.2.4 |
| asgiref / sqlparse / typing_extensions | 3.12.1 / 0.6.0 / 4.16.0 |
| React / React DOM | 19.3.0 / 19.3.0 |
| Vite / plugin React | 7.3.7 / 5.2.0 |
| TypeScript | 5.9.3 |
| Tipos React / React DOM / Node | 19.3.0 / 19.3.0 / 22.20.5 |

Las versiones Python verificadas están en backend/requirements.txt. npm generó frontend/package-lock.json y la reinstalación con npm ci funcionó. pip check no encontró dependencias incompatibles.

El entorno no tenía PostgreSQL instalado. Se descargó el código oficial de PostgreSQL 16.15, se comprobó su SHA-256 y se compiló en /tmp/cartelera-postgresql/, sin instalar servicios del sistema. Se creó una base temporal cartelera y un rol local de pruebas, accesibles únicamente por loopback en el puerto 55432. La instalación habitual utiliza el PostgreSQL del usuario; no exige compilarlo ni utilizar ese puerto.

Las claves y contraseñas de verificación fueron aleatorias, privadas y locales. Solo se crearon usuarios artificiales. No se incluyeron credenciales en los archivos del proyecto que deben versionarse. El .env temporal y el archivo de credenciales del navegador se eliminaron al finalizar; Django, Vite y PostgreSQL temporales se detuvieron.

## Resultados

| Comprobación | Resultado observado |
|---|---|
| Django check | Sin problemas, 0 silenciados. |
| Conexión PostgreSQL | SELECT 1 desde Django; HTTP 200 en /api/estado/. |
| migrate | 18 migraciones estándar de admin, auth, contenttypes y sessions aplicadas correctamente. |
| makemigrations --check --dry-run | No changes detected. No hay modelos funcionales inventados. |
| migrate --check | Código de salida 0; ninguna migración pendiente. |
| Pruebas Django finales | 23 pruebas, todas aprobadas; 2,848 segundos. Base test_cartelera creada y eliminada por Django. |
| npm ci | Instalación desde el lockfile completada. |
| TypeScript | Comprobación estricta del frontend y configuración Vite aprobada. |
| npm run build | Correcto; generó dist/. JS 227,90 kB, gzip 71,40 kB; CSS 2,88 kB. |
| collectstatic --noinput | Correcto; 164 archivos copiados. No verifica su servicio en producción. |
| Django y Vite locales | Iniciados en 127.0.0.1:8000 y 127.0.0.1:5173. |
| Navegador mediante Vite | Recorrido completo aprobado, con API, cuentas, Admin y sus archivos estáticos a través del proxy. |
| Navegador con React compilado | Mismo recorrido aprobado desde Django, en el puerto 8000 con DEBUG=True. |
| Vista móvil | A 390 px no hubo desbordamiento horizontal; captura revisada visualmente. |
| JavaScript en navegador | Ninguna excepción pageerror durante los recorridos completos. |
| Caída de PostgreSQL | HTTP 503 y JSON de base no disponible con cookie de sesión presente; no intenta consultar sesiones. |

## Pruebas Django

Archivo: backend/config/tests.py. Total final: **23 casos**: 3 sin acceso a la base y 20 de integración PostgreSQL.

Las pruebas cubren:

- Estado de PostgreSQL disponible y caída sin revelar detalles de conexión, incluso con cookie de sesión.
- Sesión anónima y entrega de cookie CSRF.
- Lectura y escritura anónimas rechazadas, incluso enviando CSRF válido.
- Login mediante LoginView: CSRF obligatorio, credenciales incorrectas y redirección externa rechazada.
- Sesión reconocida por la API y Django Admin.
- Usuario autenticado sin is_staff rechazado; personal administrativo admitido.
- Escrituras rechazadas sin token, con token incorrecto o con Origin ajeno; origen local aceptado.
- Persistencia de la fecha de comprobación en una fila real de django_session.
- Admin restringido a personal activo.
- Logout por GET o sin CSRF rechazado; logout válido elimina la sesión y el acceso protegido.

No se usó force_login en el flujo principal. El cliente utiliza enforce_csrf_checks=True y las sesiones se almacenan en PostgreSQL. La suite inicial de 22 casos pasó; después se añadió el caso de estado con cookie durante una caída y se volvió a ejecutar la suite completa: 23/23.

## Recorrido integrado en navegador

Se utilizó Playwright y Chromium ya instalados en el entorno; no son dependencias incorporadas al proyecto. Se comprobó lo siguiente en ambos orígenes locales, manteniendo el mismo host:

1. React muestra los tres servicios funcionando y recibe la respuesta de Django.
2. Sin sesión, la comprobación administrativa devuelve 403.
3. El formulario estándar de Django inicia sesión con un usuario artificial.
4. Admin reconoce esa misma sesión y carga sus archivos CSS.
5. Un POST a /api/comprobacion/ sin X-CSRFToken devuelve 403.
6. El botón “Comprobar escritura” envía el token y obtiene HTTP 200.
7. La fecha sigue disponible tras recargar la página.
8. Cerrar sesión vuelve al inicio y una nueva consulta protegida devuelve 403.
9. La página a 390 px se muestra sin desbordamiento horizontal.

El endpoint de estado se verificó también tras detener realmente el PostgreSQL temporal, con una cookie de sesión presente: respondió 503 con JSON, en lugar de intentar cargar la sesión de la base caída. PostgreSQL se reinició para limpiar los datos artificiales y luego se detuvo al finalizar.

## Cómo repetir la verificación

Después de seguir [instalación](instalacion.md), desde backend con el entorno virtual activo:

```sh
python manage.py check
python manage.py migrate
python manage.py makemigrations --check --dry-run
python manage.py migrate --check
python manage.py test
```

Desde frontend:

```sh
npm ci
npm run build
npm run dev
```

Con Django ejecutándose en otra terminal, realiza el recorrido de la guía. Para comprobar CSRF desde las herramientas del navegador, después de iniciar sesión:

```js
await fetch("/api/comprobacion/", {
  method: "POST",
  headers: { "Content-Type": "application/json" },
  body: "{}",
}); // Debe devolver 403: falta X-CSRFToken.
```

El botón de escritura realiza el mismo POST con el token correcto y debe devolver 200. No es necesario desactivar CSRF ni sustituir PostgreSQL.

## Problemas resueltos y límites pendientes

- Las primeras instalaciones fallaron por la restricción de red del sandbox. Al ejecutar la instalación con el permiso de red específico, pip y npm funcionaron; no se alteró el proxy.
- PostgreSQL no venía instalado. La base temporal permitió verificar el motor real; no se usó SQLite ni un servicio externo.
- El directorio .git proporcionado sigue sin ser un repositorio válido y está restringido. git rev-parse falla. No se pudo comprobar estado, crear commits ni verificar seguimiento de archivos. .gitignore excluye secretos y archivos generados; los archivos permanecen en una sola raíz preparada para versionarse.
- No se verificaron Windows, macOS, Node 22 ni otras versiones de PostgreSQL. Las versiones de la tabla son las comprobadas en Linux.
- No se verificaron alojamiento de producción, dominio HTTPS, cookies Secure bajo HTTPS ni configuración del servidor WSGI/proxy de producción. El despliegue requiere elegir una plataforma y realizar sus comprobaciones.
- El procedimiento de copia/restauración está documentado, pero no fue ejecutado.
- Los modelos operativos y las fuentes pendientes de inspección siguen fuera de esta etapa. No se realizó ninguna migración de datos de la congregación.

No queda una decisión adicional de arquitectura que bloquee la base local. La elección de alojamiento y el avance a Etapa 3 requieren autorización posterior.
