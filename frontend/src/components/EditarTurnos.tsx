import { useEffect, useRef, useState } from "react";
import { comprobarRespuestaEdicion, errorFormulario, leerTokenCsrf, mensajeErrorEdicion } from "../lib/api";
import { useCambiosPendientes } from "../lib/useCambiosPendientes";
import type { Lista, Registro } from "./Panel";
import { SelectorOpciones } from "./SelectorOpciones";

const campos = [
  ["fecha", "Fecha", "date"], ["inicio", "Inicio", "time"], ["fin", "Fin", "time"],
  ["lugar", "Lugar", "select"], ["cupo", "Personas previstas", "number"],
  ["lluvia", "Aviso de lluvia", "boolean"], ["especial", "Evento especial", "text"],
  ["notas", "Notas públicas", "textarea"],
] as const;

export function EditarTurnos({ seleccion, lista, cerrar, terminar }: {
  seleccion: Registro[]; lista: Lista; cerrar: () => void; terminar: (texto: string) => void;
}) {
  const dialogo = useRef<HTMLDialogElement>(null);
  const [cambios, cambiar] = useState<Record<string, string>>({});
  const [accion, elegir] = useState("");
  const [revisar, revision] = useState(false);
  const [error, informar] = useState("");
  const [conflicto, conflictoVersion] = useState(false);
  const [guardando, guardar] = useState(false);
  const publicados = seleccion.filter(r => r.datos.estado === "publicado").length;
  const pendientes = Object.keys(cambios).length > 0;
  useCambiosPendientes(pendientes || guardando);
  useEffect(() => { dialogo.current?.showModal(); }, []);
  const opciones = (campo: string) => lista.campos.find(c => c.nombre === campo)?.opciones ?? [];
  const asignados = new Set(seleccion.flatMap(r => Array.isArray(r.datos.participantes) ? r.datos.participantes.map(String) : []));
  function definir(campo: string, valor?: string) {
    const copia = { ...cambios };
    if (valor === undefined) delete copia[campo];
    else copia[campo] = valor;
    cambiar(copia);
  }
  function describir(campo: string, valor: string) {
    if (campo === "lluvia") return valor === "si" ? "Activar" : "Desactivar";
    if (campo === "fecha") return valor.split("-").reverse().join("/");
    const catalogo = campo === "lugar" ? "lugar" : "participantes";
    if (["lugar", "agregar", "quitar"].includes(campo))
      return opciones(catalogo).find(o => o.valor === valor)?.etiqueta;
    return valor.trim() || "Borrar el texto actual";
  }
  async function enviar() {
    if (guardando || conflicto) return;
    guardar(true);
    informar("");
    try {
      const resp = await fetch("/api/panel/exhibidores/editar-lote/", {
        method: "POST", credentials: "same-origin",
        headers: { "Content-Type": "application/json", "X-CSRFToken": leerTokenCsrf() },
        body: JSON.stringify({
          turnos: seleccion.map(({ id, version }) => ({ id, version })),
          cambios: { ...cambios, ...("lluvia" in cambios && { lluvia: cambios.lluvia === "si" }) },
          confirmar_publicados: publicados > 0,
        }),
      });
      comprobarRespuestaEdicion(resp);
      const resultado = await resp.json();
      if (!resp.ok) {
        conflictoVersion(resp.status === 409);
        throw Error(errorFormulario(resultado));
      }
      terminar(resultado.editados === 0 ? "Los turnos ya tenían esos valores." :
        resultado.editados === 1 ? "Se actualizó un turno." : `Se actualizaron ${resultado.editados} turnos.`);
    } catch (e) {
      informar(mensajeErrorEdicion(e));
    } finally {
      guardar(false);
    }
  }
  function paso(confirmar: boolean) {
    revision(confirmar);
    informar("");
    requestAnimationFrame(() => dialogo.current?.querySelector("h2")?.focus());
  }
  return <dialog ref={dialogo} className="historial-asignaciones editar-turnos"
    aria-labelledby="titulo-lote-turnos" onCancel={e => {
      if (guardando) e.preventDefault();
      else cerrar();
    }}>
    <h2 id="titulo-lote-turnos" tabIndex={-1}>{revisar ? "Revisar cambios" : "Editar seleccionados"} · {seleccion.length}</h2>
    {!revisar ? <form onSubmit={e => { e.preventDefault(); paso(true); }}>
      <p>Marcá solo lo que querés cambiar en todos los turnos. El resto se conserva.</p>
      {campos.map(([nombre, etiqueta, tipo]) => {
        const activo = nombre in cambios;
        const props = { "aria-label": "Nuevo valor de " + etiqueta, value: cambios[nombre] ?? "",
          onChange: (e: React.ChangeEvent<HTMLInputElement | HTMLTextAreaElement | HTMLSelectElement>) => definir(nombre, e.target.value) };
        return <div className="campo-lote" key={nombre}>
          <label><input type="checkbox" checked={activo}
            onChange={e => definir(nombre, e.target.checked ? "" : undefined)} />{etiqueta}</label>
          {activo && (tipo === "select" ?
            <div><label className="solo-lectores" htmlFor="lote-lugar">Nuevo lugar</label>
              <SelectorOpciones id="lote-lugar" etiqueta={etiqueta} valor={props.value} obligatorio
                opciones={opciones("lugar").filter(o => !o.inactiva)} cambiar={v => definir(nombre, String(v))} />
            </div>
            : tipo === "boolean" ? <select required {...props}><option value="">Elegí…</option>
              <option value="si">Activar</option><option value="no">Desactivar</option></select>
            : tipo === "textarea" ? <textarea {...props} placeholder="Vacío borra las notas" />
            : <input {...props} type={tipo} required={tipo !== "text"} min={tipo === "number" ? 1 : undefined}
              maxLength={tipo === "text" ? 120 : undefined} placeholder={tipo === "text" ? "Vacío quita el evento" : undefined} />)}
        </div>;
      })}
      <div className="campo-lote">
        <label>Participantes<select value={accion} onChange={e => { definir(accion); elegir(e.target.value); }}>
          <option value="">Conservar equipo</option>
          <option value="agregar">Agregar persona</option>
          <option value="quitar">Quitar persona</option>
        </select></label>
        {accion && <div><label className="solo-lectores" htmlFor="lote-persona">Persona a {accion}</label>
          <SelectorOpciones key={accion} id="lote-persona" etiqueta="Participantes" obligatorio
          opciones={opciones("participantes").filter(o => accion === "agregar" ? !o.inactiva : asignados.has(o.valor))}
          valor={cambios[accion] ?? ""} cambiar={v => definir(accion, String(v))} /></div>}
      </div>
      <div className="acciones">
        <button type="button" className="boton secundario" onClick={cerrar}>Cancelar</button>
        <button className="boton" disabled={!pendientes || (!!accion && !cambios[accion])}>Revisar cambios</button>
      </div>
    </form> : <>
      <ul>{Object.entries(cambios).map(([campo, valor]) => <li key={campo}>
        <strong>{campos.find(c => c[0] === campo)?.[1] ?? (campo === "agregar" ? "Agregar" : "Quitar")}</strong>
        {" · "}{describir(campo, valor)}
      </li>)}</ul>
      {["fecha","inicio","fin","lugar"].some(k => k in cambios) && <p>Los turnos que se muevan volverán a quedar pendientes de aviso.</p>}
      {"lluvia" in cambios && <p>Si cambia el aviso de lluvia, se reinician sus marcas de aviso.</p>}
      {accion && <p>El cambio se aplica al equipo titular. Revisá los reemplazos y los horarios simultáneos antes de confirmar.</p>}
      <p>{publicados ? <strong>El cambio será visible de inmediato en {publicados === 1 ? "un turno publicado" : `${publicados} turnos publicados`}.</strong>
        : "Todos los turnos seguirán en borrador."}</p>
      <ol tabIndex={0} aria-label="Turnos seleccionados">{seleccion.map(r =>
        <li key={r.id}>{r.titulo} · {String(r.datos.estado)}</li>)}</ol>
      {error && <p role="alert" className="aviso error">{error}</p>}
      <div className="acciones">
        <button type="button" className="boton secundario" disabled={guardando} onClick={cerrar}>Cancelar</button>
        {conflicto ? <button className="boton" onClick={() => terminar("")}>Actualizar y volver a seleccionar</button> :
          <>
            <button type="button" className="enlace-boton" disabled={guardando} onClick={() => paso(false)}>Volver a editar</button>
            <button type="button" className="boton" disabled={guardando} onClick={enviar}>
              {guardando ? "Guardando…" : publicados ? "Confirmar cambios visibles" : "Guardar cambios"}</button>
          </>}
      </div>
    </>}
  </dialog>;
}
