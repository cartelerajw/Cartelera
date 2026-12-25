import { useRef, useState } from "react";
import { comprobarRespuestaEdicion, errorFormulario, leerTokenCsrf, mensajeErrorEdicion } from "../lib/api";

export interface FichaSeleccionada {
  id: number;
  titulo: string;
  version: string;
  nombramiento: string;
}

export interface OpcionPanel {
  valor: string;
  etiqueta: string;
  inactiva?: boolean;
}

export function AsignarNombramiento({
  fichas, opciones, cambiar, terminar,
}: {
  fichas: FichaSeleccionada[];
  opciones: OpcionPanel[];
  cambiar: (fichas: FichaSeleccionada[]) => void;
  terminar: (mensaje: string) => void;
}) {
  const dialogo = useRef<HTMLDialogElement>(null);
  const [codigo, setCodigo] = useState("");
  const [guardando, setGuardando] = useState(false);
  const [error, setError] = useState("");
  const [conflicto, setConflicto] = useState(false);
  const disponibles = opciones.filter(o => o.valor && !o.inactiva);
  const destino = disponibles.find(o => o.valor === codigo);
  const cambios = fichas.filter(f => f.nombramiento !== codigo).length;
  const cantidad = fichas.length === 1 ? "1 persona seleccionada" : fichas.length + " personas seleccionadas";

  async function guardar() {
    if (!destino || guardando || !cambios || conflicto) return;
    setGuardando(true);
    setError("");
    try {
      const respuesta = await fetch("/api/panel/personas/nombramiento/", {
        method: "POST", credentials: "same-origin",
        headers: { "Content-Type": "application/json", "X-CSRFToken": leerTokenCsrf() },
        body: JSON.stringify({
          personas: fichas.map(({ id, version }) => ({ id, version })),
          nombramiento: codigo, etiqueta: destino.etiqueta,
        }),
      });
      comprobarRespuestaEdicion(respuesta);
      const datos = await respuesta.json();
      if (!respuesta.ok) {
        setConflicto(respuesta.status === 409);
        throw new Error(errorFormulario(datos));
      }
      dialogo.current?.close();
      terminar(datos.actualizadas === 1 ? "Se actualizó 1 ficha." : `Se actualizaron ${datos.actualizadas} fichas.`);
    } catch (e) {
      setError(mensajeErrorEdicion(e));
    } finally {
      setGuardando(false);
    }
  }

  return (
    <div className="barra-nombramiento">
      <strong role="status">{cantidad}{fichas.length >= 200 && " · Límite por lote"}</strong>
      <button type="button" className="boton" onClick={() => {
        setCodigo("");
        setError("");
        setConflicto(false);
        dialogo.current?.showModal();
      }}>Asignar nombramiento</button>
      <button type="button" className="enlace-boton" onClick={() => cambiar([])}>Limpiar selección</button>
      <dialog className="historial-asignaciones confirmar-nombramiento" ref={dialogo}
        aria-labelledby="titulo-nombramiento" onCancel={e => { if (guardando) e.preventDefault(); }}>
        <h2 id="titulo-nombramiento">Asignar nombramiento</h2>
        <p>{cantidad}. Cada ficha admite un solo nombramiento. El cambio conserva los permisos de acceso.</p>
        <label>Nuevo nombramiento
          <select value={codigo} onChange={e => setCodigo(e.target.value)} disabled={guardando || conflicto}>
            <option value="">Elegí una opción…</option>
            {disponibles.map(o => <option key={o.valor} value={o.valor}>{o.etiqueta}</option>)}
          </select>
        </label>
        <ul tabIndex={0} aria-label="Personas y nombramientos actuales">
          {fichas.map(f => (
            <li key={f.id}>
              <strong>{f.titulo}</strong>
              <span>{opciones.find(o => o.valor === f.nombramiento)?.etiqueta || "Sin completar"}
                {destino && (codigo === f.nombramiento ? " (sin cambio)" : " → " + destino.etiqueta)}
              </span>
              <button type="button" className="enlace-boton" aria-label={`Quitar a ${f.titulo} de la selección`}
                disabled={guardando} onClick={() => cambiar(fichas.filter(item => item.id !== f.id))}>Quitar</button>
            </li>
          ))}
        </ul>
        {destino && <p role="status">{!cambios ? "Todas las fichas ya tienen este valor." :
          cambios === 1 ? "Se modificará 1 ficha." : `Se modificarán ${cambios} fichas.`}</p>}
        {error && <p role="alert" className="aviso error">{error}</p>}
        <div className="acciones">
          <button type="button" className="boton secundario" disabled={guardando}
            onClick={() => dialogo.current?.close()}>Cancelar</button>
          {conflicto ? (
            <button className="boton" type="button" onClick={() => terminar("")}>Actualizar y volver a seleccionar</button>
          ) : (
            <button type="button" className="boton" disabled={!destino || guardando || !cambios}
              onClick={guardar}>{guardando ? "Guardando…" : "Confirmar cambios"}</button>
          )}
        </div>
      </dialog>
    </div>
  );
}
