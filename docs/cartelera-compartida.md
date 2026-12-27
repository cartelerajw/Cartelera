# Cartelera compartida

El modo compartido es opcional. Una instalación de Django sirve el mismo frontend y una única base PostgreSQL. Cada dirección tiene sus propios programas, anuncios, archivos, grupos, mapa, fichas, usuarios, sesiones, permisos y auditoría. El esquema PostgreSQL `public` conserva la instalación principal. El nombre del esquema no indica que su contenido sea visible al público.

## Registrar una congregación en el directorio

**Administración → Otras congregaciones** registra procedencias dentro de la sede actual. Cada entrada tiene un UUID independiente del nombre y cada ficha conserva su propio UUID. La sede propia toma su nombre de la configuración y se representa con `Persona.procedencia` vacía. La selección de la sede propia incluye fichas sin grupo. Los grupos de publicadores siguen definidos por sus integrantes.

La migración `congregacion.0008` lee la procedencia original de los contactos de exhibidores en el esquema que se está migrando. Agrupa nombres ignorando mayúsculas y espacios repetidos. Conserva las diferencias de acentuación para revisión. Deja en la sede propia las fichas sin procedencia indicada, las que indican la propia sede y las que tienen cuenta, traslado, pertenencia o responsabilidad de grupo activa. El texto original permanece en `ContactoExhibidor.congregacion` como antecedente. Las consultas usan la relación nueva. Revisar procedencias incompletas o contradictorias antes de incorporar fichas a otra sede.

Registrar o renombrar una entrada no crea esquemas, cuentas, grupos ni permisos. Para abrir una cartelera independiente se sigue el procedimiento de abajo. El directorio permite identificar al conjunto candidato por UUID para una futura incorporación autorizada. El alta de sede sigue vacía. No hay copia automática de fichas, teléfonos, avisos ni historial entre sedes.

## Preparar una segunda congregación

Ensayar primero en una base descartable. En una instalación real, verificar el respaldo recuperable de toda la base y aprobar por separado la migración, los dominios y la apertura de cada sede.

1. Mantener la configuración de la principal. Antes de arrancar el código actualizado aplicar las migraciones pendientes a la base elegida con `python manage.py migrate` desde `backend/`. La migración `congregacion.0006` incorpora a cada ficha un UUID distinto y un indicador de traslado. Crea también el registro de solicitudes. Conserva los identificadores locales y las relaciones anteriores. Esto es necesario incluso en modo individual. Prever una ventana para el bloqueo de la tabla de personas.
2. Configurar las direcciones exactas en el servidor. En este ejemplo ficticio, la base ya existe y sur es la principal.

```dotenv
DJANGO_ALLOWED_HOSTS=sur.example.org,norte.example.org
CARTELERA_NOMBRE=Ejemplo Sur
CARTELERA_DB_ESPERADA=127.0.0.1:5432/cartelera_ejemplo
CARTELERA_SEDES='{"sur.example.org":{"esquema":"public"},"norte.example.org":{"esquema":"sede_norte","nombre":"Ejemplo Norte","siglas":"EN","zona":"America/Montevideo","hora_publica":"11:00","limpieza_grupos":"Parque|Costa","limpieza_referencia":"2027-01-04"}}'
```

3. Con una conexión directa y un rol autorizado para crear esquemas, ejecutar lo siguiente. El comando de creación se niega a reemplazar un esquema existente. El último comando pide los datos de una cuenta nueva para la segunda sede.

```sh
python manage.py check
python manage.py sedes --crear sede_norte
python manage.py sedes --comprobar
python manage.py sedes --administrador sede_norte
```

4. Reiniciar la aplicación con la misma lista de sedes. Verificar primero el nombre en cada pantalla de acceso. Comprobar que los programas y los grupos del sur no aparezcan en el norte, que cada administrador solo entre en su sede y que el norte pueda guardar y recuperar un borrador. Configurar grupos, ciclos, territorios y demás catálogos propios. La creación solo copia los identificadores técnicos de tipos de modelo necesarios para la caché de Django.

La lista de hosts debe coincidir exactamente con las claves de `CARTELERA_SEDES`. Usar nombres en minúsculas, sin protocolo, puerto, comodines ni ruta. Un mismo dominio con dos puertos comparte cookies. Para un ensayo local sirven `127.0.0.1` y `localhost`. Para cada dirección adicional elegir un esquema único que empiece con `sede_`. El nombre de esquema es permanente. Nunca reutilizarlo ni intercambiar dos direcciones sin revisar todos los datos y solicitudes.

Los parámetros opcionales de [cada instalación](otra-congregacion.md) se expresan en minúsculas y sin el prefijo `CARTELERA_`. Las rotaciones de la principal no se heredan. La zona y la proyección UTM tienen valores iniciales para Montevideo. Verificarlas antes de usar el mapa en otra región.

## Trasladar una persona

En **Administración → Personas, grupos y lugares → Traslados de personas**, solo los superusuarios locales pueden actuar. Cada uno accede por la dirección de su congregación.

1. El origen revisa los programas futuros y reasigna responsabilidades fijas, superintendencias y auxiliares de grupo vigentes. Una cuenta administrativa vinculada bloquea el traslado. Selecciona la ficha y el destino, confirma y envía. La persona sigue activa. El origen puede cancelar.
2. El destino ve el nombre y la congregación de origen. Confirma la identidad por fuera de la aplicación. Puede rechazar o aceptar. Si hay un homónimo local (mismo texto sin distinguir mayúsculas), cambios de nombre o de cuenta en origen, debe revisarse el caso. No se fusionan fichas por nombre. Revisar también grafías distintas.
3. Al aceptar se cierran las pertenencias y registros de precursor, se retira a la persona de listas de habilitados y se desactiva y desvincula su cuenta local si existía. Los programas y asignaciones anteriores y futuros conservan la ficha local de origen. El destino recibe nombre e identidad estable. Se crea una ficha o se recupera la anterior si regresa. El grupo, nombramiento, habilitaciones y cuenta del destino requieren revisión local. Ninguna contraseña, sesión, permiso, teléfono, correo ni historial pasa de una sede a otra.
4. Origen y destino se actualizan en una sola transacción. Una solicitud fallida queda pendiente. Las últimas decisiones se ven en la misma pantalla. El registro central en `public` contiene la identidad, el nombre, las sedes, las fechas, la decisión y los identificadores locales de las cuentas intervinientes. Proteger este registro y las copias como información privada.

Para un conferencista invitado basta con escribir orador, congregación, discurso y cántico en Reunión Pública. No se realiza un traslado ni se habilita la búsqueda de fichas en otras congregaciones.

## Operación y límites

- El proxy debe conservar el host validado y el protocolo HTTPS. Mantener cookies exclusivas del host. Al entrar en modo compartido con HTTPS se usan cookies con prefijo `__Host-` y será necesario iniciar sesión otra vez. Django comprueba el origen propio. Los filtros, parámetros y formularios no seleccionan la sede.
- El aislamiento es lógico. Un proceso y un rol de PostgreSQL acceden a varios esquemas. Restringir el acceso SQL y proteger copias y credenciales como datos de todas las congregaciones. Si se requiere aislamiento de operadores o respaldos, usar instalaciones independientes.
- Cada petición usa una transacción y un único esquema antes de cargar la sesión. Un host desconocido se rechaza. Una sede sin preparar o con un catálogo desactualizado queda fuera de servicio. Las consultas diferidas, tareas y comandos futuros deben ejecutarse dentro de `en_sede`. Fuera de una petición los comandos ordinarios apuntan por defecto a la principal. Los editores conservan el bloqueo de escritura coordinado entre sedes.
- En cada actualización migrar primero la principal, luego ejecutar `python manage.py sedes --actualizar sede_norte` para cada secundaria y terminar con `python manage.py sedes --comprobar`. Verificar la conexión esperada por separado si el proceso web usa un pool y las migraciones una conexión directa.
- En Cartelera Real, el flujo de GitHub y el entorno de producción de Vercel usan `CARTELERA_SEDES=@real`. Este valor carga las direcciones permitidas y las sedes desde `backend/config/sedes_real.json`. Mantener ese archivo libre de secretos. La variable de producción `CARTELERA_DB_ESPERADA` debe identificar el host directo de Neon, puerto y base. La web admite también el pool del mismo endpoint. El flujo calcula el destino directo a partir de `NEON_HOST_ESPERADO`, puerto 5432 y base neondb. El ensayo comprueba las migraciones en solo lectura. El flujo normal migra la principal y actualiza cada sede ya creada antes de promover la versión. Si falla una, se detiene la promoción. Las migraciones de sedes anteriores podrían estar aplicadas.
- Una sede con `"prueba":"si"` no envía ni recibe traslados. Hasta que haya dos sedes operativas, el enlace de traslados permanece oculto. Usar únicamente información ficticia. Los programas que se publiquen en la sede de prueba estarán disponibles para cualquier visitante de su dirección.
- Antes de habilitar el modo compartido en producción coordinar la automatización, los hosts, el respaldo y una restauración de todas las sedes. No exponer una dirección nueva mientras la aplicación siga en modo individual. Para retirar una sede, resolver los traslados pendientes y retirar su dominio del proxy y de la lista de hosts. Conservar su esquema. Quitar solo la variable de sedes dejando todos los hosts permitidos expondría la cartelera principal en ellos.
