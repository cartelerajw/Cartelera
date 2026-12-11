# Encender y apagar Cartelera en esta computadora

## Acceso a los datos reales — revisión local

Desde el 03/12/2026 hay accesos separados: **Encender Cartelera Real.cmd**, **Apagar Cartelera Real.cmd** y **Estado Cartelera Real.cmd**. Abren exclusivamente **http://127.0.0.9:18009/** y la base operativa `cartelera`. La franja superior dice **DATOS REALES**: cualquier edición que guardes afecta a la base real. No es un despliegue ni acceso desde otros equipos.

Inicia sesión personalmente con tu cuenta operativa, sin utilizar cuentas ficticias. En Vida y Ministerio o Reunión Pública, pulsa **Ver borradores y programas** y selecciona el programa de noviembre de 2026. Los programas cargados están en borrador y no aparecen en la consulta anónima. Completar o guardar no equivale a publicar; la publicación requiere su acción y validaciones habituales.

La configuración sin secretos está en `datos-locales/ejecucion-operativa/config.json`. Compilados, estáticos y logs se guardan en esa misma carpeta privada. Se reutilizan los secretos locales existentes de `backend/.env`, sin copiarlos ni crear cuentas. El arranque verifica base, rol, propietario, host y puerto; no ejecuta migraciones, cargas ni publicaciones. `scripts/operativa_local.py` admite solo comprobación, preparación de estáticos y servidor loopback.

Este acceso HTTP es exclusivamente local: DEBUG desactivado, aviso visible, CSRF y permisos existentes, cookie de sesión propia y cookies sin dominio compartido. CSRF conserva el nombre `csrftoken` que espera la interfaz; el host `.9` la separa de los demás entornos. HTTPS y cookies Secure deberán configurarse antes de un futuro despliegue autorizado; esta configuración no se utiliza en producción.

Los accesos sin «Real» continúan abriendo el entorno ficticio `.8`. Ninguno detiene PostgreSQL, UAT o `.6`. Desde PowerShell, añadir `-Operativa` al comando del lanzador para elegir el entorno real; omitirlo conserva el comportamiento ficticio anterior.

## Acceso ficticio para pruebas

Desde `C:\Users\David\Desktop\Cartelera`:

1. Doble clic en **Encender Cartelera.cmd**.
2. Espera la comprobación y compilación. El navegador se abre en **http://127.0.0.8:18008/**.
3. Para apagarla, doble clic en **Apagar Cartelera.cmd**.
4. Para comprobarla sin abrir el navegador, utiliza **Estado Cartelera.cmd**.

Puedes crear accesos directos de esos tres archivos en el escritorio. No muevas los archivos originales fuera de la carpeta del proyecto.

## Qué entorno se abre

Se utiliza la versión actual del código con la base **ficticia** `cartelera_rotacion_ficticia_20261121`. La página muestra el aviso de datos ficticios. No es la base operativa ni el entorno `.6` de aceptación; los cambios realizados aquí son pruebas.

La página pública puede consultarse sin sesión. Para editar en este entorno, las cuentas temporales están en el archivo privado `datos-locales/preparacion-operativa-20261119/rotacion-limpieza-20261121/credenciales.json`; la cuenta ficticia de coordinación permite recorrer todas las tareas. No copiar esas credenciales al repositorio ni reutilizarlas en producción.

No hace falta dejar dos terminales abiertas: Django sirve también la interfaz React compilada. El proceso queda oculto mientras utilizas el navegador. Cerrar la pestaña no apaga el servidor; el acceso Apagar lo detiene. Encender nuevamente detecta el servidor propio y no crea otro.

PostgreSQL debe estar iniciado en Windows. El lanzador comprueba la conexión antes de arrancar. No instala paquetes, crea cuentas, siembra datos ni ejecuta migraciones automáticamente. Apagar detiene únicamente el servidor propio de `.8`, después de comprobar su puerto y comando; no detiene PostgreSQL, `.6`, UAT ni otros servidores.

## Registros y configuración

- `datos-locales/ejecucion-local/config.json`: rutas privadas del entorno preparado. No contiene contraseñas.
- `datos-locales/ejecucion-local/compilacion.log`: compilación de TypeScript/React. El aviso conocido de tamaño de bundle no es un fallo si el comando finaliza correctamente.
- `datos-locales/ejecucion-local/servidor.log` y `servidor-error.log`: salida del servidor. Los accesos HTTP habituales también aparecen en el segundo archivo.

El script versionado es `scripts/Cartelera-Local.ps1`. La configuración, los registros, las credenciales y los builds permanecen ignorados por Git. Las rutas de configuración deben estar dentro del proyecto; el lanzador está limitado a `127.0.0.8:18008`. Si el puerto pertenece a otro proceso, informa el conflicto y no lo detiene. El ajuste ExecutionPolicy de los accesos es solo del proceso que los ejecuta; no cambia la política global de Windows.

Desde PowerShell también puede utilizarse:

```powershell
powershell.exe -NoProfile -ExecutionPolicy Bypass -File scripts/Cartelera-Local.ps1 Iniciar
powershell.exe -NoProfile -ExecutionPolicy Bypass -File scripts/Cartelera-Local.ps1 Estado
powershell.exe -NoProfile -ExecutionPolicy Bypass -File scripts/Cartelera-Local.ps1 Detener
```

La opción `-NoAbrirNavegador` permite comprobar el arranque sin abrir una pestaña.

## En otro equipo

Los accesos no distribuyen una base ni secretos. Primero seguir [instalación](instalacion.md) y preparar un entorno local aislado con su configuración, datos ficticios y runtime guardado. Luego configurar las rutas relativas de `config.json` conforme al ejemplo siguiente. No ejecutar los antiguos comandos de preparación contra una base que ya contiene datos.

```json
{
  "entorno": "ficticio",
  "host": "127.0.0.8",
  "puerto": 18008,
  "runtime": "datos-locales/RUTA-DEL-ENTORNO/runtime.py",
  "dist": "datos-locales/RUTA-DEL-ENTORNO/dist"
}
```

El runtime debe comprobar su base/rol/propietario antes de ejecutar comandos, aceptar `check` y `servir`, servir exclusivamente en ese origen, usar cookie propia y mostrar el aviso ficticio. No es un procedimiento de despliegue ni una autorización para conectar estos accesos a datos operativos.
