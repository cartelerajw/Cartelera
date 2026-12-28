import { useEffect, useState } from "react";
import { guardarAcceso, leerAccesos, type CambioRol, type CambioUsuario, type DatosAcceso } from "../lib/accesos";
import { useCambiosPendientes } from "../lib/useCambiosPendientes";
import { RolesAcceso } from "./RolesAcceso";
import { UsuariosAcceso } from "./UsuariosAcceso";
import "./Accesos.css";

export default function Accesos() {
  const params = new URLSearchParams(location.search);
  const [roles, setRoles] = useState(params.get("accesos") === "roles");
  const [datos, setDatos] = useState<DatosAcceso | null>(null);
  const [error, setError] = useState(false);
  const [ocupado, setOcupado] = useState(false);
  const [cambios, setCambios] = useState(false);
  useCambiosPendientes(cambios || ocupado);

  useEffect(() => {
    const controlador = new AbortController();
    void leerAccesos(controlador.signal).then(setDatos).catch(() => {
      if (!controlador.signal.aborted) setError(true);
    });
    return () => controlador.abort();
  }, []);

  function cambiarTab(destino: boolean) {
    if (ocupado || destino === roles) return;
    if (cambios && !window.confirm("¿Descartar los cambios sin guardar?")) return;
    setCambios(false);
    setRoles(destino);
    history.replaceState(null, "", "/panel/?accesos=" + (destino ? "roles" : "usuarios"));
  }

  async function guardar(cambio: CambioRol | CambioUsuario) {
    setOcupado(true);
    try {
      const resultado = await guardarAcceso(cambio);
      setDatos(resultado.datos);
      return resultado.id;
    } finally {
      setOcupado(false);
    }
  }

  return <section className="panel-trabajo admin-figma no-imprimir accesos" aria-labelledby="titulo-accesos">
    <a href="/panel/">← Volver a Administración</a>
    <div className="cabecera-administracion"><h1 id="titulo-accesos">Accesos</h1></div>
    <nav className="accesos-pestanas" aria-label="Administrar accesos">
      <button type="button" aria-pressed={!roles} disabled={ocupado} onClick={() => cambiarTab(false)}>Usuarios</button>
      <button type="button" aria-pressed={roles} disabled={ocupado} onClick={() => cambiarTab(true)}>Roles y permisos</button>
    </nav>
    {error ? <p className="aviso error" role="alert">No se pudieron cargar los accesos. Revisá tu sesión y tus permisos.{" "}
      <button type="button" className="enlace-boton" onClick={() => location.reload()}>Reintentar</button></p>
      : !datos ? <p role="status">Cargando usuarios y roles…</p>
      : roles
        ? <RolesAcceso datos={datos} guardar={guardar} ocupado={ocupado} alModificar={setCambios} />
        : <UsuariosAcceso datos={datos} guardar={guardar} ocupado={ocupado} alModificar={setCambios}
            personaId={params.has("persona") ? Number(params.get("persona")) : null} />}
  </section>;
}
