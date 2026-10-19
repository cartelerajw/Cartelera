# Copias PostgreSQL y recuperación

Preparación sin integraciones externas configuradas. Dumps contienen datos personales y hashes de contraseñas: son secretos. Copia local no protege de perder la VM.

## Generación y automatización

`deploy/backup.py` corre como postgres mediante socket peer, sin contraseña. Produce dump custom, valida índice, renombra .partial al finalizar y genera SHA256. No borra archivos automáticamente.

```bash
sudo -u postgres python3 /srv/cartelera/app/deploy/backup.py
sudo cp /srv/cartelera/app/deploy/cartelera-backup.service /etc/systemd/system/
sudo cp /srv/cartelera/app/deploy/cartelera-backup.timer /etc/systemd/system/
sudo systemctl daemon-reload
sudo systemctl enable --now cartelera-backup.timer
sudo systemctl start cartelera-backup.service
sudo journalctl -u cartelera-backup.service
sudo systemctl list-timers cartelera-backup.timer
```

Timer diario 03:00 hora del servidor: confirmar timedatectl. Revisar éxito y espacio cada día. Registrar commit, fecha y versión PostgreSQL. Conservar configuración privada separada y cifrada.

## Fuera de la VM

Propuesta: descargar diariamente a un equipo administrado y cifrado; siete diarias y cuatro semanales. Confirmar destino, espacio y responsable. Hasta entonces el respaldo está incompleto.

Importar y verificar la clave **pública** GPG del responsable en el keyring de postgres; nunca guardar su clave privada en la VM. Cifrar:

```bash
sudo -u postgres gpg --encrypt --recipient HUELLA_VERIFICADA --output /var/backups/cartelera/COPIA.dump.gpg /var/backups/cartelera/COPIA.dump
sudo install -o ubuntu -g ubuntu -m 600 /var/backups/cartelera/COPIA.dump.gpg /home/ubuntu/COPIA.dump.gpg
```

Desde equipo externo: `scp ubuntu@SERVIDOR:COPIA.dump.gpg DESTINO_PRIVADO`. Retirar también el checksum mediante un archivo privado. Eliminar la copia temporal en /home/ubuntu después de verificar recepción; no hacer públicos dumps ni carpetas. Programar posteriormente retirada desde equipo externo con SSH y programador de tareas, comprobando éxito. No se configuraron cuentas, credenciales ni integración alguna. Copias de volumen no sustituyen dumps externos restaurables.

## Restauración

Descifrar en equipo confiable y validar SHA256. Usar pg_restore de misma versión principal que pg_dump o superior compatible. Conservar clave privada GPG fuera de la VM y probar descifrado.

```bash
gpg --output COPIA.dump --decrypt COPIA.dump.gpg
sha256sum --check COPIA.sha256
sudo -u postgres createdb --owner=cartelera cartelera_restauracion
sudo -u postgres pg_restore --exit-on-error --no-owner --no-acl --role=cartelera --dbname=cartelera_restauracion COPIA.dump
```

Destino nuevo y vacío. No usar --clean sobre producción. El archivo descifrado debe ser accesible por postgres en carpeta privada, nunca legible para todos.

Apuntar env temporal a esa base, sin exposición pública. Comprobar migraciones, recuentos por tabla y muestras; probar login, permisos, programas y ficha propia. Comparar con recuentos registrados al copiar. Checksum e índice no equivalen a recuperación completa. Documentar resultado y duración; ensayar mensualmente.

Para recuperar producción: mantenimiento acordado, detener Gunicorn, restaurar en base nueva, verificar, cambiar POSTGRES_DB y reiniciar. Conservar base anterior hasta confirmar. No cargar dumps reales como fixtures públicos.

La verificación Windows anterior comparó 30 tablas después de restaurar en base temporal. El 11/10/2026 también se ensayó el script en Ubuntu 24.04 local con PostgreSQL 16.15: dump, checksum, cifrado GPG con claves artificiales, descifrado y restauración en base nueva. Se compararon 31 tablas y se comprobó el estado de migraciones. El cluster y las claves temporales se retiraron. El timer real, almacenamiento externo y ejecución ARM siguen pendientes.

## Diseño aprobado: proveedor externo por decidir

No se configurarán por ahora cuentas, credenciales ni conexiones externas. La ejecución actual solo prepara una copia local; **no es una solución de respaldo de producción**.

El procedimiento completo futuro será: generar cada 24 horas → validar dump → cifrar con clave pública → enviar por conexión segura → confirmar existencia e integridad remotas → registrar éxito → aplicar retención. Si falla una etapa, conservar la última copia válida y avisar al responsable. No borrar localmente hasta confirmar la copia remota, ni aplicar retención a archivos de otros sistemas.

Parámetros de diseño (aún no implementados como integración): intervalo inicial 24 horas, número de diarias 7, semanales 4, ventana de restauración de ensayo 30 días, destino externo y huella de cifrado. Todos deberán poder configurarse fuera del código; aumentar retención según tamaño y cuota. Una restauración deberá partir del archivo recuperado del almacenamiento externo y usar la clave privada conservada por separado.

Objetivos iniciales: perder como máximo 24 horas de cambios si el ciclo diario funciona; el tiempo de recuperación se medirá en ensayos. Revisar diariamente última copia remota exitosa, espacio disponible y fallos. La ausencia de éxito en 24 horas exige intervención. Ensayar recuperación mensualmente y antes de cambios importantes.

Al preparar el despliegue se presentarán proveedores gratuitos y límites vigentes: cuota, transferencia, suspensión/inactividad, retención, automatización y recuperación de cuenta. No hay proveedor seleccionado. Ni Oracle Object Storage ni un SDK propietario serán requisitos de la aplicación.

**Condición de producción:** copia automática cifrada fuera de la VM operativa y al menos una restauración completa verificada desde ese destino. El ensayo local realizado no cumple por sí solo esta condición.

Para ensayos aislados, el script permite `--directory`, `--dbname`, `--host` y `--username`; no pasar contraseñas por la línea de comandos. Por defecto conserva la configuración peer local de producción. En Linux rechaza una carpeta de copias con acceso de grupo u otros usuarios.
