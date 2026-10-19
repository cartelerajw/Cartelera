"""Carga un env privado para comandos; no ejecuta su contenido como shell."""
import argparse
import os
import subprocess
import sys
from dotenv import load_dotenv


def main():
    parser = argparse.ArgumentParser()
    parser.add_argument('environment_file')
    parser.add_argument('command', nargs=argparse.REMAINDER)
    args = parser.parse_args()
    if not args.command:
        parser.error('Falta el comando.')
    if not os.path.isfile(args.environment_file):
        parser.error('No existe el archivo privado de configuración.')
    load_dotenv(args.environment_file, override=True)
    command = args.command
    if command[0] == 'python':
        command[0] = sys.executable
    raise SystemExit(subprocess.call(command))


if __name__ == '__main__':
    main()
