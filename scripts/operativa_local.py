"""Arranque local explícito, sin migraciones, siembras ni creación de cuentas."""
import os
import sys
from pathlib import Path

root = Path(__file__).resolve().parent.parent
os.chdir(root)
sys.path[:0] = [str(root / 'scripts'), str(root / 'datos-locales/cierre-integral-20261118/dependencias'), str(root / 'backend')]
from dotenv import load_dotenv
load_dotenv(root / 'backend/.env', override=True)
os.environ['DJANGO_SETTINGS_MODULE'] = 'operativa_local_settings'
if len(sys.argv) != 2 or sys.argv[1] not in ('check', 'servir', 'estaticos'):
    raise SystemExit('Acción no permitida: check, servir o estaticos.')
import django
django.setup()
from django.db import connection, transaction
with transaction.atomic():
    with connection.cursor() as cursor:
        cursor.execute('SET TRANSACTION READ ONLY')
        cursor.execute("select current_database(),current_user,pg_get_userbyid(datdba),host(inet_server_addr()),inet_server_port() from pg_database where datname=current_database()")
        if cursor.fetchone() != ('cartelera', 'cartelera', 'cartelera', '127.0.0.1', 5432):
            raise SystemExit('Identidad de base operativa inesperada: detenido.')
from django.core.management import call_command
if sys.argv[1] == 'servir':
    call_command('runserver', '127.0.0.9:18009', use_reloader=False)
elif sys.argv[1] == 'estaticos':
    call_command('collectstatic', interactive=False, verbosity=0)
else:
    call_command('check')
