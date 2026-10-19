"""Copia privada local; ejecutar como postgres. Sin servicios externos."""
import argparse
import datetime
import hashlib
import os
from pathlib import Path
import subprocess


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument('--directory', type=Path, default=Path('/var/backups/cartelera'))
    parser.add_argument('--dbname', default='cartelera')
    parser.add_argument('--host', default='/var/run/postgresql')
    parser.add_argument('--username', default='postgres')
    args = parser.parse_args()
    os.umask(0o077)
    directory = args.directory.resolve()
    directory.mkdir(mode=0o700, parents=True, exist_ok=True)
    if os.name != 'nt' and directory.stat().st_mode & 0o077:
        raise SystemExit('La carpeta de copias debe tener permisos 700.')
    stamp = datetime.datetime.now(datetime.timezone.utc).strftime('%Y%m%dT%H%M%S%fZ')
    target = directory / f'cartelera-{stamp}.dump'
    partial = target.with_suffix('.partial')
    subprocess.run(['pg_dump', f'--host={args.host}', f'--username={args.username}',
                    f'--dbname={args.dbname}', '--format=custom', '--no-owner',
                    '--no-acl', '--file', str(partial)], check=True)
    subprocess.run(['pg_restore', '--list', str(partial)], check=True,
                   stdout=subprocess.DEVNULL)
    partial.rename(target)
    with target.open('rb') as stream:
        digest = hashlib.file_digest(stream, 'sha256').hexdigest()
    target.with_suffix('.sha256').write_text(f'{digest}  {target.name}\n')
    print(target.name)


if __name__ == '__main__':
    main()
