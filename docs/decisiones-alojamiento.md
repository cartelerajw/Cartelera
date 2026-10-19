# Decisiones pendientes de alojamiento

Actualización del 11/10/2026: región, dominio y proveedor externo de copias permanecen pendientes por instrucción del usuario. No seleccionar, crear ni configurar recursos. Estas decisiones no bloquean desarrollo local.

## Región para uso desde Montevideo

La [lista oficial de regiones Oracle](https://www.oracle.com/cloud/public-cloud-regions/) presenta São Paulo, Vinhedo, Santiago y Valparaíso como operativas. Son candidatas regionales, sin selección actual:

| Alternativa | Ventaja a evaluar | Limitación |
| --- | --- | --- |
| São Paulo / Vinhedo | Proximidad regional a Uruguay; comparar ambas | La cercanía no garantiza latencia ni capacidad A1 |
| Santiago / Valparaíso | Alternativas sudamericanas si Brasil no ofrece capacidad | Medir rutas/latencia desde Montevideo y comprobar elegibilidad |

Las ventajas de latencia son hipótesis, no mediciones. Antes de crear, comparar acceso desde Uruguay, posibilidad de elegir región principal, imagen Ubuntu ARM, cuotas y disponibilidad A1 en la cuenta. Que una región esté operativa no prueba inventario Always Free. Presentar alternativas y limitaciones al usuario antes de decidir; no elegir una región remota automáticamente.

## Dominio configurable y pruebas temporales

No hay dominio definitivo ni IP pública fijada. Django usa DJANGO_ALLOWED_HOSTS y DJANGO_CSRF_TRUSTED_ORIGINS. Nginx se genera desde CARTELERA_DOMAIN mediante deploy/render_nginx.py; las plantillas contienen un marcador, no un dominio operativo. El generador comprueba que host y origen HTTPS sean coherentes y no instala servicios.

Desarrollo continúa en localhost. HTTPS local puede probarse con certificado artificial; no publicarlo como certificado confiable. Para un ensayo público futuro, considerar un hostname temporal de [nip.io/sslip.io](https://nip.io/) que resuelve la IP incluida en el nombre y permite solicitar certificado individual con HTTP-01. No necesita adquirir dominio propio; revisar gratuidad y condiciones al elegir. No se configuró ni se solicitó certificado.

Limitaciones: depende del DNS de un tercero; cambia si cambia la IP; tiene límites de emisión de certificados y no admite certificados wildcard según su documentación. HTTPS requiere IP pública alcanzable, puerto 80 para validación y 443 para servicio; no da garantías de disponibilidad ni control de marca. Para producción conviene evaluar dominio controlado por la congregación. Al cambiar hostname, ajustar las tres variables, regenerar Nginx y emitir nuevo certificado; volver a probar sesiones/CSRF.

## Copias y preparación real de producción

Proveedor externo por decidir. Preparar diseño diario, cifrado antes de transferencia, retención configurable y ensayo mensual; no configurar integraciones. Ver [copias](copias-seguridad.md).

No declarar producción preparada hasta tener copia externa automática operativa y restauración completa verificada desde ese almacenamiento. El ensayo Linux local valida el procedimiento base, no el destino externo.
