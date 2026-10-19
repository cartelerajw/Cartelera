# Preparación de producción: comprobaciones del 11/10/2026

Sin recursos Oracle ni despliegue. No se importaron datos operativos.

- PostgreSQL Windows: **55/55 pruebas Django aprobadas**, incluida redirección HTTPS, confianza explícita en proxy, CSRF Secure y rechazo de URLs de base inválidas sin exponer secretos.
- `collectstatic`: 165 archivos disponibles y 121 procesados con manifest Django.
- TypeScript y Vite: compilación aprobada.
- `check --deploy`, DEBUG=False: sin errores; avisos W005 y W021 por includeSubDomains/preload desactivados deliberadamente hasta conocer dominio.
- Scripts Python compilados y cargador privado de variables probado sin imprimir valores.
- Linux Ubuntu 24.04 local, Python 3.12.3 x86_64: Gunicorn 26.2.0 ejecutado en localhost. Unidades systemd verificadas con ruta del intérprete adaptada al entorno de prueba; no se instalaron servicios.
- Nginx 1.24.0 extraído de paquete Ubuntu, sin instalar servicio: configuración válida con rutas/puertos locales y certificado artificial. HTTPS localhost: `/`, `/panel/`, `/cuenta/ingresar/` y CSS Admin respondieron 200; `/api/mi-ficha/` anónimo, 403. HTML entregó no-cache, HSTS y nosniff. Nginx temporal se detuvo al terminar.
- Descarga binaria completa de requirements-production para Python 3.12/Linux aarch64 aprobada: incluye psycopg-binary, Pillow y charset-normalizer. No se ejecutaron los wheels ARM en hardware real.

La prueba HTTPS local usó un certificado autofirmado y curl con validación desactivada exclusivamente para ese certificado artificial. Producción debe usar certificado público válido sin omitir validación.

No se verificaron todavía: capacidad de la cuenta OCI, cuotas efectivas, ejecución ARM, firewall externo, DNS/Let's Encrypt, renovación pública, timer ni retirada/restauración desde almacenamiento externo.

## Ampliación: PostgreSQL y recuperación en Ubuntu local

- PostgreSQL 16.15 extraído de paquetes Ubuntu, sin instalar servicios. Cluster artificial temporal, solo socket Unix privado y sin escucha TCP; proceso sin privilegios.
- Migraciones Django y **55/55 pruebas aprobadas también en Linux/Python 3.12**, incluidas sesiones, permisos y CSRF.
- Script backup.py probado con base artificial; checksum comprobado, cifrado y descifrado GPG con claves exclusivas de ensayo, restauración en base nueva y comparación exacta de recuentos de **31 tablas** (30 de aplicación y una tabla artificial).
- Migraciones sin pendientes en la base restaurada. Cluster y claves retirados al terminar. PostgreSQL Windows y su cuenta Administrador no se modificaron.

El ensayo usó un rol de cluster aislado para autenticación peer. No sustituye la prueba del servicio systemd como usuario postgres en el servidor final, ni un respaldo externo operativo.

Artefactos de verificación quedan en datos-locales ignorado por Git; no son requisitos del despliegue. Ver [procedimiento](despliegue.md) y [copias](copias-seguridad.md).

## Continuación — 12/10/2026

Se repitió la restauración aislada y se probó el flujo HTTP completo contra esa base mediante Nginx y Gunicorn: sesión anónima, login, Admin, cookies Secure, POST sin CSRF rechazado, origen ajeno rechazado, POST válido guardado en PostgreSQL, lectura posterior, logout y acceso protegido nuevamente rechazado. Esta vez el cliente HTTPS confió explícitamente en el certificado artificial local con SAN localhost; no desactivó la validación TLS.

Procesos Nginx/Gunicorn, cluster PostgreSQL y claves GPG de ensayo retirados. No se modificó la base Windows. Sigue pendiente comprobar el servicio systemd y permisos del usuario final en la VM ARM, así como respaldo externo y certificado público.

El generador Nginx toma CARTELERA_DOMAIN del entorno y comprueba coherencia con hosts/origen CSRF. Se verificó generación bootstrap/final, rechazo de dominio inválido y origen HTTP incoherente, y sintaxis Nginx de la configuración generada. No instala ni recarga servicios.
