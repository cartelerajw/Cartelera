"""Comparación de solo lectura de UAT; no autentica, restaura ni modifica datos."""
from collections import Counter
from datetime import date, datetime, time, timezone
import hashlib
import re
import subprocess


SHA_SEMILLA = '171d9171c941e6c448fc5da84c1565ad9cc5e554621dd793b74cc5d49141da69'


def valor_comparable(valor, tipo):
    # COPY distingue NULL (\N) de una cadena literal escapada (\\N).
    if valor == r'\N':
        return ('null',)
    if tipo == 'timestamp with time zone':
        instante = datetime.fromisoformat(valor)
        if instante.utcoffset() is None:
            raise ValueError('Timestamp con zona sin desplazamiento explícito')
        return ('instante', instante.astimezone(timezone.utc).isoformat(timespec='microseconds'))
    if tipo == 'timestamp without time zone':
        local = datetime.fromisoformat(valor)
        if local.tzinfo is not None:
            raise ValueError('Timestamp sin zona recibió desplazamiento')
        return ('fecha_hora_local', local.isoformat(timespec='microseconds'))
    if tipo == 'date':
        return ('fecha', date.fromisoformat(valor).isoformat())
    if tipo == 'time without time zone':
        local = time.fromisoformat(valor)
        if local.tzinfo is not None:
            raise ValueError('Hora sin zona recibió desplazamiento')
        return ('hora_local', local.isoformat(timespec='microseconds'))
    # Ninguna columna de autenticación o permisos se excluye.
    return ('literal', valor)


def filas_comparables(filas, tipos):
    resultado = Counter()
    for fila in filas:
        if len(fila) != len(tipos):
            raise ValueError('Cantidad de columnas inesperada')
        resultado[tuple(valor_comparable(v, t) for v, t in zip(fila, tipos))] += 1
    return resultado


def verificar(connection, archivo):
    """Exige transacción read-only y destino literal antes de leer contenido."""
    from psycopg import sql

    with connection.cursor() as c:
        c.execute('SHOW transaction_read_only')
        assert c.fetchone() == ('on',), 'Se requiere conexión de solo lectura'
        c.execute('SELECT current_database(),current_user,pg_get_userbyid(datdba) '
                  'FROM pg_database WHERE datname=current_database()')
        assert c.fetchone() == ('cartelera_validacion_operativa', 'cartelera_validacion',
                                'cartelera_validacion'), 'Identidad UAT incorrecta'
    assert hashlib.sha256(archivo.read_bytes()).hexdigest() == SHA_SEMILLA, 'Semilla alterada'
    # pg_restore solo extrae SQL a memoria: no se le pasa destino ni conexión.
    texto = subprocess.run(
        ['C:/Program Files/PostgreSQL/16/bin/pg_restore.exe', '--data-only', '--file=-', str(archivo)],
        capture_output=True, check=True,
    ).stdout.decode('utf-8')
    bloques = re.findall(r'COPY public\.(\w+) \(([^\n]+)\) FROM stdin;\r?\n(.*?)^\\\.\r?$',
                         texto, re.M | re.S)
    assert len(bloques) == 33 and len({b[0] for b in bloques}) == 33, 'Referencia incompleta'
    with connection.cursor() as c:
        c.execute("SELECT tablename FROM pg_tables WHERE schemaname='public'")
        assert {r[0] for r in c.fetchall()} == {b[0] for b in bloques}, 'Tablas distintas'
        c.execute("SET TIME ZONE 'UTC'")
        c.execute('SET DateStyle TO ISO')
        c.execute('SET extra_float_digits=3')
    verificadas = []
    for tabla, columnas, cuerpo in bloques:
        nombres = [x.strip().strip('"') for x in columnas.split(',')]
        with connection.cursor() as c:
            c.execute("SELECT column_name,data_type FROM information_schema.columns "
                      "WHERE table_schema='public' AND table_name=%s", [tabla])
            tipos = dict(c.fetchall())
            assert set(tipos) == set(nombres), 'Columnas distintas en ' + tabla
            query = sql.SQL('COPY public.{} ({}) TO STDOUT').format(
                sql.Identifier(tabla), sql.SQL(',').join(map(sql.Identifier, nombres)))
            with c.cursor.copy(query) as copia:
                actual = b''.join(bytes(b) for b in copia).decode('utf-8')
        referencia = [r.split('\t') for r in cuerpo.splitlines()]
        filas = [r.split('\t') for r in actual.splitlines()]
        tipos_ordenados = [tipos[n] for n in nombres]
        assert filas_comparables(referencia, tipos_ordenados) == filas_comparables(filas, tipos_ordenados), \
            'Diferencia real de contenido en ' + tabla
        verificadas.append(tabla)
    negocio = [t for t in verificadas if t.startswith(
        ('congregacion_', 'reuniones_', 'predicacion_', 'organizacion_'))]
    assert len(negocio) == 23
    return {'tablas_coincidentes': len(verificadas), 'tablas_negocio_coincidentes': len(negocio),
            'cuentas_y_permisos': 'Sin diferencias', 'diferencias_inexplicadas': 0}
