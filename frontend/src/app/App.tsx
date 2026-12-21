import { useEffect, useState } from "react";
import { consultarSesion, leerTokenCsrf } from "../lib/api";
import type { Sesion } from "../lib/api";
import { esDemostracionPages, obtener, secciones } from "../lib/cartelera";
import type { Permisos, Seccion } from "../lib/cartelera";
import { Sistema } from "../components/Sistema";
import { Consulta } from "../components/Consulta";
import { Panel } from "../components/Panel";
import { Portada } from "../components/Portada";
import { antesDeNavegar } from "../lib/useCambiosPendientes";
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
    () => localStorage.getItem("letraGrande") === "true",
  );
  const [contraste, setContraste] = useState(
    () => localStorage.getItem("contraste") === "true",
  );
  const [temaOscuro, setTemaOscuro] = useState(
    () => localStorage.getItem("cartelera-tema") === "oscuro",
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
            "No se pudo consultar tu sesión. Comprueba la conexión.",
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
    localStorage.setItem("letraGrande", String(letraGrande));
    localStorage.setItem("contraste", String(contraste));
  }, [letraGrande, contraste]);
  useEffect(() => {
    const tema = temaOscuro ? "oscuro" : "claro";
    document.documentElement.dataset.tema = tema;
    localStorage.setItem("cartelera-tema", tema);
  }, [temaOscuro]);
  useEffect(() => {
    document.documentElement.classList.toggle("letra-grande", letraGrande);
    document.documentElement.classList.toggle("alto-contraste", contraste);
  }, [letraGrande, contraste]);
  const mapa = seccion === "territorios";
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
          aria-label="Cartelera Digital, inicio"
        >
          <span className="marca-icono" aria-hidden="true">
            PG
          </span>
          <span>
            Punta Gorda<small>Cartelera Digital</small>
          </span>
        </a>
        {esDemostracionPages ? (
          <strong className="aviso-demostracion">Demostración · Datos ficticios</strong>
        ) : (
          <div className="acciones no-imprimir">
            {sesion?.autenticado && <a href="#mi-ficha">Mi ficha</a>}
            {sesion?.usuario?.es_personal && <a href="/panel/">Administración</a>}
            {sesion?.autenticado ? (
              <form method="post" action="/cuenta/salir/">
                <input
                  type="hidden"
                  name="csrfmiddlewaretoken"
                  value={leerTokenCsrf()}
                />
                <button className="enlace-boton" type="submit">
                  Cerrar sesión
                </button>
              </form>
            ) : (
              <a
                className="acceso-discreto"
                href={`/cuenta/ingresar/?next=${encodeURIComponent(window.location.pathname + window.location.search + window.location.hash)}`}
              >
                Iniciar sesión
              </a>
            )}
          </div>
        )}
        {mapa && (
          <details className="mapa-accesibilidad">
            <summary>Accesibilidad</summary>
            {preferencias}
          </details>
        )}
      </header>
      {!mapa && preferencias}
      {errorSesion && sesion?.autenticado && (
        <p className="aviso error" role="alert">
          {errorSesion}
        </p>
      )}
      <main id="contenido" tabIndex={-1}>
        {seccion === "inicio" ? (
          <Portada autenticado={!!sesion?.autenticado} permisos={permisos} />
        ) : !sesionCargada &&
          ["panel", "sistema", "conductores", "mi-ficha"].includes(seccion) ? (
          <p role="status">Cargando página…</p>
        ) : seccion === "exhibidores" ||
          (seccion === "panel" && !sesion?.usuario?.es_personal) ||
          (seccion === "sistema" && !sesion?.usuario?.es_personal) ||
          (seccion === "conductores" && !permisos?.borradores) ||
          (seccion === "mi-ficha" && !sesion?.autenticado) ? (
          <section>
            <h1>Página no disponible</h1>
            <a href="#inicio">Volver al inicio</a>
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
          <span>Cartelera Digital · Congregación Punta Gorda</span>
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
