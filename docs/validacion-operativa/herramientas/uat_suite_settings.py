"""Suite del producto en una base descartable distinta del estado UAT preservado."""
from config.settings import *  # noqa: F403

assert DATABASES['default']['NAME'] == 'cartelera_validacion_operativa'
assert DATABASES['default']['USER'] == 'cartelera_validacion'
assert DATABASES['default']['HOST'] == '127.0.0.1'
DATABASES['default']['NAME'] = 'test_cartelera_validacion_4b1'
DATABASES['default']['TEST'] = {'NAME': 'test_cartelera_validacion_4b1'}
ALLOWED_HOSTS = ['testserver', 'localhost', '127.0.0.1']
# Se prueba el middleware real del producto, sin banda/cache de la maqueta UAT.
