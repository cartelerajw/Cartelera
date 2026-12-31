import { lazy, Suspense, useEffect, useState } from "react";
import { consultarSesion, leerTokenCsrf } from "../lib/api";
import type { Sesion } from "../lib/api";
import { configurarCartelera, esDemostracionPages, obtener, perfil, secciones } from "../lib/cartelera";
import type { Permisos, Seccion } from "../lib/cartelera";
import { Sistema } from "../components/Sistema";
import { Consulta } from "../components/Consulta";
import { Panel } from "../components/Panel";
import { Portada } from "../components/Portada";
import { IconoCabecera, NavegacionCabecera } from "../components/NavegacionCabecera";
import { antesDeNavegar } from "../lib/useCambiosPendientes";
const Accesos = lazy(() => import("../components/Accesos"));
const HistorialCambios = lazy(() => import("../components/HistorialCambios").then(m => ({ default: m.HistorialCambios })));

function leerPreferencia(clave: string) {
  try {
    return localStorage.getItem(clave);
  } catch {
    return null;
  }
}

function guardarPreferencia(clave: string, valor: string) {
  try {
    localStorage.setItem(clave, valor);
  } catch {
    // Si el navegador bloquea el almacenamiento o falta espacio, React conserva la opción en memoria.
  }
}

function seccionActual(): Seccion {
  const value = window.location.hash.slice(1).split("?")[0];
  if (
    value === "inicio" ||
    value === "sistema" ||
    value === "panel" ||
    secciones.some((s) => s.id === value)
  )
    return value as Seccion;
  const antiguas: Record<string, Seccion> = {
    "predicacion.html": "predicacion",
    "vida-y-ministerio.html": "entre-semana",
    "reunion-publica.html": "reunion-publica",
    "limpieza.html": "limpieza",
    "publicadores.html": "grupos",
    "precursores.html": "precursores",
    "responsabilidades.html": "responsabilidades",
    "conductores.html": "conductores",
    "exhibidores.html": "exhibidores",
    "datos-publicadores.html": "mi-ficha",
  };
  const archivo = window.location.pathname.split("/").pop() || "";
  if (window.location.pathname === "/panel" || window.location.pathname.startsWith("/panel/")) return "panel";
  return window.location.pathname.startsWith("/territorios/")
    ? "territorios"
    : antiguas[archivo] || "inicio";
}
export function App() {
  const [seccion, setSeccion] = useState<Seccion>(seccionActual);
  const [sesion, setSesion] = useState<Sesion | null>(null);
  const [permisos, setPermisos] = useState<Permisos | null>(null);
  const [errorSesion, setErrorSesion] = useState("");
  const [sesionCargada, setSesionCargada] = useState(esDemostracionPages);
  const [letraGrande, setLetraGrande] = useState(
    () => leerPreferencia("letraGrande") === "true",
  );
  const [contraste, setContraste] = useState(
    () => leerPreferencia("contraste") === "true",
  );
  const [temaOscuro, setTemaOscuro] = useState(
    () => leerPreferencia("cartelera-tema") === "oscuro",
  );
  useEffect(() => {
    const update = (event: HashChangeEvent) => {
      if (window.location.hash === "#contenido") {
        document.getElementById("contenido")?.focus();
        document.getElementById("contenido")?.scrollIntoView();
        return;
      }
      if (
        !window.dispatchEvent(new Event(antesDeNavegar, { cancelable: true }))
      ) {
        window.history.replaceState(window.history.state, "", event.oldURL);
        return;
      }
      setSeccion(seccionActual());
      window.scrollTo(0, 0);
      requestAnimationFrame(() =>
        document.getElementById("contenido")?.focus({ preventScroll: true }),
      );
    };
    window.addEventListener("hashchange", update);
    return () => window.removeEventListener("hashchange", update);
  }, []);
  useEffect(() => {
    if (esDemostracionPages) return;
    let activo = true;
    void consultarSesion()
      .then((s) => {
        if (!activo) return;
        configurarCartelera(s.cartelera);
        document.title = `Cartelera Digital · ${perfil.nombre}`;
        document.querySelector('meta[name="description"]')?.setAttribute(
          "content", `Cartelera Digital de la Congregación ${perfil.nombre}.`,
        );
        setSesion(s);
        if (s.autenticado)
          void obtener<Permisos>("/api/permisos/")
            .then((p) => {
              if (activo) setPermisos(p);
            })
            .catch(() => {
              if (activo)
                setErrorSesion("No se pudieron comprobar los permisos.");
            });
      })
      .catch(() => {
        if (activo)
          setErrorSesion(
            "No se pudo cargar la cartelera. Comprueba la conexión y vuelve a intentar.",
          );
      })
      .finally(() => {
        if (activo) setSesionCargada(true);
      });
    return () => {
      activo = false;
    };
  }, []);
  useEffect(() => {
    guardarPreferencia("letraGrande", String(letraGrande));
    guardarPreferencia("contraste", String(contraste));
  }, [letraGrande, contraste]);
  useEffect(() => {
    const tema = temaOscuro ? "oscuro" : "claro";
    document.documentElement.dataset.tema = tema;
    guardarPreferencia("cartelera-tema", tema);
  }, [temaOscuro]);
  useEffect(() => {
    document.documentElement.classList.toggle("letra-grande", letraGrande);
    document.documentElement.classList.toggle("alto-contraste", contraste);
  }, [letraGrande, contraste]);
  if (!sesionCargada) return <p role="status">Cargando cartelera…</p>;
  if (!esDemostracionPages && !sesion) return (
    <main className="pagina">
      <p role="alert">{errorSesion}</p>
      <button onClick={() => window.location.reload()}>Reintentar</button>
    </main>
  );
  const mapa = seccion === "territorios";
  const parametros = new URLSearchParams(location.search);
  const historial = parametros.get("historial") === "cambios";
  const cuenta = esDemostracionPages ? (
    <strong className="aviso-demostracion">Demostración · Datos ficticios</strong>
  ) : (
    <div className="acciones no-imprimir">
      {sesion?.autenticado && <a href="#mi-ficha"><IconoCabecera tipo="cuenta" />Mi ficha</a>}
      {sesion?.usuario?.es_personal && <a href="/panel/"><IconoCabecera tipo="panel" />Administración</a>}
      {sesion?.autenticado ? (
        <form method="post" action="/cuenta/salir/">
          <input
            type="hidden"
            name="csrfmiddlewaretoken"
            value={leerTokenCsrf()}
          />
          <button className="enlace-boton" type="submit">
            <IconoCabecera tipo="salir" />Cerrar sesión
          </button>
        </form>
      ) : (
        <a
          className="acceso-discreto"
          href={`/cuenta/ingresar/?next=${encodeURIComponent(window.location.pathname + window.location.search + window.location.hash)}`}
        >
          <IconoCabecera tipo="cuenta" />Iniciar sesión
        </a>
      )}
    </div>
  );
  const preferencias = (
    <div className="preferencias no-imprimir">
      <button
        className="enlace-boton"
        type="button"
        aria-pressed={temaOscuro}
        onClick={() => setTemaOscuro((v) => !v)}
      >
        Modo oscuro
      </button>
      <button
        className="enlace-boton"
        aria-pressed={letraGrande}
        onClick={() => setLetraGrande((v) => !v)}
      >
        Letra grande
      </button>
      <button
        className="enlace-boton"
        aria-pressed={contraste}
        onClick={() => setContraste((v) => !v)}
      >
        Alto contraste
      </button>
      {sesion?.autenticado && (
        <span className="ayuda">{sesion.usuario?.nombre}</span>
      )}
    </div>
  );
  return (
    <div
      className={`pagina ${seccion === "inicio" ? "pagina-portada" : ""} ${mapa ? "pagina-mapa" : ""}`}
    >
      <a href="#contenido" className="saltar no-imprimir">
        Saltar al contenido
      </a>
      <header className="cabecera">
        <a
          className="marca"
          href="#inicio"
          aria-label={`Cartelera Digital, inicio · ${perfil.nombre}`}
        >
          <span className="marca-icono" aria-hidden="true">
            {perfil.siglas}
          </span>
          <span>
            {perfil.nombre}<small>Cartelera Digital</small>
          </span>
        </a>
        <NavegacionCabecera key={seccion} mapa={mapa} preferencias={preferencias} autenticado={!!sesion?.autenticado}>
          {cuenta}
        </NavegacionCabecera>
      </header>
      {errorSesion && sesion?.autenticado && (
        <p className="aviso error" role="alert">
          {errorSesion}
        </p>
      )}
      <main id="contenido" tabIndex={-1}>
        {seccion === "inicio" ? (
          <Portada autenticado={!!sesion?.autenticado} />
        ) : (esDemostracionPages && seccion === "exhibidores") ||
          (seccion === "panel" && !sesion?.usuario?.es_personal) ||
          (seccion === "sistema" && !sesion?.usuario?.es_personal) ||
          (seccion === "conductores" && !permisos?.borradores) ||
          (seccion === "mi-ficha" && !sesion?.autenticado) ? (
          <section>
            <h1>Página no disponible</h1>
            <a href="#inicio">Volver al inicio</a>
          </section>
        ) : seccion === "panel" && (historial || parametros.has("accesos")) ? (
          !permisos && !errorSesion ? <p role="status">Comprobando permisos…</p> :
          permisos?.accesos ? (
            <Suspense fallback={<p role="status">Cargando…</p>}>
              {historial ? <HistorialCambios /> : <Accesos />}
            </Suspense>
          ) : <section>
            <h1>{historial ? "Historial de cambios" : "Accesos"}</h1>
            <p>Esta sección requiere una cuenta de superusuario.</p>
            <a href="/panel/">Volver a Administración</a>
          </section>
        ) : seccion === "panel" ? (
          <Panel permisos={permisos} />
        ) : seccion === "sistema" ? (
          <Sistema />
        ) : (
          <Consulta key={seccion} seccion={seccion} permisos={permisos} />
        )}
      </main>
      {!mapa && (
        <footer>
          <span>Cartelera Digital · Congregación {perfil.nombre}</span>
          {sesion?.usuario?.es_personal && (
            <a className="no-imprimir" href="#sistema">
              Estado del sistema
            </a>
          )}
        </footer>
      )}
    </div>
  );
}
