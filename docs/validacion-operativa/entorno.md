# Entorno aislado: preparación y limpieza futuras

**Estado vigente tras 4B:** [informe técnico](informe-4b.md); servidor UAT **127.0.0.2:18001**, cookie `csrftoken` estándar sobre host exclusivo y sesión `cartelera_uat_session`. Los ejemplos anteriores con127.0.0.1 son históricos. No restablecer automáticamente el estado4B ni usar los conteos originales como verificador del estado posterior. 4C no autorizada.

**Actualización 20/10/2026:** 4A autorizada y preparada. La configuración definitiva, herramientas y resultados constan en [preparacion-4a.md](preparacion-4a.md), que prevalece sobre los pasos futuros de este antecedente. Se automatizó exclusivamente la siembra sintética de preparación. 4B/4C no autorizadas.

**Procedimiento documental, no ejecutado.** No realizar estos pasos hasta aprobar el protocolo. Solo el coordinador necesita terminal/Admin; los responsables recibirán enlace y cuentas temporales. No usar cuentas ni base operativas y no copiar una base real como «datos de prueba».

## A. Separación y puerta de entrada

- Código de referencia: implementación `29eb985`; al preparar la sesión registrar el commit realmente utilizado y cualquier diferencia. Congelar esa revisión durante la sesión.
- Base propuesta exclusivamente para esta validación: **`cartelera_validacion_operativa`**. Rol propio **`cartelera_validacion`**, sin pertenencia a roles operativos, sin superusuario/CREATEDB/CREATEROLE.
- Configuración privada: **`datos-locales/validacion-operativa.env`**, ignorada por Git. No editar `backend/.env`, no imprimir secretos y no añadir credenciales a las fichas.
- HTTP local de validación: **127.0.0.1:18001**, compilado React servido por Django. Evita necesitar otro frontend/proxy que pudiera apuntar por error al backend operativo. Este puerto es solo propuesto: comprobar que esté libre; no detener otro proceso sin identificarlo.
- Perfil de navegador exclusivo de PRUEBAS; ventana privada separada para visitante y otro perfil para la segunda persona. Los puertos de un mismo host pueden compartir cookies: **el puerto no aísla sesiones**. No abrir el entorno operativo en estos perfiles ni usar Administrador operativo.
- No modificar reglas/permisos del producto. Asignar exclusivamente permisos existentes a cuentas temporales en esta base. Un grupo funcional no se modifica para que un caso «pase».

Si ya existe una base/rol con esos nombres, parar y revisar su procedencia. No reutilizar ni borrar automáticamente. No usar las sondas antiguas de auditoría como sustituto: crean otra base y ejecutan pruebas automáticamente; esta validación necesita una preparación controlada, no ejecutar la matriz técnica anterior por accidente.

## B. Crear configuración separada después de aprobación

1. Comprobar entorno Python/Node/PostgreSQL ya instalados según [instalación](../instalacion.md); no agregar dependencias. Revisar `git status` y registrar revisión.
2. Con el administrador PostgreSQL, en sesión interactiva privada contra la base de mantenimiento `postgres`, crear exclusivamente rol/base nuevos:

```sql
CREATE ROLE cartelera_validacion LOGIN NOSUPERUSER NOCREATEDB NOCREATEROLE;
\password cartelera_validacion
CREATE DATABASE cartelera_validacion_operativa OWNER cartelera_validacion;
```

La contraseña se introduce por el prompt; no aparece en SQL ni Git. No asignar al rol membresías operativas.

3. Crear el archivo privado indicado. **Ejemplo de claves, sin valores reales**; sustituir marcadores localmente antes de usarlo:

```dotenv
DJANGO_DEBUG=True
DJANGO_SECRET_KEY=GENERAR_UNA_CLAVE_PRIVADA_EXCLUSIVA_PARA_PRUEBAS
DJANGO_ALLOWED_HOSTS=127.0.0.1,localhost
DJANGO_CSRF_TRUSTED_ORIGINS=http://127.0.0.1:18001,http://localhost:18001
DJANGO_SSL_REDIRECT=False
DJANGO_TRUST_PROXY=False
DJANGO_HSTS_SECONDS=0
DATABASE_URL=
POSTGRES_DB=cartelera_validacion_operativa
POSTGRES_USER=cartelera_validacion
POSTGRES_PASSWORD=COMPLETAR_PRIVADAMENTE
POSTGRES_HOST=127.0.0.1
POSTGRES_PORT=5432
POSTGRES_SSLMODE=prefer
```

`DATABASE_URL=` vacía explícitamente un valor heredado que podría prevalecer sobre POSTGRES_DB. DEBUG/HTTP son exclusivos de este ensayo local: no son configuración de producción. `deploy/run.py` carga este archivo con prioridad; settings puede leer `.env` como respaldo, por eso se fijan explícitamente todos los valores de conexión/seguridad relevantes. No copiar el `.env` operativo completo.

4. Desde la raíz, comprobar aislamiento **antes de migrar, crear usuarios o escribir**. El siguiente comando solo consulta nombre de base/rol y exige ambos literales:

```powershell
backend/.venv/Scripts/python.exe deploy/run.py datos-locales/validacion-operativa.env python backend/manage.py shell -c "from django.db import connection; c=connection.cursor(); c.execute('SELECT current_database(), current_user'); assert c.fetchone()==('cartelera_validacion_operativa','cartelera_validacion'), 'AISLAMIENTO INCORRECTO'; c.close(); print('Aislamiento confirmado')"
```

No basta el mensaje de salud de la app: no identifica la base. Si falla este comando, detenerse; no continuar con ningún comando de escritura. Registrar solo confirmación y nombres ficticios, nunca parámetros de conexión completos.

5. Con el mismo archivo sin cambios, aplicar migraciones exclusivamente a esa base vacía y configurar allí los grupos existentes. Nunca ejecutar estos comandos sin el envoltorio:

```powershell
backend/.venv/Scripts/python.exe deploy/run.py datos-locales/validacion-operativa.env python backend/manage.py migrate --noinput
backend/.venv/Scripts/python.exe deploy/run.py datos-locales/validacion-operativa.env python backend/manage.py configurar_permisos
backend/.venv/Scripts/python.exe deploy/run.py datos-locales/validacion-operativa.env python backend/manage.py createsuperuser --username uat_coordinacion
```

Usar una contraseña temporal privada en el prompt. El comando de grupos restablece sus definiciones, por eso se ejecuta solo aquí; no es una autorización de cambiar grupos operativos. El rolPG de validación no tiene CREATEDB: no usarlo para la suite Django, que necesita otra base de tests y pertenece al trabajo técnico anterior.

6. Compilar el frontend existente y arrancar Django con configuración separada:

```powershell
npm.cmd --prefix frontend run build
backend/.venv/Scripts/python.exe deploy/run.py datos-locales/validacion-operativa.env python backend/manage.py runserver 127.0.0.1:18001 --noreload
```

En otro equipo/sistema adaptar únicamente la ruta del intérprete instalado, no los nombres de base. No editar código ni configurar Nginx/Oracle para este ensayo.

## C. Perfiles representativos

Crear en Admin **solo de esa base**, con contraseñas temporales distintas y códigos de participante. Registrar la lista sin contraseñas en la hoja privada. No crear usuarios reales ni nuevas autorizaciones de dominio.

| Usuario ficticio | Permisos existentes / atributos | Finalidad |
|---|---|---|
|Visitante|Sin sesión|Consulta pública y pruebas negativas|
|`uat_sin_permisos`|Activo, sin grupos ni staff|Login no concede edición/privados|
|`uat_lectura`|Solo `view` de personas, grupos, reuniones/partes/asignaciones/apoyo, salidas/lugares/territorios y módulos Organización; sin add/change, privados ni staff|Lectura según permisos; puede incluir borradores autorizados, no escritura|
|`uat_reuniones_a`, `uat_reuniones_b`|Grupo Reuniones, sin staff ni Consulta privada|VM/Pública y concurrencia; ambos programas comparten permisos de reuniones|
|`uat_predicacion_a`, `uat_predicacion_b`|Grupo Predicación, sin staff ni privados|Semana de salidas, trabajo/campañas y conflictos; en escenarios «uat_predicacion» significaA|
|`uat_catalogos`|Grupo Catálogos, sin staff ni privados|Personas, grupos, lugares/territorios/manzanas; no edición de reuniones/salidas|
|`uat_organizacion`|Grupo Organización, sin staff|Limpieza, precursores, responsabilidades|
|`uat_privado`|Solo Consulta privada, sin staff ni grupos de edición|Acceso a campos restringidos de registros accesibles, no edición ni autorización de teléfonos|
|`uat_conductor_a`, `uat_conductor_b`|Activos, sin staff ni permisos de edición; cada uno vinculado a su personaUAT distinta|Mi ficha y teléfonos del día; vínculo hecho por coordinador autorizado|
|`uat_admin_lectura`|Staff + los mismos view de lectura; sin change ni privados|Staff no concede escritura por sí solo|
|`uat_coordinacion`, `uat_coordinacion_b`|Superusuarios **temporales exclusivamente aquí**, sin vínculo de conductor|Preparación y pruebas Admin/concurrencia; no sustituir los perfiles cotidianos ni obtener teléfonos por ser superusuario|

Para combinar Catálogos/Predicación/privados en un caso, usar un usuario temporal específico y anotar combinación exacta. No ampliar silenciosamente los perfiles anteriores. Restricciones y notas privadas pueden necesitar Consulta privada además del grupo funcional; distinguir esa limitación de un error de navegación.

## D. Catálogo ficticio mínimo, preparado por coordinador

Crear mediante Admin/formularios existentes, anotando IDs locales, salvo el sembrado técnico de contactos explicado debajo. **No se adjunta ni ejecuta un importador nuevo en esta preparación.** Presupuestar tiempo de preparación; si se desea automatizar más fixtures, revisar el script por separado antes de ejecutarlo.

- PersonasUAT01–08, nombres inequívocos:01/02 vinculadas a conductores;07 con nombre deliberadamente largo;08 inactiva. Email opcional `persona01@example.invalid`; contactos `CONTACTO_FICTICIO_UAT`, no números para llamar.
- GruposUAT-G01/G02, superintendente/auxiliar distintos e integrantes ficticios. No usar listas reales ni duplicar personas operativas.
- LugaresUAT-L01/L02: nombre público inocuo; dirección `DIRECCION_FICTICIA_UAT`, enlace `https://example.invalid/ubicacion` en campos privados.
- TerritoriosUAT-T01/T02 activos, colores y geometrías sintéticas; manzanasM01/M02 del primero yM03 del segundo. No importar geometrías o domicilios operativos. Coordenadas y validación GeoJSON a cargo del coordinador.
- Teléfonos de manzana: `NUMERO_FICTICIO_UAT_01`, observación ficticia; un contacto inactivo para prueba negativa. No cargar teléfonos reales.
- Reunión publicada de control por tipo y borrador de control, más una cancelada; notas públicas `NOTA_PUBLICA_UAT` y acceso privado `PRIVADO_REUNION_UAT`. Nuevas tareas usan otros títulosUAT-VM-01/RP-01 para no sobreescribir los controles.
- Salidas telefónicas publicadasD−1/D/D+1, borradorD y presencialD, claramente identificadas; conductor/territorios según PR02. D se fija al iniciar la sesión en Montevideo. Crear fuera de la semana de edición PR01 si pudiera interferir y ajustar la consulta; si coincide, documentar todas las filas que el editor semanal debe conservar.
- Una campaña ficticia y registros de trabajo con fecha conocida, separados de asignaciones previstas. Notas privadas `PRIVADO_TRABAJO_UAT`.
- Limpieza en borrador/publicada de control; responsabilidad y precursor activos/inactivos ficticios. Tareas crean/copias diferentes.
- Datos para conflicto: una reunión y una salida en borrador, una publicada y un registro relacionado accesible en Admin. Los dos responsables abren **el mismo ID** antes del primer guardado.
- PDF español compatible `mwb_S_202611.pdf` disponible fuera de Git. No pedir al responsable que descargue de enlaces no verificados ni inventar Guía oficial. Sin archivo, VM01 importación queda Bloqueado.

Los estados publicados de control son exclusivos de la base ficticia y se preparan con los formularios/reglas existentes después de completar los requisitos. No eludir validaciones para ahorrar tiempo. La clasificación de puestos de prueba se acuerda como ejemplo; no fija obligatoriedad real de roles ni duración total.

### Contactos de prueba: excepción de preparación técnica

Un superusuario no asignado como conductor tampoco puede usar Admin para acceder libremente a los contactos. **No ampliar sus permisos ni vincularle una persona para eludir esa prueba.** Solo para preparar los dos contactos ficticios iniciales, el coordinador puede usar el ORM con la base verificada; no es una operación del participante ni prueba de que su cuenta tenga acceso desde la aplicación. Después se valida toda la autorización mediante PR02.

Tras aprobar la ejecución y prepararUAT-T01/M01, abrir una shell con el mismo envoltorio privado:

```powershell
backend/.venv/Scripts/python.exe deploy/run.py datos-locales/validacion-operativa.env python backend/manage.py shell
```

Introducir el bloque completo siguiente; cualquier coincidencia existente detiene la preparación, no actualiza ni duplica silenciosamente. La transacción conserva ambos contactos o ninguno:

```python
from django.db import connection, transaction
from predicacion.models import Manzana, TelefonoManzana
with connection.cursor() as cursor:
    cursor.execute("SELECT current_database(), current_user")
    assert cursor.fetchone() == ("cartelera_validacion_operativa", "cartelera_validacion"), "AISLAMIENTO INCORRECTO"

with transaction.atomic():
    manzana = Manzana.objects.get(territorio__codigo="UAT-T01", etiqueta="M01")
    for numero, activo in [("NUMERO_FICTICIO_UAT_01", True), ("NUMERO_FICTICIO_UAT_INACTIVO", False)]:
        assert not TelefonoManzana.objects.filter(manzana=manzana, numero=numero).exists(), "Ejemplo ya existente: revisar, no repetir"
        contacto = TelefonoManzana(manzana=manzana, numero=numero, observaciones="Ejemplo ficticio; no llamar", activo=activo)
        contacto.full_clean()
        contacto.save()
```

Salir de la shell y comprobar que coordinador no vinculado como conductor sigue sin obtener teléfonos desde aplicación/API/Admin. Este bloque es documentación futura; no se ejecutó en la preparación de Entrega4.

## E. Lista de preparación antes de entregar un enlace

- [ ] Revisión y entorno registrados; base/rol confirmados con consulta SQL, configuración privada distinta y sin DATABASE_URL heredada.
- [ ] Solo personas/programasUAT; ninguna copia o enlace a información operativa.
- [ ] Cuentas/permisos contrastados con la tabla y con `/api/permisos/` o Admin del entorno ficticio. Sin usar superusuario para demostrar la tarea normal.
- [ ] Frontend compilado/API corresponden a la misma revisión/base; navegador exclusivo y enlace marcado **PRUEBAS**. No se añadió una nueva banda de entorno al producto.
- [ ] Fechas D/W y fechas históricas del PDF anotadas; estados iniciales y IDs de copias registrados. Formulario de observación vacío.
- [ ] Consulta anónima no muestra marcadores privados; acceso de perfiles ensayado técnicamente solo después de aprobar ejecución. Registrar esa comprobación como preparación, no como sesión humana.
- [ ] Contraseñas entregadas privadamente; no aparecen en capturas/fichas/Git. No grabar audio/video sin acuerdo.

**Teléfono físico:** `127.0.0.1` en el teléfono apunta al teléfono, no al PC. Primera opción: simulación local y registrar que es simulada. Para teléfono real acordar previamente una LAN de pruebas restringida, IP privada del PC, host/origen de validación y firewall limitado al dispositivo; revisar aislamiento antes de habilitarla. No abrir Internet, túneles públicos ni usar servicios nuevos. Esta preparación no hace esos cambios ni da por verificado un teléfono físico.

## F. Repetición y limpieza, después de una sesión autorizada

1. Anotar estados/IDs finales, resultados e incidencias con evidencia ficticia. Si una tarea modificó el estado de otro ensayo, preparar una **nueva copia**, no repetir sobre un publicado esperando el estado inicial.
2. Recuperación de un error: comparar versión actual y local; no manipular registros operativos, no borrar historia y no forzar conflictos. Conservar solo datos ficticios necesarios para reproducir, fuera de Git.
3. Cerrar sesiones/ventanas de PRUEBAS; detener únicamente el proceso identificado que sirve18001. No detener PostgreSQL completo, Django8000 ni servicios habituales.
4. Verificar con administradorPG el nombre/propietario de la base de pruebas y ausencia de conexiones de sesión. Conectado a `postgres`, eliminar **solo los literales confirmados**:

```sql
DROP DATABASE cartelera_validacion_operativa;
DROP ROLE cartelera_validacion;
```

Si hay conexiones o dependencias, detenerse y revisar; no usar DROP OWNED/CASCADE, borrado por patrones ni forzar otras bases. No repetir el borrado de la base de auditoría antigua suponiendo que sea esta.

5. Retirar exclusivamente el archivo privado de configuración/credenciales de esta sesión y limpiar su perfil temporal del navegador. Guardar resultados/incidencias que se acordó conservar; no borrar respaldos, planes privados ni evidencias con comodines.
6. Revisar Git: sin `.env` reales, credenciales, datos personales, capturas originales ni exportaciones privadas. Registrar limpieza completada y entorno detenido. Una copia de ensayo no cuenta como copia externa de producción ni restauración verificada.

## Estado actual

Todos los apartados de preparación, creación, publicación ficticia y limpieza anteriores son **pasos futuros**. No se han ejecutado como parte de la Entrega4 documental. El entorno de validación no se presenta como disponible ni se han comunicado cuentas a terceros.
