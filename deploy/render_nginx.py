"""Genera Nginx con un dominio del entorno; no instala ni recarga servicios."""
import argparse
import os
from pathlib import Path
import re


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument('--bootstrap', action='store_true')
    args = parser.parse_args()
    domain = os.environ.get('CARTELERA_DOMAIN', '').strip().lower()
    labels = domain.split('.')
    if len(domain) > 253 or len(labels) < 2 or not all(
        re.fullmatch(r'[a-z0-9](?:[a-z0-9-]{0,61}[a-z0-9])?', label)
        for label in labels
    ):
        raise SystemExit('Define CARTELERA_DOMAIN como hostname DNS válido, sin esquema ni puerto.')
    hosts = os.environ.get('DJANGO_ALLOWED_HOSTS', '').split(',')
    origins = os.environ.get('DJANGO_CSRF_TRUSTED_ORIGINS', '').split(',')
    if domain not in [host.strip() for host in hosts] or f'https://{domain}' not in [origin.strip() for origin in origins]:
        raise SystemExit('El dominio debe coincidir con ALLOWED_HOSTS y el origen HTTPS de CSRF.')
    name = 'nginx-bootstrap.conf' if args.bootstrap else 'nginx.conf'
    template = Path(__file__).with_name(name).read_text(encoding='utf-8')
    print(template.replace('${CARTELERA_DOMAIN}', domain), end='')


if __name__ == '__main__':
    main()
