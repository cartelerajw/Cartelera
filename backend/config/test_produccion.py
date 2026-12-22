import os
import re
import subprocess
import sys
from pathlib import Path
from tempfile import TemporaryDirectory
from django.conf import settings
from django.test import SimpleTestCase, override_settings


@override_settings(
    DEBUG=False,
    SECURE_SSL_REDIRECT=True,
    SECURE_PROXY_SSL_HEADER=("HTTP_X_FORWARDED_PROTO", "https"),
    SECURE_HSTS_SECONDS=3600,
)
class ProduccionHTTPTests(SimpleTestCase):
    def test_alias_mapa_sirve_el_mismo_compilado_sin_redireccion(self):
        with TemporaryDirectory() as directory:
            (Path(directory) / "index.html").write_text("shell-cartelera", encoding="utf-8")
            with override_settings(FRONTEND_DIST=Path(directory)):
                for ruta in ("/territorios/mapa.html", "/territorios/index.html", "/territorios/"):
                    r = self.client.get(ruta, {"territorio": "FICTICIO-01", "next": "https://example.invalid"}, secure=True)
                    self.assertContains(r, "shell-cartelera")
                    self.assertNotIn("Location", r)
                    self.assertEqual(r.wsgi_request.GET["territorio"], "FICTICIO-01")
                self.assertEqual(self.client.post("/territorios/mapa.html", secure=True).status_code, 405)

    def test_compilado_actualizado_no_conserva_hashes_anteriores(self):
        with TemporaryDirectory() as directory:
            path = Path(directory) / "index.html"
            with override_settings(FRONTEND_DIST=Path(directory)):
                path.write_text("compilado-anterior", encoding="utf-8")
                self.assertContains(self.client.get("/", secure=True), "compilado-anterior")
                path.write_text("compilado-nuevo", encoding="utf-8")
                response = self.client.get("/", secure=True)
                self.assertContains(response, "compilado-nuevo")
                self.assertNotContains(response, "compilado-anterior")

    def test_redirige_http_y_respeta_https_del_proxy(self):
        response = self.client.get("/")
        self.assertEqual(response.status_code, 301)
        self.assertTrue(response["Location"].startswith("https://"))
        response = self.client.get("/", HTTP_X_FORWARDED_PROTO="https")
        self.assertEqual(response.status_code, 200)
        self.assertEqual(response["Cache-Control"], "no-cache")
        self.assertIn("max-age=3600", response["Strict-Transport-Security"])

    def test_estaticos_requieren_nginx_en_produccion(self):
        self.assertEqual(self.client.get('/cuenta/ingresar/', secure=True).status_code, 200)
        self.assertEqual(self.client.get('/assets/inexistente.js', secure=True).status_code, 404)
    @override_settings(SESSION_COOKIE_SECURE=True, CSRF_COOKIE_SECURE=True)
    def test_login_produccion_entrega_csrf_seguro(self):
        response = self.client.get("/cuenta/ingresar/", secure=True)
        self.assertTrue(response.cookies["csrftoken"]["secure"])
        self.assertEqual(response.status_code, 200)


class VariablesProduccionTests(SimpleTestCase):
    def test_nginx_limite_acotado_a_guia_y_error_json(self):
        # Verificación estática: no reemplaza nginx -t y multipart real en Linux.
        contenido = (settings.BASE_DIR.parent / "deploy/nginx.conf").read_text(encoding="utf-8")
        ruta = re.search(r"location = /api/editores/reuniones/guia/ \{(.*?)\n    \}", contenido, re.S).group(1)
        self.assertIn("client_max_body_size 12m;", ruta)
        self.assertIn("error_page 413 = @guia_demasiado_grande;", ruta)
        self.assertIn("proxy_set_header X-Forwarded-Proto $scheme;", ruta)
        self.assertEqual(contenido.count("client_max_body_size 12m;"), 1)
        self.assertIn("client_max_body_size 2m;", contenido)
        self.assertIn("default_type application/json;", contenido)
        self.assertIn("return 413", contenido)

    def run_settings(self, additions, code):
        env = dict(os.environ)
        for key in (
            "DATABASE_URL",
            "DJANGO_CSRF_TRUSTED_ORIGINS",
            "DJANGO_TRUST_PROXY",
            "DJANGO_HSTS_SECONDS",
            "CARTELERA_SEDES",
            "CARTELERA_DB_ESPERADA",
        ):
            env.pop(key, None)
        env.update(
            {
                "DJANGO_DEBUG": "False",
                "DJANGO_SECRET_KEY": "clave-artificial-solo-para-test-" * 3,
                "DJANGO_ALLOWED_HOSTS": "app.example.com",
                **additions,
            }
        )
        return subprocess.run(
            [sys.executable, "-c", code],
            cwd=settings.BASE_DIR,
            env=env,
            text=True,
            capture_output=True,
        )

    def test_url_postgresql_y_hostname_sin_imprimir_credenciales(self):
        code = "import config.settings as s; d=s.DATABASES['default']; assert d['ENGINE']=='django.db.backends.postgresql'; assert d['PASSWORD']=='p@ss/word'; assert d['NAME']=='cartelera'; assert d['OPTIONS']['sslmode']=='require'; assert 'app.example.com' in s.ALLOWED_HOSTS; assert 'https://app.example.com' in s.CSRF_TRUSTED_ORIGINS; assert s.SECURE_PROXY_SSL_HEADER==('HTTP_X_FORWARDED_PROTO','https'); print('correcto')"
        result = self.run_settings(
            {
                "DATABASE_URL": "postgresql://usuario:p%40ss%2Fword@localhost:5432/cartelera?sslmode=require",
                "DJANGO_CSRF_TRUSTED_ORIGINS": "https://app.example.com",
                "DJANGO_TRUST_PROXY": "True",
            },
            code,
        )
        self.assertEqual(result.returncode, 0, result.stderr)
        self.assertEqual(result.stdout.strip(), "correcto")

    def test_modo_compartido_exige_destino_y_cookies_por_host(self):
        variables = {
            "DATABASE_URL": "postgresql://prueba@localhost:5432/ensayo",
            "DJANGO_ALLOWED_HOSTS": "sur.test,norte.test",
            "DJANGO_CSRF_TRUSTED_ORIGINS": "https://sur.test,https://norte.test",
            "CARTELERA_SEDES": '{"sur.test":{"esquema":"public"},"norte.test":{"esquema":"sede_norte","nombre":"Norte"}}',
        }
        code = """
import config.settings as s
assert len(s.CARTELERA_SEDES) == 2
assert not s.CSRF_TRUSTED_ORIGINS
assert s.CSRF_COOKIE_NAME == "__Host-csrftoken" and s.CSRF_COOKIE_SECURE
assert s.SESSION_COOKIE_NAME == "__Host-sessionid" and s.SESSION_COOKIE_SECURE
"""
        variables["CARTELERA_DB_ESPERADA"] = "localhost:5432/distinta"
        self.assertIn("CARTELERA_DB_ESPERADA", self.run_settings(variables, code).stderr)
        variables["CARTELERA_DB_ESPERADA"] = "localhost:5432/ensayo"
        resultado = self.run_settings(variables, code)
        self.assertEqual(resultado.returncode, 0, resultado.stderr)

    def test_mapa_real_admite_solo_su_endpoint_y_pool(self):
        variables = {
            "CARTELERA_SEDES": "@real", "VERCEL_ENV": "production",
            "CARTELERA_DB_ESPERADA": "ep-ficticio.region.neon.tech:5432/neondb",
        }
        for endpoint in ("ep-ficticio", "ep-ficticio-pooler", "ep-distinto-pooler"):
            variables["DATABASE_URL"] = f"postgresql://prueba@{endpoint}.region.neon.tech/neondb?sslmode=require"
            r = self.run_settings(variables, """
import config.vercel_settings as s
assert set(s.CARTELERA_SEDES) == set(s.ALLOWED_HOSTS)
assert any(x.prueba for x in s.CARTELERA_SEDES.values())
""")
            if endpoint.startswith("ep-distinto"):
                self.assertIn("CARTELERA_DB_ESPERADA", r.stderr)
            else:
                self.assertEqual(r.returncode, 0, r.stderr)

    def test_rechaza_otro_motor_y_url_invalida_sin_secretos(self):
        for value in (
            "sqlite:///datos.sqlite",
            "postgresql://usuario:SECRETO_ARTIFICIAL@host:invalido/base",
        ):
            code = "from django.core.exceptions import ImproperlyConfigured\ntry:\n import config.settings\nexcept ImproperlyConfigured as e:\n print(str(e))\nelse:\n raise SystemExit(1)"
            result = self.run_settings({"DATABASE_URL": value}, code)
            self.assertEqual(result.returncode, 0)
            self.assertNotIn("SECRETO_ARTIFICIAL", result.stdout + result.stderr)

