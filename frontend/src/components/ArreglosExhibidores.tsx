import { useEffect, useState, type ComponentProps } from "react";
import { createPortal } from "react-dom";
import { fechaLegible, fechaLocal, obtener, obtenerPaginas, sumarDias, type Permisos, type Registro } from "../lib/cartelera";
import { comprobarRespuestaEdicion, errorFormulario, leerTokenCsrf, mensajeErrorEdicion } from "../lib/api";
import { faltantes, franja, previstos, type Contacto, type Coordinacion, type Seguimiento } from "../lib/exhibidores";
import { PorHorario } from "./Exhibidores";
import { BotonRespuestas } from "./BotonRespuestas";
import { Avisos, Coordinar, Compartir, Disponibilidad, Ventana } from "./CoordinacionExhibidores";

type Props = ComponentProps<typeof PorHorario> & {
  periodo: { desde: string; hasta: string };
  actualizado: (turno: Registro) => void;
};
const ruta = "/api/editores/exhibidores/";
const diaCorto = new Intl.DateTimeFormat("es-UY", {
  weekday: "short", day: "2-digit", month: "2-digit", year: "numeric", timeZone: "UTC",
});

async function guardarTurno(datos: Seguimiento): Promise<{ turno: Seguimiento; publico: Registro }> {
  const r = await fetch(ruta + datos.id + "/", { method: "PUT", credentials: "same-origin",
    headers: { "Content-Type": "application/json", "If-Match": datos.version, "X-CSRFToken": leerTokenCsrf() },
    body: JSON.stringify(datos) });
  comprobarRespuestaEdicion(r);
  const resultado = await r.json();
  if (!r.ok) throw new Error(errorFormulario(resultado));
  return resultado;
}

type AvisosTurnoProps = { id: number; fecha: string; permisos: Permisos; alCerrar: () => void };

export function BotonAvisosTurno({ id, fecha, permisos, alCerrar }: AvisosTurnoProps) {
  const [abierto, abrir] = useState(false);
  if (!permisos.edicion?.exhibidores || !permisos.publicacion?.exhibidores) return null;
  const conAgenda = !!permisos.edicion.personas;
  return <>
    <button type="button" className="boton secundario" aria-haspopup="dialog" onClick={() => abrir(true)}>
      Revisar avisos
    </button>
    {abierto && createPortal(<AvisosTurno id={id} fecha={fecha} conAgenda={conAgenda}
      alCerrar={() => { abrir(false); alCerrar(); }} />, document.body, `${id}-${fecha}-${conAgenda}`)}
  </>;
}

function AvisosTurno({ id, fecha, conAgenda, alCerrar }: Omit<AvisosTurnoProps, "permisos"> & { conAgenda: boolean }) {
  const [dia, cargar] = useState<{
    turno: Registro; todos: Registro[]; datos: Coordinacion; agenda?: Contacto[]; lluviaInicial: boolean;
  }>();
  const [error, fallar] = useState("");
  const [revision, recargar] = useState(0);
  const [guardando, bloquear] = useState(false);

  useEffect(() => {
    const c = new AbortController();
    async function consultar() {
      const periodo = new URLSearchParams({ desde: fecha, hasta: fecha });
      const [{ resultados }, datos] = await Promise.all([
        obtenerPaginas("/api/exhibidores/?" + periodo, c.signal),
        obtener<Coordinacion>(ruta + "?" + periodo, c.signal),
      ]);
      const turno = resultados.find(t => t.id === id && t.fecha === fecha && t.estado === "publicado");
      const detalle = datos.turnos.find(t => t.id === id);
      if (!turno || !detalle) throw new Error("El turno cambió de fecha o ya no está publicado. Actualizá los pendientes.");
      const filas = detalle.filas.filter(f => previstos(f));
      if (!filas.length) throw new Error("El turno ya no tiene participantes previstos. Actualizá los pendientes.");
      const lluviaInicial = detalle.lluvia && filas.every(f => f.avisado) && filas.some(f => !f.avisado_lluvia);
      const agenda = conAgenda ? await obtener<Contacto[]>(ruta + "contactos/", c.signal) : undefined;
      if (!c.signal.aborted) cargar({ turno, todos: resultados, datos, agenda, lluviaInicial });
    }
    consultar().catch(e => { if (!c.signal.aborted) fallar(e.message); });
    return () => c.abort();
  }, [id, fecha, conAgenda, revision]);

  async function modificar(cambio: Seguimiento) {
    bloquear(true);
    try {
      const { turno } = await guardarTurno(cambio);
      cargar(prev => prev && { ...prev, datos: {
        ...prev.datos, turnos: prev.datos.turnos.map(t => t.id === id ? turno : t),
      } });
    } catch (e) {
      cargar(undefined);
      fallar(mensajeErrorEdicion(e));
    } finally { bloquear(false); }
  }

  return <Ventana titulo="Avisos de Exhibidores" cerrar={alCerrar} ocupada={guardando}>
    {error ? <p role="alert">{error}{" "}
      <button type="button" className="enlace-boton" onClick={() => { fallar(""); recargar(n => n + 1); }}>
        Actualizar datos
      </button>
    </p> : !dia ? <p role="status">Consultando el turno…</p> :
      <Avisos registros={[dia.turno]} todos={dia.todos} datos={dia.datos} agenda={dia.agenda}
        lluviaInicial={dia.lluviaInicial} guardar={modificar} guardando={guardando} />}
  </Ventana>;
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

function Puntos({ registros, crear, editar, coordinar, todos, permisos }: ComponentProps<typeof PorHorario> & { todos: Registro[] }) {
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
          {permisos?.participaciones?.exhibidores && r.estado === "publicado" &&
            <BotonRespuestas id={r.id} seccion="exhibidores" />}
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
  const consultarAgenda = conAgenda && vista === "Avisos";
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
      const guardado = await guardarTurno(cambio);
      cargar(prev => prev && { ...prev, turnos: prev.turnos.map(t => t.id === cambio.id ? guardado.turno : t) });
      actualizado(guardado.publico);
      elegir(undefined);
      avisar("Cambios guardados.");
    } finally { bloquear(false); }
  }
  const especial = vista === "Especial";
  const filtrosActivos = [texto.trim(), dia].filter(Boolean).length;
  const secciones = ["Por horario", "Por punto", "Especial", ...(privado ? ["Avisos"] : [])];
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
    <details className="ex-opciones no-imprimir">
      <summary>
        Vistas y filtros{filtrosActivos > 0 && ` (${filtrosActivos})`} · <span>{vista}</span>
      </summary>
      <div className="ex-barra">
        <nav className="acciones" aria-label="Vistas de exhibidores">
          {secciones.map(v => <button key={v} className={"boton" + (v === vista ? "" : " secundario")} aria-pressed={vista === v}
            onClick={() => { ver(v); buscar(""); elegirDia(""); avisar(""); }}>{v}</button>)}
        </nav>
        <div className="ex-busqueda">
          <label>Buscar turnos<input type="search" value={texto} placeholder="Punto o nombre" onChange={e => buscar(e.target.value)} /></label>
          <label>Día<select value={dia} onChange={e => elegirDia(e.target.value)}>
            <option value="">Todos los días</option>
            {[...new Set(base.map(t => t.fecha!))].sort().map(d =>
              <option key={d} value={d}>{diaCorto.format(new Date(d))}</option>)}
          </select></label>
        </div>
        {especial && crear && <button className="boton" aria-label="+ Nuevo evento especial" onClick={() => crear({
          fecha: dia || fechaLocal(), inicio: "", fin: "", especial: "", cupo: 4,
        })}>+ Nuevo evento</button>}
        {privado && <button className="boton secundario" onClick={() => mostrarLibres(true)}>Disponibilidad</button>}
      </div>
    </details>
    {aviso && <p role="status" className="ayuda">{aviso}</p>}
    {(error || (consultarAgenda && errorAgenda)) && <p role="alert">{error || errorAgenda}{" "}
      <button className="enlace-boton" onClick={() => recargar(n => n + 1)}>Actualizar datos</button></p>}
    {!visibles.length ? <p className="vacio">No hay turnos publicados para esta consulta.</p> :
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
