import { useEffect, useState } from "react";
import { EstadoServicio } from "../components/EstadoServicio";
import {
  comprobarAcceso,
  consultarEstado,
  consultarSesion,
  leerTokenCsrf,
} from "../lib/api";
import type { EstadoServidor, Sesion } from "../lib/api";

export function App() {
  const [estado, setEstado] = useState<EstadoServidor | null>(null);
  const [sesion, setSesion] = useState<Sesion | null>(null);
  const [errores, setErrores] = useState<string[]>([]);
  const [revision, setRevision] = useState(0);
  const [cargando, setCargando] = useState(true);
  const [comprobando, setComprobando] = useState(false);
  const [resultado, setResultado] = useState("");

  useEffect(() => {
    let activo = true;
    setCargando(true);
    setEstado(null);
    setSesion(null);
    setErrores([]);
    setResultado("");

    void Promise.allSettled([consultarEstado(), consultarSesion()]).then(
      ([estadoApi, sesionApi]) => {
        if (!activo) return;
        const mensajes: string[] = [];
        if (estadoApi.status === "fulfilled") setEstado(estadoApi.value);
        else mensajes.push("No se pudo consultar Django. Comprueba el servidor y el proxy.");
        if (sesionApi.status === "fulfilled") setSesion(sesionApi.value);
        else mensajes.push("No se pudo consultar la sesión.");
        setErrores(mensajes);
        setCargando(false);
      },
    );

    return () => { activo = false; };
  }, [revision]);

  async function verificar(escritura: boolean) {
    setComprobando(true);
    setResultado("");
    try {
      const respuesta = await comprobarAcceso(escritura);
      setResultado(respuesta.mensaje);
    } catch (error) {
      setResultado(error instanceof Error ? error.message : "La comprobación falló.");
    } finally {
      setComprobando(false);
    }
  }

  return (
    <div className="pagina">
      <header className="cabecera">
        <a className="marca" href="/" aria-label="Cartelera Digital, inicio">
          <span className="marca-icono" aria-hidden="true">PG</span>
          <span>Punta Gorda<small>Cartelera Digital</small></span>
        </a>
        <a href="/admin/">Administración</a>
      </header>

      <main id="contenido">
        <section className="presentacion">
          <p className="etiqueta">CONGREGACIÓN PUNTA GORDA</p>
          <h1>Una base para nuestra cartelera.</h1>
          <p className="introduccion">
            Estamos preparando la nueva Cartelera Digital. Esta primera página
            permite comprobar la conexión y el acceso administrativo.
          </p>
          <button className="boton secundario" disabled={cargando}
            onClick={() => setRevision((value) => value + 1)}>
            {cargando ? "Comprobando…" : "Actualizar estado"}
          </button>
        </section>

        <section className="servicios" aria-label="Estado de los servicios" aria-busy={cargando}>
          <EstadoServicio titulo="Página web" estado="correcto"
            descripcion="La página React se ha cargado correctamente." />
          <EstadoServicio titulo="Servidor"
            estado={estado ? "correcto" : cargando ? "pendiente" : "error"}
            descripcion={estado?.mensaje || "Esperando la respuesta de Django."} />
          <EstadoServicio titulo="Base de datos"
            estado={!estado ? "pendiente" : estado.base_de_datos.disponible ? "correcto" : "error"}
            descripcion={estado?.base_de_datos.disponible
              ? "La conexión con PostgreSQL responde correctamente."
              : "La conexión con PostgreSQL todavía no pudo comprobarse."} />
        </section>

        {errores.length > 0 && (
          <div className="aviso error" role="alert">
            {errores.map((error) => <p key={error}>{error}</p>)}
          </div>
        )}

        <section className="acceso" aria-labelledby="titulo-acceso">
          <div>
            <p className="etiqueta">ACCESO ADMINISTRATIVO</p>
            <h2 id="titulo-acceso">Sesión de usuario</h2>
            <p>{sesion?.autenticado
              ? `Sesión iniciada como ${sesion.usuario?.nombre}.`
              : sesion ? "Puedes iniciar sesión con tu usuario de Django."
              : "Esperando información de la sesión."}</p>
          </div>
          {sesion && (sesion.autenticado ? (
            <form method="post" action="/cuenta/salir/">
              <input type="hidden" name="csrfmiddlewaretoken" value={leerTokenCsrf()} />
              <button className="boton secundario" type="submit">Cerrar sesión</button>
            </form>
          ) : (
            <a className="boton" href="/cuenta/ingresar/?next=/">Iniciar sesión</a>
          ))}
        </section>

        <section className="verificacion" aria-labelledby="titulo-verificacion">
          <h2 id="titulo-verificacion">Comprobar el acceso</h2>
          <p>La comprobación requiere un usuario con acceso administrativo.
            La prueba de escritura guarda únicamente una fecha en su sesión.</p>
          <div className="acciones">
            <button className="boton secundario" disabled={cargando || comprobando}
              onClick={() => void verificar(false)}>Comprobar permisos</button>
            <button className="boton" disabled={cargando || comprobando || !sesion?.usuario?.es_personal}
              onClick={() => void verificar(true)}>Comprobar escritura</button>
          </div>
          <p className="resultado" role="status" aria-live="polite">{resultado}</p>
        </section>
      </main>

      <footer>Cartelera Digital · Congregación Punta Gorda</footer>
    </div>
  );
}

