"""Configuración exclusiva del ensayo local; nunca usar en producción."""
import os
from config.settings import *  # noqa: F403

assert os.environ.get('CARTELERA_UAT') == '4A', 'Falta autorización de entorno UAT'
assert not os.environ.get('DATABASE_URL'), 'DATABASE_URL debe estar vacía'
assert DATABASES['default']['NAME'] == 'cartelera_validacion_operativa'
assert DATABASES['default']['USER'] == 'cartelera_validacion'
assert DATABASES['default']['HOST'] == '127.0.0.1'
assert DEBUG and ALLOWED_HOSTS == ['127.0.0.2']
EMAIL_BACKEND = 'django.core.mail.backends.dummy.EmailBackend'
SESSION_COOKIE_NAME = 'cartelera_uat_session'
CSRF_COOKIE_NAME = 'csrftoken'
SESSION_COOKIE_DOMAIN = None
CSRF_COOKIE_DOMAIN = None
MIDDLEWARE = ['uat_settings.ValidacionLocal'] + MIDDLEWARE


class ValidacionLocal:
    def __init__(self, get_response):
        self.get_response = get_response

    def __call__(self, request):
        from django.http import HttpResponseForbidden
        if request.META.get('REMOTE_ADDR') not in ('127.0.0.1', '127.0.0.2', '::1'):
            return HttpResponseForbidden('Validación exclusivamente local')
        response = self.get_response(request)
        if not response.streaming and 'text/html' in response.get('Content-Type', ''):
            banner = ('<aside role="note" aria-label="Entorno ficticio" '
                      'style="background:#ffeb99;color:#111;padding:12px;text-align:center;'
                      'font:700 16px sans-serif">ENTORNO DE VALIDACIÓN — DATOS FICTICIOS</aside>')
            import re
            body = response.content.decode(response.charset)
            body = re.sub(r'(<body[^>]*>)', lambda m: m[0] + banner, body, count=1)
            response.content = body.encode(response.charset)
            if 'Content-Length' in response:
                response['Content-Length'] = len(response.content)
        response['Cache-Control'] = 'no-store'
        return response
