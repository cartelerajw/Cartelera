import { useEffect, useState, type ComponentProps } from "react";
import { fechaLegible, fechaLocal, obtener, sumarDias, type Registro } from "../lib/cartelera";
import { comprobarRespuestaEdicion, errorFormulario, leerTokenCsrf } from "../lib/api";
import { faltantes, franja, type Contacto, type Coordinacion, type Seguimiento } from "../lib/exhibidores";
import { PorHorario } from "./Exhibidores";
import { Agenda, Avisos, Coordinar, Compartir, Disponibilidad } from "./CoordinacionExhibidores";

type Props = ComponentProps<typeof PorHorario> & {
  periodo: { desde: string; hasta: string };
  actualizado: (turno: Registro) => void;
};
const ruta = "/api/editores/exhibidores/";

async function guardar<T>(url: string, datos: { version: string }): Promise<T> {
  const r = await fetch(url, { method: "PUT", credentials: "same-origin",
    headers: { "Content-Type": "application/json", "If-Match": datos.version, "X-CSRFToken": leerTokenCsrf() },
    body: JSON.stringify(datos) });
  comprobarRespuestaEdicion(r);
  const resultado = await r.json();
  if (!r.ok) throw new Error(errorFormulario(resultado));
  return resultado;
}

function agrupar(turnos: Registro[], clave: (r: Registro) => string) {
  const grupos = new Map<string, Registro[]>();
  for (const r of turnos) {
    const k = clave(r);
    if (!grupos.has(k)) grupos.set(k, []);
    grupos.get(k)!.push(r);
  }
  return [...grupos];
}

function Puntos({ registros, crear, editar, coordinar, todos }: ComponentProps<typeof PorHorario> & { todos: Registro[] }) {
  return <div className="ex-puntos">{agrupar(registros, r => r.fecha + "/" + r.lugar_id).map(([k, turnos]) => {
    const t = turnos[0];
    const activos = turnos.filter(r => r.estado !== "cancelado");
    const incompletos = activos.filter(r => faltantes(r, todos).length);
    const nombres = new Set(activos.flatMap(r => r.participantes ?? []));
    const resumen = [fechaLegible(t.fecha!) + " · " + t.lugar, ...activos.map(r =>
      franja(r) + " · " + (r.participantes?.join(", ") || "Por asignar") + (r.lluvia ? " · Aviso de lluvia" : ""))].join("\n");
    return <details key={k} className="programa ex-punto" open={!!t.especial}>
      <summary>
        <strong>{t.lugar}</strong> · {fechaLegible(t.fecha!)}
        <div className="ayuda">{activos.length} turnos · {nombres.size} participantes
          {incompletos.length > 0 && " · " + incompletos.length + (incompletos.length === 1 ? " turno sin cubrir" : " turnos sin cubrir")}
          {activos.some(r => r.lluvia) && " · Aviso de lluvia"}</div>
      </summary>
      {turnos.map(r => <div className="ex-fila" key={r.id}>
        <div><strong>{franja(r)}</strong> {r.especial && r.estado !== "cancelado" && <span className="insignia">{r.participantes?.length}/{r.cupo}</span>} · {r.estado === "cancelado" ? "Cancelado" :
          (r.participantes?.join(" · ") || "Por asignar")}
          {r.lluvia && " · Aviso de lluvia"}
          {r.notas && <p>{r.notas}</p>}
          {faltantes(r, todos).map(v => <div className="ayuda" key={v.inicio}>
            {franja({ ...r, ...v })} · {v.faltan} {v.faltan === 1 ? "lugar libre" : "lugares libres"}
          </div>)}
        </div>
        <div className="acciones no-imprimir">
          {coordinar && r.estado === "publicado" && <button className="boton secundario" onClick={() => coordinar(r)}>Coordinar</button>}
          {editar && <button className="enlace-boton" onClick={() => editar(r)}>Editar</button>}
        </div>
      </div>)}
      <div className="acciones no-imprimir">
        {crear && <button className="enlace-boton" onClick={() => crear({ fecha: t.fecha!, lugar: String(t.lugar_id),
          inicio: "", fin: "", especial: t.especial || undefined, cupo: t.cupo })}>+ Turno en este punto</button>}
        {crear && activos.length > 0 && <button className="enlace-boton" onClick={() => crear({
          fecha: sumarDias(t.fecha!, 7), lugar: String(t.lugar_id), especial: t.especial || undefined, cupo: activos[0].cupo,
          inicio: activos[0].inicio!, fin: activos[0].fin!,
          extras: activos.slice(1).map(o => ({ inicio: o.inicio!, fin: o.fin! })),
        })}>Repetir horarios otra fecha</button>}
        {activos.length > 0 && <Compartir texto={resumen} />}
      </div>
    </details>;
  })}</div>;
}

export function CarteleraExhibidores({ registros, permisos, periodo, actualizado, editar, crear }: Props) {
  const [vista, ver] = useState("Por horario");
  const [texto, buscar] = useState("");
  const [dia, elegirDia] = useState("");
  const [elegido, elegir] = useState<Registro>();
  const [libres, mostrarLibres] = useState(false);
  const [datos, cargar] = useState<Coordinacion>();
  const [agenda, contactos] = useState<Contacto[]>();
  const [error, fallar] = useState("");
  const [errorAgenda, fallarAgenda] = useState("");
  const [revision, recargar] = useState(0);
  const [guardando, bloquear] = useState(false);
  const [aviso, avisar] = useState("");
  const privado = !!editar;
  const conAgenda = privado && permisos?.edicion?.personas;
  const consultarAgenda = conAgenda && ["Hermanos", "Avisos"].includes(vista);
  useEffect(() => {
    if (!privado) return;
    const c = new AbortController();
    fallar("");
    obtener<Coordinacion>(ruta + "?" + new URLSearchParams(periodo), c.signal)
      .then(cargar).catch(e => { if (!c.signal.aborted) fallar(e.message); });
    return () => c.abort();
  }, [periodo, privado, revision]);
  useEffect(() => {
    if (!consultarAgenda) return;
    const c = new AbortController();
    fallarAgenda("");
    obtener<Contacto[]>(ruta + "contactos/", c.signal).then(contactos)
      .catch(e => { if (!c.signal.aborted) fallarAgenda(e.message); });
    return () => c.abort();
  }, [consultarAgenda, revision]);

  async function modificar(cambio: Seguimiento) {
    bloquear(true);
    avisar("");
    try {
      const guardado = await guardar<{ turno: Seguimiento; publico: Registro }>(ruta + cambio.id + "/", cambio);
      cargar(prev => prev && { ...prev, turnos: prev.turnos.map(t => t.id === cambio.id ? guardado.turno : t) });
      actualizado(guardado.publico);
      elegir(undefined);
      avisar("Cambios guardados.");
    } finally { bloquear(false); }
  }
  const especial = vista === "Especial";
  const secciones = ["Por horario", "Por punto", "Especial", ...(privado ? ["Avisos"] : []), ...(conAgenda ? ["Hermanos"] : [])];
  const normalizar = (s: string) => s.normalize("NFD").replace(/[\u0300-\u036f]/g, "").toLowerCase();
  const base = registros.filter(r => vista === "Por horario" || vista === "Avisos" || !!r.especial === especial);
  const visibles = base.filter(r => (!dia || dia === r.fecha) && normalizar([r.lugar, r.direccion, r.especial,
    fechaLegible(r.fecha!), ...r.participantes ?? []].join(" ")).includes(normalizar(texto.trim())));
  const seguimiento = datos?.turnos.find(t => t.id === elegido?.id);
  const acciones = { crear, editar, permisos, coordinar: datos ? (r: Registro) => {
    if (datos.turnos.some(t => t.id === r.id)) elegir(r);
    else fallar("El turno cambió. Actualizá los datos.");
  } : undefined };
  return <section className="ex-arreglos">
    <nav className="acciones no-imprimir" aria-label="Vistas de exhibidores">
      {secciones.map(v => <button key={v} className={"boton" + (v === vista ? "" : " secundario")} aria-pressed={vista === v}
        onClick={() => { ver(v); buscar(""); elegirDia(""); avisar(""); }}>{v}</button>)}
    </nav>
    {vista !== "Hermanos" && <div className="ex-filtros no-imprimir">
      <label>Buscar turnos<input type="search" value={texto} placeholder="Punto, nombre o día" onChange={e => buscar(e.target.value)} /></label>
      <label>Día<select value={dia} onChange={e => elegirDia(e.target.value)}>
        <option value="">Todos los días</option>
        {[...new Set(base.map(t => t.fecha!))].sort().map(d => <option key={d} value={d}>{fechaLegible(d)}</option>)}
      </select></label>
      {especial && crear && <button className="boton" onClick={() => crear({
        fecha: dia || fechaLocal(), inicio: "", fin: "", especial: "", cupo: 4,
      })}>+ Nuevo evento especial</button>}
      {privado && <button className="boton secundario" onClick={() => mostrarLibres(true)}>Disponibilidad</button>}
    </div>}
    {aviso && <p role="status" className="ayuda">{aviso}</p>}
    {(error || (consultarAgenda && errorAgenda)) && <p role="alert">{error || errorAgenda}{" "}
      <button className="enlace-boton" onClick={() => recargar(n => n + 1)}>Actualizar datos</button></p>}
    {vista === "Hermanos" && conAgenda ? agenda && <Agenda contactos={agenda} crear={!!permisos?.creacion?.personas}
      recargar={() => recargar(n => n + 1)} guardar={async p => {
        const nuevo = await guardar<Contacto>(ruta + "contactos/", p);
        contactos(agenda.map(c => c.id === p.id ? nuevo : c));
        avisar("Contacto guardado.");
      }} /> :
      !visibles.length ? <p className="vacio">No hay turnos publicados para esta consulta.</p> :
      vista === "Avisos" && privado ? datos && <Avisos registros={visibles} todos={registros} datos={datos} agenda={conAgenda ? agenda : undefined}
        guardar={modificar} guardando={guardando} /> :
      especial ? agrupar(visibles, r => r.especial!).map(([nombre, turnos]) => {
        const activos = turnos.filter(t => t.estado !== "cancelado");
        return <section key={nombre}>
          <h2>{nombre}</h2>
          {crear && <button className="enlace-boton no-imprimir" onClick={() => crear({
            fecha: dia || turnos[0].fecha!, inicio: "", fin: "", especial: nombre, cupo: turnos[0].cupo,
          })}>+ Agregar fechas o puntos al evento</button>}
          <p>{activos.reduce((n, t) => n + (t.participantes?.length ?? 0), 0)} de {activos.reduce((n, t) => n + t.cupo!, 0)} plazas asignadas</p>
          <Puntos registros={turnos} todos={registros} {...acciones} />
        </section>;
      }) : vista === "Por punto" ? <Puntos registros={visibles} todos={registros} {...acciones} /> :
      <PorHorario registros={visibles} {...acciones} />}
    {privado && elegido && seguimiento && datos && <Coordinar turno={elegido} detalle={seguimiento} personas={datos.personas}
      cerrar={() => elegir(undefined)} guardar={modificar} guardando={guardando} />}
    {libres && privado && <Disponibilidad turnos={visibles} todos={registros} cerrar={() => mostrarLibres(false)} />}
  </section>;
}
