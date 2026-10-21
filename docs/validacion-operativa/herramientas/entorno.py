"""Operaciones explícitas y cerradas a la base ficticia. No ejecuta aceptación."""
import argparse
import json
import os
from pathlib import Path
import secrets
import subprocess
import sys

ROOT = Path(__file__).resolve().parents[3]
PRIVATE = ROOT / 'datos-locales' / 'validacion-operativa'
ENV = ROOT / 'datos-locales' / 'validacion-operativa.env'
DB = 'cartelera_validacion_operativa'
ROLE = 'cartelera_validacion'


def mantenimiento():
    import psycopg
    from dotenv import dotenv_values
    v = dotenv_values(ROOT / 'backend/.env')
    from psycopg.conninfo import conninfo_to_dict
    original = conninfo_to_dict(v['DATABASE_URL']) if v.get('DATABASE_URL') else {
        'dbname': v.get('POSTGRES_DB', 'cartelera'),
        'host': v.get('POSTGRES_HOST', '127.0.0.1'),
        'port': v.get('POSTGRES_PORT', '5432'),
    }
    assert original['dbname'] != DB, 'La configuración habitual no debe ser UAT'
    assert original['host'] in ('127.0.0.1', 'localhost')
    admin = dotenv_values(ROOT / 'backend/.env.postgres-admin')
    return psycopg.connect(dbname='postgres', host='127.0.0.1',
                          port=original.get('port', '5432'), user='postgres',
                          password=admin['POSTGRES_ADMIN_PASSWORD'],
                          connect_timeout=3, autocommit=True)


def configurar():
    from dotenv import load_dotenv
    assert ENV.is_file(), 'Falta configuración privada'
    load_dotenv(ENV, override=True)
    sys.path.insert(0, str(ROOT / 'backend'))
    os.environ['DJANGO_SETTINGS_MODULE'] = 'uat_settings'
    import django
    django.setup()
    from django.db import connection
    with connection.cursor() as c:
        c.execute('SELECT current_database(),current_user')
        assert c.fetchone() == (DB, ROLE), 'AISLAMIENTO INCORRECTO'
    print('AISLAMIENTO CONFIRMADO:', DB, ROLE)


def crear():
    assert not ENV.exists() and not PRIVATE.exists(), 'Revisar preparación existente'
    from psycopg import sql
    with mantenimiento() as c:
        assert c.info.dbname == 'postgres'
        assert not c.execute('SELECT 1 FROM pg_database WHERE datname=%s', (DB,)).fetchone()
        assert not c.execute('SELECT 1 FROM pg_roles WHERE rolname=%s', (ROLE,)).fetchone()
        print('PREVIO: mantenimiento postgres; nombres libres; destino distinto del operativo')
        password = secrets.token_urlsafe(36)
        c.execute(sql.SQL('CREATE ROLE {} LOGIN NOSUPERUSER NOCREATEDB NOCREATEROLE PASSWORD {}').format(sql.Identifier(ROLE), sql.Literal(password)))
        c.execute(sql.SQL('CREATE DATABASE {} OWNER {}').format(sql.Identifier(DB), sql.Identifier(ROLE)))
    PRIVATE.mkdir(parents=True)
    values = {'CARTELERA_UAT':'4A','DATABASE_URL':'','POSTGRES_DB':DB,'POSTGRES_USER':ROLE,
              'POSTGRES_PASSWORD':password,'POSTGRES_HOST':'127.0.0.1','POSTGRES_PORT':'5432',
              'POSTGRES_SSLMODE':'prefer','DJANGO_SECRET_KEY':secrets.token_urlsafe(48),
              'DJANGO_DEBUG':'True','DJANGO_ALLOWED_HOSTS':'127.0.0.2',
              'DJANGO_CSRF_TRUSTED_ORIGINS':'http://127.0.0.2:18001',
              'DJANGO_SSL_REDIRECT':'False','DJANGO_TRUST_PROXY':'False','DJANGO_HSTS_SECONDS':'0',
              'DJANGO_HSTS_INCLUDE_SUBDOMAINS':'False'}
    ENV.write_text(''.join(f'{k}={v}\n' for k,v in values.items()), encoding='utf-8')
    configurar()
    from django.core.management import call_command
    call_command('migrate', interactive=False, verbosity=0)
    call_command('configurar_permisos')
    from fixtures import sembrar
    sembrar(PRIVATE)


def limpiar(confirmacion):
    assert confirmacion == DB, 'Requiere identificador exacto --confirmar'
    from psycopg import sql
    with mantenimiento() as c:
        row = c.execute('SELECT pg_get_userbyid(datdba) FROM pg_database WHERE datname=%s', (DB,)).fetchone()
        assert row == (ROLE,), 'Propietario inesperado: no borrar'
        flags = c.execute('SELECT rolsuper,rolcreatedb,rolcreaterole FROM pg_roles WHERE rolname=%s',(ROLE,)).fetchone()
        assert flags == (False,False,False)
        assert not c.execute('SELECT 1 FROM pg_stat_activity WHERE datname=%s', (DB,)).fetchone(), 'Detener conexiones UAT primero'
        c.execute(sql.SQL('DROP DATABASE {}').format(sql.Identifier(DB)))
        c.execute(sql.SQL('DROP ROLE {}').format(sql.Identifier(ROLE)))
    print('Base y rol ficticios eliminados; archivos privados conservados para revisión manual')


if __name__ == '__main__':
    p=argparse.ArgumentParser()
    p.add_argument('accion', choices=['crear','verificar','servir','limpiar','restablecer'])
    p.add_argument('--confirmar')
    a=p.parse_args()
    if a.accion == 'crear': crear()
    elif a.accion == 'limpiar': limpiar(a.confirmar)
    else:
        configurar()
        if a.accion == 'restablecer':
            assert a.confirmar == DB, 'Requiere identificador exacto --confirmar'
            from django.core.management import call_command
            call_command('flush', interactive=False, verbosity=0)
            call_command('configurar_permisos')
            from fixtures import sembrar
            sembrar(PRIVATE)
        elif a.accion == 'verificar':
            from comprobaciones import verificar
            verificar(PRIVATE)
        else:
            from django.core.management import call_command
            call_command('runserver','127.0.0.2:18001',use_reloader=False)
