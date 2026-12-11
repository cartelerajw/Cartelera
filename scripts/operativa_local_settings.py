
"""Revisión controlada con datos reales. No es configuración de producción."""

from config.settings import *

assert (
    DATABASES['default']['NAME'],
    DATABASES['default']['USER'],
    DATABASES['default']['HOST'],
    str(DATABASES['default']['PORT'])
) == ('cartelera', 'cartelera', '127.0.0.1', '5432')

DEBUG = False

ALLOWED_HOSTS = [
    'localhost',
    '127.0.0.9',
    '127.0.0.1',
    '4sn74d41-18009.brs.devtunnels.ms',
]

CSRF_TRUSTED_ORIGINS = [
    'http://localhost:18009',
    'http://127.0.0.9:18009',
    'http://127.0.0.1:18009',
    'https://4sn74d41-18009.brs.devtunnels.ms',
]

SECURE_SSL_REDIRECT = False
SECURE_PROXY_SSL_HEADER = None
SECURE_HSTS_SECONDS = 0

SESSION_COOKIE_SECURE = False
CSRF_COOKIE_SECURE = False

SESSION_COOKIE_NAME = 'cartelera_operativa_local_session'

# La interfaz existente lee csrftoken.
CSRF_COOKIE_NAME = 'csrftoken'

SESSION_COOKIE_DOMAIN = None
CSRF_COOKIE_DOMAIN = None

FRONTEND_DIST = BASE_DIR.parent / 'datos-locales/ejecucion-operativa/dist'
STATIC_ROOT = BASE_DIR.parent / 'datos-locales/ejecucion-operativa/static'

EMAIL_BACKEND = 'django.core.mail.backends.dummy.EmailBackend'
ROOT_URLCONF = 'operativa_local_urls'


class SoloLocal:
    def __init__(self, get_response):
        self.get_response = get_response

    def __call__(self, request):
        from django.http import HttpResponseForbidden

        ips_permitidas = (
            '127.0.0.1',
            '127.0.0.9',
            '::1',
        )

        hosts_permitidos = (
            'localhost',
            'localhost:18009',
            '127.0.0.9:18009',
            '127.0.0.1:18009',
            '4sn74d41-18009.brs.devtunnels.ms',
            '4sn74d41-18009.brs.devtunnels.ms:443',
        )

        # Diagnóstico temporal del túnel.
        print(
            f"[ACCESO] IP={request.META.get('REMOTE_ADDR')!r} "
            f"HOST={request.META.get('HTTP_HOST')!r} "
            f"PROTO={request.META.get('HTTP_X_FORWARDED_PROTO')!r}",
            flush=True
        )

        if (
            request.META.get('REMOTE_ADDR') not in ips_permitidas
            or request.get_host().lower() not in hosts_permitidos
        ):
            return HttpResponseForbidden('Acceso no autorizado.')

        response = self.get_response(request)

        if not response.streaming and 'text/html' in response.get('Content-Type', ''):
            response.content = response.content.replace(
                b'<body>',
                b'<body><aside role="note" style="background:#ffe0b2;color:#111;padding:10px;text-align:center">DATOS REALES - REVISION LOCAL - LOS CAMBIOS SE GUARDAN EN LA BASE OPERATIVA</aside>'
            )

            if 'Content-Length' in response:
                response['Content-Length'] = len(response.content)

        response['Cache-Control'] = 'no-store'

        return response


MIDDLEWARE = ['operativa_local_settings.SoloLocal'] + MIDDLEWARE
