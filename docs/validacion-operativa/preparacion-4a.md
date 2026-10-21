# Entrega 4A: preparación del entorno ficticio

**Actualización posterior:** 4A aprobada. En [4B](informe-4b.md) se corrigió una incompatibilidad CSRF exclusiva de UAT y se rotó una clave temporal. El acceso vigente es **http://127.0.0.2:18001/**; cookie CSRF estándar y sesión UAT propia. Prevalece ese informe para configuración/estado actual: la base conserva los resultados de4B y ya no tiene los conteos iniciales de esta semilla. 4C no autorizada.

Fecha: 20/10/2026, America/Montevideo. Código de producto: `29eb985024fa99660e4cf1337ac7785e259d5ab9`. Protocolo aprobado; **4B y 4C pendientes de autorización**. Este informe no completa ni sustituye las hojas de aceptación.

## Aislamiento y configuración

Antes de crear recursos se consultó exclusivamente la base de mantenimiento `postgres`: los nombres de base y rol de ensayo estaban libres y eran diferentes de la configuración habitual. No se abrió una conexión a la base operativa. Se utilizó el administrador PostgreSQL local para crear exclusivamente estos recursos; esas credenciales no se copiaron a cuentas ficticias.

- Base: `cartelera_validacion_operativa`; propietario y usuario: `cartelera_validacion`.
- Rol sin superusuario, CREATEDB, CREATEROLE ni membresías. Migraciones y grupos existentes aplicados únicamente aquí.
- Guardia SQL `current_database(), current_user` antes de migración, siembra y comandos posteriores. Configuración UAT rechaza nombre/rol/host distintos y `DATABASE_URL` no vacía.
- Configuración privada: `datos-locales/validacion-operativa.env`. Claves y contraseñas generadas para este ensayo; sin reutilizar claves de usuarios reales.
- Credenciales temporales: `datos-locales/validacion-operativa/credenciales.json`. Ambos archivos ignorados por Git, no versionados y con ACL limitada a David y SYSTEM. No adjuntar sus contenidos a informes ni capturas.
- Dirección exclusiva: **http://127.0.0.1:18001/**. Escucha loopback comprobada; middleware rechaza clientes no locales. No túneles, firewall abierto ni acceso desde otro equipo.
- Aviso **ENTORNO DE VALIDACIÓN — DATOS FICTICIOS** inyectado solo por `uat_settings`, en HTML de prueba. No se cambiaron componentes ni estilos del producto. La banda no se incorpora a JSON/PDF.
- Cookies de sesión/CSRF con nombres propios, correo dummy, respuestas sin caché. Conservar además perfiles separados de navegador. No se configuraron servicios de notificaciones ni integraciones con escritura externa. El mapa puede solicitar teselas públicas; no se han copiado geometrías reales.

## Inventario preparado

| Catálogo | Cantidad / estado |
|---|---|
|Cuentas|14 temporales; más visitante sin sesión|
|Personas|8, una inactiva, una con nombre largo; dos vinculadas a conductores distintos|
|Grupos/integrantes|2 / 4; segundo grupo vacío|
|Reuniones|6: borrador, publicado ficticio y cancelado para cada tipo VM/Pública|
|Actividades/asignaciones/apoyo|27 / 54 / 6; necesarios completos, necesarios pendientes, opcionales vacíos y Por definir|
|Salidas|5: telefónicas publicadas D−1/D/D+1, telefónica borrador D y presencial publicada D|
|Lugares/territorios/manzanas|2 / 2 / 3; geometrías sintéticas junto al origen de coordenadas|
|Contactos|2 cadenas inequívocamente ficticias; uno activo y uno inactivo|
|Campaña/trabajo/restricción|1 / 1 / 1; marcadores privados ficticios|
|Limpieza|2: borrador y publicado ficticio|
|Precursores/responsabilidades|2 / 2, activos e inactivos|

Los ejemplos de actividades son **ficticios, no contenido oficial de la Guía**. Los publicados de control se sembraron en la preparación, con `full_clean` y validación A02 de puestos; esto no es una prueba del flujo de publicación del editor. La Guía local `C:\Users\David\Desktop\mwb_S_202611.pdf` está disponible; no se importó durante 4A.

Inventario exacto de IDs y fecha D: `datos-locales/validacion-operativa/inventario.json`. Los controles publicados/borradores permiten preparar posteriormente correcciones, concurrencia y consultas; esas operaciones no se ejecutaron.

| Perfiles | Configuración |
|---|---|
|`uat_sin_permisos`|Sin grupos ni staff|
|`uat_lectura`, `uat_admin_lectura`|Solo permisos view indicados en protocolo; segundo con staff|
|`uat_reuniones_a/b`|Reuniones, sin privados ni staff|
|`uat_predicacion_a/b`|Predicación, sin privados ni staff|
|`uat_catalogos`|Catálogos|
|`uat_organizacion`|Organización|
|`uat_privado`|Consulta privada, sin permisos de edición|
|`uat_conductor_a/b`|Personas ficticias distintas, sin edición; solo A asignado a los controles de salida|
|`uat_coordinacion`, `uat_coordinacion_b`|Superusuarios temporales de esta base, sin vínculo de conductor|

## Evidencia técnica de preparación

Ejecutable: [comprobaciones.py](herramientas/comprobaciones.py). Evidencia regenerable: `datos-locales/validacion-operativa/comprobaciones.json` y `verificacion.log`, fuera de Git.

| Comprobación | Resultado |
|---|---|
|Nombre/rol SQL, privilegios mínimos y ausencia de membresías|OK|
|14 inicios de sesión ficticios|OK|
|Permisos declarados: edición reuniones/salidas, privados y administración|OK por perfil|
|GET editor reuniones|200 para view autorizado; 403 para perfiles sin lectura; no se probaron escrituras|
|Contactos: 14 perfiles × 5 salidas|Solo conductor A y telefónica publicada D obtiene 200; restantes denegados sin contacto|
|10 entradas HTML principales y login|200 con banda ficticia|
|7 consultas públicas de módulos|200 sin marcadores privados de preparación|
|HTTP real y recursos React compilados|Portada 200 y tres recursos disponibles|
|Configuración de correo/cookies y catálogo ficticio|OK|
|Restablecimiento con nombre exacto, resiembra y nueva verificación|OK; claves temporales regeneradas|
|TypeScript y compilación Vite desde la revisión actual|OK; sin instalar dependencias|

Se detuvo únicamente el PID identificado del servidor UAT, se restablecieron los ejemplos y se repitieron las comprobaciones; después se inició de nuevo el mismo entorno local. La eliminación completa de base/rol está documentada y protegida, pero **no se ejecutó**, porque el entorno queda disponible para revisión.

No se ejecutaron guardado/corrección/publicación desde el editor, importación, conflictos, CSRF de escritura, sesión humana, zoom nativo ni lector. La comprobación GET de permisos no acredita todos esos recorridos. Ninguna hoja «No ejecutado» se convirtió en resultado de aceptación.

## Operación reproducible

Desde la raíz del repositorio, con el Python instalado:

```powershell
# Verificar antes de cada sesión, todavía sin iniciarla:
backend/.venv/Scripts/python.exe docs/validacion-operativa/herramientas/entorno.py verificar
# Iniciar en una terminal dedicada:
backend/.venv/Scripts/python.exe docs/validacion-operativa/herramientas/entorno.py servir
```

Entrar por el enlace local, utilizar navegador exclusivo de PRUEBAS e iniciar sesión con la cuenta funcional y su clave del archivo privado. No usar Administrador operativo. No entregar aún credenciales a responsables ni empezar las tarjetas de tarea.

Para detener: Ctrl+C **solo en la terminal UAT**. Si se perdió esa terminal, identificar el PID con `Get-NetTCPConnection -LocalPort 18001 -State Listen`, comprobar que su `CommandLine` contiene `validacion-operativa/herramientas/entorno.py servir`, y detener exclusivamente ese PID. No detener PostgreSQL ni otros servidores.

Reinicio conservando datos: detener e iniciar otra vez con `servir`; después ejecutar `verificar`. Restablecimiento de ejemplos: cerrar navegadores, detener UAT, conservar por separado evidencias que se desee retener, y ejecutar:

```powershell
backend/.venv/Scripts/python.exe docs/validacion-operativa/herramientas/entorno.py restablecer --confirmar cartelera_validacion_operativa
backend/.venv/Scripts/python.exe docs/validacion-operativa/herramientas/entorno.py verificar
```

**Restablecer elimina todos los datos de esa base ficticia, incluidas sesiones, auditoría y pruebas posteriores**, y regenera cuentas/contraseñas y fecha D. Nunca hacerlo durante una sesión. No elimina evidencias locales. No conserva el trabajo de un participante; para repetir tareas sin perderlo, preparar copias según el protocolo. El restablecimiento exige el nombre literal y la guardia SQL antes de `flush`.

Limpieza completa, solo con servidor detenido y sin conexiones UAT:

```powershell
backend/.venv/Scripts/python.exe docs/validacion-operativa/herramientas/entorno.py limpiar --confirmar cartelera_validacion_operativa
```

Comprueba base exacta, propietario, privilegios del rol y ausencia de conexiones antes de DROP. No utiliza CASCADE, FORCE ni patrones. Conserva archivos privados para revisión: retirar manualmente solo `datos-locales/validacion-operativa.env` y los archivos del subdirectorio de esta sesión tras conservar evidencias acordadas. Para recrear, estos destinos deben estar ausentes: `entorno.py crear` se niega a reutilizarlos o a reutilizar bases/roles existentes. Una preparación interrumpida requiere inspección antes de reintentar.

## Pendientes y límites

- Actualizar D al día de una futura sesión mediante restablecimiento controlado; pasada medianoche el acceso a contactos cambia por diseño.
- Solo acceso desde este PC; móvil físico/LAN, responsables, fecha y dispositivos por acordar. No se expuso la aplicación en Internet.
- Contraseñas temporales sin caducidad automática: retirar o regenerar al cerrar el ensayo. Archivos protegidos por ACL, sin cifrado propio.
- La compilación es compartida como artefacto local, pero código y datos del producto no se modifican. No ejecutar builds ni cambiar revisión durante sesiones.
- El rol UAT no tiene permisos administrativos de servidor ni membresías. PostgreSQL conserva políticas globales existentes: esta preparación no modifica permisos CONNECT públicos de otras bases. Todas las conexiones de aplicación están fijadas a la base UAT; no se ensayó conexión a la operativa.
- **Datos operativos sin modificaciones por estas herramientas:** no se conectó a esa base, ni se copiaron registros ni se cambiaron sus cuentas/permisos. No se afirma una comparación de huellas operativas que no se realizó.
- Producción, Oracle, conciliación, respaldos externos y aceptación operativa siguen pendientes. Sin push ni commits nuevos durante 4A.

Esperar revisión y autorización de **4B**.
