# Administración y mantenimiento básico

## Usuarios y acceso

Entra a /admin/ desde la página React e inicia sesión con el usuario creado con createsuperuser.

- Gestiona usuarios y grupos de permisos desde Django Admin.
- Un usuario con “Activo” y “Es personal” puede acceder a la comprobación administrativa. El superusuario tiene ambos atributos.
- Los permisos de modelos de Django controlan lo que un miembro del personal puede administrar.
- No marques a todas las personas como superusuarios. Las personas de la congregación todavía no tienen un modelo en esta etapa.
- Para impedir acceso, desactiva el usuario. Para recuperar una contraseña, usa Django Admin o:

```sh
python manage.py changepassword nombre_del_usuario
```

Este comando se ejecuta desde backend/ con el entorno activo y solicita la nueva contraseña. No hay recuperación por correo configurada.

## Ejecución habitual

1. Asegúrate de que PostgreSQL esté iniciado.
2. Activa backend/.venv y ejecuta python manage.py runserver 127.0.0.1:8000.
3. Desde frontend/, ejecuta npm run dev.
4. Abre http://127.0.0.1:5173/ y revisa las tarjetas.

Para detener Django o Vite, pulsa Ctrl+C en su terminal. No hace falta borrar datos ni reinstalar paquetes cada vez.

Si modificas .env o las dependencias, reinicia el proceso correspondiente.

## Migraciones

Hay tablas estándar y modelos funcionales de Etapa 3. Para modificar un modelo:

1. Modifica el modelo del módulo apropiado.
2. Ejecuta python manage.py makemigrations.
3. Revisa el archivo generado.
4. Ejecuta python manage.py migrate.
5. Ejecuta pruebas y registra el archivo de migración con el código.

No edites una migración ya aplicada en una base compartida ni uses migraciones para importar información real en esta etapa. Las fuentes pendientes deben revisarse antes de cerrar sus modelos.

Para consultar lo aplicado:

```sh
python manage.py showmigrations
python manage.py migrate --check
```

## Limpieza de sesiones y copias

Django guarda sesiones expiradas hasta que se limpian:

```sh
python manage.py clearsessions
```

Haz copias de PostgreSQL antes de cambios de esquema en una base con datos. pg_dump solicita contraseña; no la incluyas en el comando:

```sh
pg_dump -h 127.0.0.1 -U cartelera -d cartelera -Fc -f cartelera.backup
```

Guarda las copias fuera del repositorio. Para comprobar una copia, restaura en otra base vacía creada para esa prueba:

```sh
createdb -h 127.0.0.1 -U cartelera cartelera_restauracion
pg_restore -h 127.0.0.1 -U cartelera -d cartelera_restauracion cartelera.backup
```

El procedimiento de copia/restauración se comprobó localmente durante Etapa 3, restaurando en bases temporales separadas y comparando las 30 tablas. Consulta [resultados](etapa-3-implementacion.md). Debe volver a verificarse en el alojamiento antes de alojar información operativa.

## Problemas frecuentes

| Síntoma | Qué revisar |
|---|---|
| “Define DJANGO_SECRET_KEY…” | Completar backend/.env con una clave propia. |
| ModuleNotFoundError | Activar el entorno y terminar pip install. |
| Vite no existe | Terminar npm ci desde frontend/. |
| Base de datos no disponible | Servicio PostgreSQL, host, puerto, base, usuario y contraseña del .env. Usar psql para comprobar el acceso. |
| Error al crear test_cartelera | Permiso CREATEDB del rol de desarrollo y ausencia de otra ejecución de pruebas. |
| Django rechaza el host | DJANGO_ALLOWED_HOSTS debe contener el nombre usado en el navegador, sin esquema ni puerto. |
| CSRF devuelve 403 | Usar el mismo host, obtener cookie nueva, comprobar Origin y DJANGO_CSRF_TRUSTED_ORIGINS. Mantener DEBUG=True solo en desarrollo HTTP. |
| Cambiar localhost por 127.0.0.1 pierde sesión | Las cookies se asocian al nombre del equipo; usar siempre el mismo. |
| Se cierra sesión con error | Enviar POST con CSRF; no usar un enlace GET a logout. |
| Puerto 5173 ocupado | Detener el proceso que lo utiliza. Vite no cambia automáticamente de puerto. |

Nunca resuelvas CSRF desactivando el middleware o añadiendo csrf_exempt a una escritura.

## Cambios y dependencias

Mantén funciones pequeñas en el módulo que corresponda. No hay capas de servicios/repositorios vacías. Extrae un componente React cuando se reutilice; EstadoServicio es el ejemplo inicial.

La Etapa 3 fue autorizada y tiene administración funcional. Consulta [la guía de uso](uso-aplicacion.md) para roles, publicación, fichas y conservación de registros. La importación de datos reales y el despliegue necesitan alcance concreto y revisión antes de ejecutarse.

Tras una actualización de dependencias, ejecuta las pruebas Django, npm run check y npm run build. Registra versiones verificadas; no actualices una rama mayor sin revisar compatibilidad.

