# Camino a producción — requisitos pendientes

Se reutilizan [despliegue](../despliegue.md), [copias](../copias-seguridad.md), [decisiones de alojamiento](../decisiones-alojamiento.md) y [recuperación de cierre](../cierre-operativo/recuperacion.md). No se crearon recursos, cuentas externas, DNS, claves cloud, conexiones de respaldo ni despliegues.

Arquitectura prevista sin cambios: una VM Ubuntu, Nginx, Gunicorn, PostgreSQL local, systemd, React compilado y un origen HTTPS. Oracle Always Free es la preferencia, no una garantía de capacidad, disponibilidad permanente o costo USD 0. Región y dominio permanecen pendientes. Antes de recomendar configuración definitiva, verificar condiciones/cuotas actuales, capacidad A1, almacenamiento, red y recuperación de instancias inactivas; esa selección no se realizó aquí.

| Requisito | Estado / evidencia |
|---|---|
| Código consolidado | Cierre `136ed8b` preservado; nuevos materiales auxiliares con commits locales |
| Dependencias/ARM64 | Descarga y pruebas históricas del cierre; no ejecución ARM real ni infraestructura nueva |
| Información vigente | Diagnóstico actual hecho; correcciones/aprobaciones pendientes |
| Aceptación y UAT | Preparadas, sin aprobación operativa nueva |
| Privacidad | Política conservada; revisar contenido público y cuentas reales antes de cargar/publicar |
| Región, dominio, origen temporal | Sin elegir; HTTPS final obligatorio y variables de entorno, sin IP/dominio fijo en código |
| Proxy/firewall/servicios | Procedimiento existente; configuración efectiva/actualizaciones/logs seguros pendientes en destino autorizado |
| Secretos | Fuera de Git; rotación y custodios por definir para producción |
| Copia local/restauración | Evidencia histórica válida de 33 tablas ficticias; no se repitió con datos reales |
| Copia externa | **No operativa**; proveedor, credenciales y conexión pendientes de aprobación |

## Requisito externo obligatorio

Cada 24 horas: generar dump → comprobar catálogo/checksum → cifrar **antes** de transferir → enviar fuera de VM → verificar integridad/existencia remota → registrar éxito/alertar fallo → aplicar retención configurable. Diseño inicial: siete diarias, cuatro semanales, ensayo de restauración mensual, sujeto a tamaño/cuota y decisión posterior.

Conservar clave privada de descifrado y recuperación fuera de la VM, separada de la copia. No borrar la última copia válida ante fallos ni aplicar retención a archivos ajenos. Elegir destino por cuota, transferencia, inactividad, automatización, confidencialidad y recuperación de cuenta; no incorporar un SDK exclusivo Oracle al dominio.

La prueba pendiente debe partir del archivo **recuperado del almacenamiento externo**, descifrarlo, restaurar toda la base en un destino nuevo autorizado y verificar datos, migraciones, permisos y funciones. Medir duración y acordar pérdida/tiempo de recuperación aceptables. Copia de volumen o restauración local no sustituye esta prueba.

No habilitar servicio real hasta cerrar datos, aceptación, privacidad, HTTPS, mantenimiento y copia externa automática cifrada con restauración comprobada. No se contrataron servicios ni se aseguró una configuración gratuita concreta.
