# Una instalación por congregación

Para una aplicación y una base con varias congregaciones, consulta [Cartelera compartida](cartelera-compartida.md).

Cada congregación tiene su propia dirección, proceso Django, base PostgreSQL, rol de base, clave de Django, usuarios y copias de seguridad. El repositorio y el compilado React pueden ser los mismos. El nombre identifica visualmente la cartelera. La separación de los datos depende de usar conexiones y credenciales independientes.

La instalación existente conserva los valores históricos de Punta Gorda sin cambiar su configuración. Para preparar otra, trabaja en un entorno nuevo. Evita reutilizar el archivo privado de la primera instalación, incluso durante las pruebas.

## Preparar una segunda cartelera

1. Crea una base vacía y un rol con acceso solo a esa base. Comprueba el destino antes de ejecutar migraciones. Una copia de la base original también copiaría cuentas, sesiones y datos privados.
2. Sigue [la instalación](instalacion.md) en un entorno separado con otra clave `DJANGO_SECRET_KEY`. Configura su conexión, sus hosts explícitos en `DJANGO_ALLOWED_HOSTS` y sus orígenes HTTPS en `DJANGO_CSRF_TRUSTED_ORIGINS`. Usa hosts distintos incluso en pruebas locales, ya que dos puertos del mismo host comparten las cookies.
3. Define en el servidor los parámetros del ejemplo siguiente. Revisa que el destino esperado se haya tomado de la base independiente. Si se utiliza `DATABASE_URL`, tiene prioridad sobre las variables `POSTGRES_*`.
4. Comprueba `python manage.py check` y `python manage.py migrate --plan` desde el backend nuevo. Tras verificar el destino, aplica las migraciones normales y crea su administrador propio siguiendo la guía. Esta funcionalidad no requiere nuevas migraciones.
5. Carga solamente los catálogos de la nueva congregación. Habilita las rotaciones una vez revisados los grupos. Reinicia Django después de modificar parámetros.

## Ejemplo ficticio

```dotenv
CARTELERA_NOMBRE=Ejemplo Norte
CARTELERA_SIGLAS=EN
CARTELERA_DB_ESPERADA=127.0.0.1:5432/cartelera_norte
CARTELERA_ZONA=America/Montevideo
CARTELERA_HORA_SEMANA=19:00
CARTELERA_HORA_PUBLICA=11:00
CARTELERA_HORAS_SALIDAS=09:00,10:30,17:00
CARTELERA_UTM_EPSG=32721
```

- El destino esperado comprueba el formato `host:puerto/base` de la conexión efectiva durante el arranque. Es obligatorio para nombres distintos de Punta Gorda. Si el servidor usa un pool y la migración una conexión directa, indica el host correspondiente en cada entorno. Esta comprobación detecta errores de configuración, pero no comprueba la titularidad de la base.
- La web solicita únicamente nombre, siglas, zona y horarios con `/api/sesion/?perfil=1`. El perfil procede del servidor. Cambiar parámetros del navegador no permite elegir una conexión. Las siglas admiten hasta tres caracteres alfanuméricos y se calculan si se omiten.
- Usa una zona IANA. Tanto el calendario como el acceso del conductor a los teléfonos utilizan el día de la congregación. Los horarios de reunión son valores iniciales editables. Las salidas mantienen los minutos 00 o 30.
- El ejemplo usa la zona UTM 21 sur para recalcular límites al trasladar manzanas. Fuera de esa zona confirma el código EPSG local y revisa las geometrías antes de usar la edición del mapa.

## Rotaciones opcionales

Otra congregación comienza con asignación manual. Cada ciclo se habilita por separado, con nombres de grupos separados por una barra vertical. La fecha de referencia corresponde al primer grupo. Cada siete días se avanza un lugar y al final se vuelve al primero.

```dotenv
CARTELERA_LIMPIEZA_GRUPOS=Norte|Sur|Centro
CARTELERA_LIMPIEZA_REFERENCIA=2027-01-04
CARTELERA_AGASAJO_GRUPOS=Centro|Norte|Sur
CARTELERA_AGASAJO_REFERENCIA=2027-01-10
```

Limpieza va de lunes a domingo y Agasajo corresponde al domingo. Para limitar desde cuándo aparece el ciclo, admite `CARTELERA_LIMPIEZA_DESDE` o `CARTELERA_AGASAJO_DESDE` con el mismo día de la semana que la referencia. El ciclo genera turnos **visibles públicamente** al consultar, sin escribir registros. Se conservan las excepciones publicadas y canceladas. Si un grupo cambia de nombre, actualiza el ciclo. Los grupos ausentes, inactivos o ambiguos no se sustituyen.

## Antes de habilitar el acceso

Verifica en dos navegadores que cada host muestra su nombre en la portada, el acceso y el PDF, que el calendario y los turnos coinciden y que iniciar sesión en una cartelera deja la otra anónima. Confirma también el aislamiento de las bases, roles y respaldos. Las secciones públicas siguen siendo públicas para quien visite su dirección.

El flujo de GitHub Actions de Cartelera Real apunta únicamente a la instalación actual. Otra instalación necesita su propio destino de despliegue, variables y secretos. Esta preparación no crea proyectos externos ni añade un selector común de congregaciones.
