# API mínima — Etapa 2

Las rutas terminan en /. Django REST Framework devuelve JSON. La autenticación de API usa exclusivamente SessionAuthentication. La comprobación pública de estado no autentica: puede informar una caída de PostgreSQL sin intentar leer una sesión de esa misma base.

## Endpoints

| Método y ruta | Acceso | Resultado |
|---|---|---|
| GET /api/estado/ | Público | Comprueba Django y ejecuta SELECT 1 en PostgreSQL. HTTP 200 si responde; 503 si la base falla. |
| GET /api/sesion/ | Público | Estado de la sesión actual y cookie CSRF. No crea usuarios. |
| GET /api/comprobacion/ | Personal administrativo (is_staff) | Comprueba el acceso y devuelve la fecha de la última escritura de comprobación, si existe. |
| POST /api/comprobacion/ | Personal administrativo + CSRF | Guarda una fecha en su sesión PostgreSQL. No modifica datos de la congregación. |

El 503 de estado no significa que React o Django hayan fallado: el cuerpo identifica que PostgreSQL no respondió. No se devuelve el detalle interno de la conexión.

Ejemplo de sesión anónima:

```json
{"autenticado": false, "usuario": null}
```

La respuesta autenticada devuelve únicamente nombre de usuario y condición is_staff; nunca contraseñas ni datos de otras personas.

## Acceso estándar de Django

| Método y ruta | Función |
|---|---|
| GET /cuenta/ingresar/ | Formulario servido por LoginView. |
| POST /cuenta/ingresar/ | Login estándar, protegido por CSRF incluso siendo anónimo. |
| POST /cuenta/salir/ | LogoutView, invalidación de la sesión y redirección al inicio. |
| /admin/ | Django Admin; exige usuario activo y acceso administrativo. |

Un GET al logout devuelve 405. No hay JWT, endpoint de emisión de tokens, registro público ni almacenamiento de credenciales en el navegador.

## Sesión y CSRF

- La sesión se almacena en PostgreSQL; sessionid es una cookie HttpOnly y SameSite=Lax.
- En producción, sessionid y csrftoken usan Secure. En desarrollo HTTP requieren DEBUG=True.
- /api/sesion/ garantiza la cookie csrftoken.
- El cliente lee la cookie CSRF para su formulario de logout y el encabezado X-CSRFToken del POST de comprobación.
- La cookie CSRF puede leerse desde JavaScript; la cookie de sesión no.
- Login, logout y escrituras se protegen con los mecanismos estándar de Django/DRF.
- Después de iniciar sesión, usar el token actual: Django lo rota.
- Vite conserva Host/Origin y se permiten explícitamente los orígenes locales de desarrollo.

DRF con sesiones devuelve 403 tanto para falta de sesión como para falta de permisos o error CSRF. El frontend muestra un mensaje general; las pruebas distinguen las causas.

Los permisos globales de API son IsAuthenticated. Solo estado y sesión declaran AllowAny; comprobación exige IsAdminUser. No se utiliza la visibilidad de botones React como autorización.

Fuentes técnicas: [sesiones en DRF](https://www.django-rest-framework.org/api-guide/authentication/#sessionauthentication), [autenticación estándar de Django](https://docs.djangoproject.com/en/5.2/topics/auth/default/) y [CSRF](https://docs.djangoproject.com/en/5.2/howto/csrf/).

