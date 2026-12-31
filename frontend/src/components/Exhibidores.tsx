import { useRef, useState } from "react";
import { fechaLegible, fechaLocal, type Permisos, type Registro } from "../lib/cartelera";
import { comprobarRespuestaEdicion, errorFormulario, leerTokenCsrf, mensajeErrorEdicion } from "../lib/api";
import { useCambiosPendientes } from "../lib/useCambiosPendientes";
import { InformacionPrivada } from "./InformacionPrivada";
import { BotonRespuestas } from "./BotonRespuestas";
import { SelectorOpciones, type Opcion } from "./SelectorOpciones";
import "../styles/exhibidores.css";
import { fechasExtra } from "../lib/exhibidores";

type Franja = { inicio: string; fin: string };
export type Horario = Franja & { fecha: string; lugar?: string; especial?: string; cupo?: number; extras?: Franja[] };

export function PorHorario({ registros, permisos, editar, crear, coordinar }: {
  registros: Registro[];
  permisos: Permisos | null;
  coordinar?: (registro: Registro) => void;
  editar?: (registro: Registro) => void;
  crear?: (horario: Horario) => void;
}) {
  const dias = new Map<string, Map<string, Registro[]>>();
  for (const r of registros) {
    if (!r.fecha || !r.inicio || !r.fin) continue;
    const turnos = dias.get(r.fecha) ?? new Map<string, Registro[]>();
    const clave = r.inicio + "/" + r.fin;
    if (!turnos.has(clave)) turnos.set(clave, []);
    turnos.get(clave)!.push(r);
    dias.set(r.fecha, turnos);
  }
  return <div className="lista-programas">
    {[...dias].map(([fecha, turnos]) => (
      <article key={fecha} className="programa dia-exhibidores">
        <div className="programa-cabecera">
          <h2 className="fecha-programa"><time dateTime={fecha}>{fechaLegible(fecha)}</time></h2>
        </div>
        {[...turnos].sort(([a], [b]) => a.localeCompare(b)).map(([clave, ubicaciones]) => {
          const [inicio, fin] = clave.split("/");
          return <section key={clave} className="turno-exhibidores">
            <div>
              <h3>{inicio.slice(0, 5)} – {fin.slice(0, 5)}</h3>
              {crear && <button className="enlace-boton no-imprimir"
                onClick={() => crear({ fecha, inicio, fin,
                  ...(ubicaciones[0].especial && ubicaciones.every(r => r.especial === ubicaciones[0].especial)
                    ? { especial: ubicaciones[0].especial, cupo: ubicaciones[0].cupo } : {}),
                })}>+ Agregar ubicación</button>}
            </div>
            <div className="ubicaciones-exhibidores">
              {ubicaciones.map(r => <div key={r.id} className={r.estado === "cancelado" ? "cancelado" : ""}>
                <h4>{r.lugar}</h4>
                {r.especial && <strong>{r.especial} · {r.participantes?.length}/{r.cupo}</strong>}
                {r.lluvia && <span className="insignia">Aviso de lluvia</span>}
                {r.estado === "cancelado" && <span className="insignia">Cancelado</span>}
                {r.direccion && r.direccion !== r.lugar && <p className="ayuda">{r.direccion}</p>}
                <p>{r.participantes?.join(" · ") || "Participantes por asignar"}</p>
                {r.notas && <p className="texto-multilinea notas">{r.notas}</p>}
                {permisos?.predicacion_privada && <InformacionPrivada conjunto="exhibidores" id={r.id} />}
                {permisos?.participaciones?.exhibidores && r.estado === "publicado" &&
                  <BotonRespuestas id={r.id} seccion="exhibidores" />}{" "}
                {coordinar && r.estado === "publicado" && <button className="boton secundario no-imprimir"
                  onClick={() => coordinar(r)}>Coordinar</button>}{" "}
                {editar && <button className="enlace-boton no-imprimir" onClick={() => editar(r)}
                  aria-label={`Editar ${r.lugar} de ${inicio.slice(0, 5)} a ${fin.slice(0, 5)}`}>Editar</button>}
              </div>)}
            </div>
          </section>;
        })}
        {crear && <button className="enlace-boton no-imprimir"
          onClick={() => crear({ fecha, inicio: "", fin: "" })}>+ Otro turno este día</button>}
      </article>
    ))}
  </div>;
}

function ubicacion(id: number) {
  return { id, lugar: "", nuevo: false, nombre: "", participantes: [] as string[], notas: "" };
}

export function NuevoTurno({ horario, personas, lugares, puedeCrearLugar, volver, verBorradores, onGuardado, puedePublicar }: {
  puedePublicar: boolean;
  horario?: Horario;
  personas: Opcion[];
  lugares: Opcion[];
  puedeCrearLugar: boolean;
  volver: () => void;
  verBorradores?: () => void;
  onGuardado?: () => void;
}) {
  const [franja, setFranja] = useState(horario ?? { fecha: fechaLocal(), inicio: "", fin: "" });
  const lugarInicial = horario?.lugar && lugares.some(l => l.valor === horario.lugar) ? horario.lugar : "";
  const [filas, setFilas] = useState([{ ...ubicacion(1), lugar: lugarInicial }]);
  const [especial, setEspecial] = useState(horario?.especial ?? "");
  const [cupo, setCupo] = useState(String(horario?.cupo ?? 2));
  const [modo, setModo] = useState("una");
  const [hasta, setHasta] = useState("");
  const [dias, setDias] = useState([""]);
  const [horarios, setHorarios] = useState<Franja[]>(horario?.extras ?? []);
  const fechas = modo === "una" ? [] : modo === "lista" ? dias : fechasExtra(franja.fecha, hasta, modo === "semanal" ? 7 : 1);
  const total = filas.length * (fechas.length + 1) * (horarios.length + 1);
  const [quitar, setQuitar] = useState<number>();
  const [altas, setAltas] = useState<Opcion[]>([]);
  const opciones = [...lugares, ...altas];
  const siguiente = useRef(2);
  const descartar = useRef<HTMLDialogElement>(null);
  const [pendiente, setPendiente] = useState(false);
  const [guardando, setGuardando] = useState(false);
  const [guardado, setGuardado] = useState(false);
  const [error, setError] = useState("");
  useCambiosPendientes(pendiente);
  const repetidos = personas.filter(p => filas.filter(f => f.participantes.includes(p.valor)).length > 1);

  function cambiar(id: number, cambio: Partial<ReturnType<typeof ubicacion>>) {
    setFilas(actuales => actuales.map(f => f.id === id ? { ...f, ...cambio } : f));
  }
  async function guardar() {
    if (guardando) return;
    setGuardando(true);
    setError("");
    try {
      const respuesta = await fetch("/api/panel/exhibidores/", {
        method: "POST", credentials: "same-origin",
        headers: { "Content-Type": "application/json", "X-CSRFToken": leerTokenCsrf() },
        body: JSON.stringify({
          fecha: franja.fecha, inicio: franja.inicio, fin: franja.fin,
          fechas, horarios, especial, cupo: Number(cupo),
          ubicaciones: filas.map(f => ({
            ...(f.nuevo ? { nuevo_lugar: f.nombre } : { lugar: f.lugar }),
            participantes: f.participantes, notas: f.notas,
          })),
        }),
      });
      comprobarRespuestaEdicion(respuesta);
      const datos = await respuesta.json();
      if (!respuesta.ok) throw new Error(errorFormulario(datos));
      setAltas(previas => [...previas, ...datos.lugares]);
      setPendiente(false);
      setGuardado(true);
      onGuardado?.();
    } catch (e) {
      setError(mensajeErrorEdicion(e));
    } finally {
      setGuardando(false);
    }
  }
  if (guardado) return <section className="aviso no-imprimir">
    <h2 role="status">Turno guardado en borradores</h2>
    {total > 1 && <p>{total} borradores independientes · {fechas.length + 1} fechas · {horarios.length + 1} horarios</p>}
    <p>{fechaLegible(franja.fecha)} · {franja.inicio.slice(0, 5)} – {franja.fin.slice(0, 5)}</p>
    <ul>{filas.map(f => <li key={f.id}>{f.nuevo ? f.nombre : opciones.find(o => o.valor === f.lugar)?.etiqueta}</li>)}</ul>
    <div className="acciones">
      {verBorradores && <button className="boton" autoFocus onClick={verBorradores}>
        {puedePublicar ? "Revisar borradores para publicar" : "Ver borradores"}
      </button>}
      <button className="boton secundario" onClick={() => {
        setFranja({ fecha: franja.fecha, inicio: "", fin: "" });
        setModo("una");
        setHorarios([]);
        setDias([""]);
        setHasta("");
        setFilas([ubicacion(siguiente.current++)]);
        setGuardado(false);
      }}>Otro turno este día</button>
      <button className="enlace-boton" onClick={volver}>Volver</button>
    </div>
  </section>;

  return <form className="panel-formulario nuevo-turno no-imprimir" onChange={e => {
    if (!(e.target instanceof HTMLInputElement && e.target.type === "search")) setPendiente(true);
  }}
    onSubmit={event => { event.preventDefault(); void guardar(); }}>
    <h2>{horario?.especial !== undefined ? "Predicación especial" : "Nuevo turno de exhibidores"}</h2>
    <fieldset disabled={guardando}>
      <div className="horario-exhibidores">
        {(["fecha", "inicio", "fin"] as const).map(campo => <label key={campo}>
          {{ fecha: "Fecha", inicio: "Desde", fin: "Hasta" }[campo]}
          <input type={campo === "fecha" ? "date" : "time"} required autoFocus={campo === (horario ? "inicio" : "fecha")}
            value={franja[campo]} onChange={e => setFranja({ ...franja, [campo]: e.target.value })} />
        </label>)}
      </div>
      <div className="ex-filtros">
        <label>Repetir
          <select value={modo} onChange={e => setModo(e.target.value)}>
            <option value="una">Solo esta fecha</option><option value="semanal">Cada semana</option>
            <option value="rango">Todos los días</option><option value="lista">Elegir otras fechas</option>
          </select>
        </label>
        {(modo === "semanal" || modo === "rango") && <label>Repetir hasta
          <input type="date" required min={franja.fecha} value={hasta} onChange={e => setHasta(e.target.value)} />
        </label>}
        <label>Personas por punto<input type="number" min="1" max="32767" required value={cupo}
          onChange={e => setCupo(e.target.value)} /></label>
        <label>Nombre del evento especial{horario?.especial === undefined && " (opcional)"}
          <input value={especial} maxLength={120} required={horario?.especial !== undefined} pattern=".*\S.*"
            onChange={e => setEspecial(e.target.value)} /></label>
      </div>
      {modo === "lista" && <div className="ex-filtros">
        {dias.map((dia, i) => <label key={i}>Otra fecha {i + 1}
          <input type="date" value={dia} required onChange={e => setDias(dias.map((d, j) => i === j ? e.target.value : d))} />
          {dias.length > 1 && <button className="enlace-boton" type="button" onClick={() => setDias(dias.filter((_, j) => j !== i))}>Quitar fecha</button>}
        </label>)}
        <button className="boton secundario" type="button" onClick={() => setDias([...dias, ""])}>+ Otra fecha</button>
      </div>}
      {horarios.map((h, i) => <div key={i} className="ex-filtros">
        {(["inicio", "fin"] as const).map(k => <label key={k}>{k === "inicio" ? "Desde" : "Hasta"} · horario {i + 2}
          <input type="time" required value={h[k]} onChange={e => setHorarios(horarios.map((v, j) => i === j ? { ...v, [k]: e.target.value } : v))} />
        </label>)}
        <button className="enlace-boton" type="button" onClick={() => setHorarios(horarios.filter((_, j) => i !== j))}>Quitar horario</button>
      </div>)}
      <button className="enlace-boton" type="button" onClick={() => { setHorarios([...horarios, { inicio: "", fin: "" }]); setPendiente(true); }}>+ Otro horario</button>
      <p>Cada ubicación y sus participantes se repetirán en todas las fechas y horarios. Podés dejar los lugares libres y asignarlos después.</p>
      {fechas.length > 0 && fechas.every(Boolean) && franja.fecha && total <= 500 &&
        <details><summary>Revisar las {fechas.length + 1} fechas</summary>
          <ul>{[franja.fecha, ...fechas].sort().map((d, i) => <li key={i}>{fechaLegible(d)}</li>)}</ul>
        </details>}
      {!!repetidos.length && <p role="status" className="aviso">
        Revisá la selección. En este formulario figuran en más de un lugar a la misma hora: {repetidos.map(p => p.etiqueta).join(", ")}.
      </p>}
      <div className="ubicaciones-exhibidores">
        {filas.map((f, i) => <fieldset key={f.id}>
          <legend>Ubicación {i + 1}</legend>
          <div className="panel-campo">
            {f.nuevo ? <label>Nombre público del lugar
              <input required maxLength={150} value={f.nombre} placeholder="Calle y esquina o punto de encuentro"
                onChange={e => cambiar(f.id, { nombre: e.target.value })} />
              <small className="ayuda">El lugar se creará solo para Exhibidores.</small>
            </label> : <>
              <label htmlFor={`lugar-${f.id}`}>Lugar</label>
              <SelectorOpciones id={`lugar-${f.id}`} etiqueta="Lugar" obligatorio opciones={opciones}
                valor={f.lugar} cambiar={v => cambiar(f.id, { lugar: String(v) })} />
              {horario?.lugar && !lugarInicial && f.id === 1 && !f.lugar && (
                <p className="ayuda">El lugar anterior ya no está disponible para Exhibidores. Elegí otro para el turno nuevo.</p>
              )}
            </>}
            {puedeCrearLugar && <button type="button" className="enlace-boton"
              onClick={() => { cambiar(f.id, { nuevo: !f.nuevo }); setPendiente(true); }}>
              {f.nuevo ? "Elegir de la lista" : "+ Crear lugar al guardar"}
            </button>}
            {!puedeCrearLugar && !opciones.length && <p role="alert">Pedí que agreguen el lugar en Administración → Lugares de Exhibidores.</p>}
          </div>
          <div className="panel-campo">
            <strong>Participantes ({f.participantes.length})</strong>
            {!!f.participantes.length && <p className="ayuda" aria-live="polite">
              {personas.filter(p => f.participantes.includes(p.valor)).map(p => p.etiqueta).join(" · ")}
            </p>}
            <SelectorOpciones id={`participantes-${f.id}`} etiqueta="Participantes" multiple opciones={personas}
              valor={f.participantes} cambiar={v => cambiar(f.id, { participantes: v as string[] })} />
          </div>
          <div className="panel-campo">
            <label>Notas públicas (opcional)
              <textarea rows={2} value={f.notas} onChange={e => cambiar(f.id, { notas: e.target.value })} />
            </label>
          </div>
          {filas.length > 1 && <button type="button" className="enlace-boton"
            onClick={() => {
              if (f.lugar || f.nombre || f.notas || f.participantes.length) {
                setQuitar(i);
                descartar.current?.showModal();
              } else setFilas(filas.filter(fila => fila.id !== f.id));
            }}>Quitar ubicación {i + 1}</button>}
        </fieldset>)}
      </div>
      {error && <p className="aviso error" role="alert">{error}</p>}
      <p className="ayuda" role="status">{guardando ? "Guardando…" : pendiente ? "Cambios sin guardar" : "Se guardará un borrador por ubicación, fecha y horario."}</p>
      <div className="acciones">
        <button type="button" className="boton secundario" disabled={filas.length >= 50} onClick={() => {
          setFilas([...filas, ubicacion(siguiente.current++)]);
          setPendiente(true);
        }}>+ Agregar ubicación</button>
        {total > 500 && <span role="alert">Reducí la selección a 500 borradores por vez.</span>}
        <button className="boton" type="submit" disabled={total > 500}>{total === 1 ? "Guardar borrador" : `Guardar ${total} borradores`}</button>
        <button type="button" className="enlace-boton" onClick={() => {
          if (!pendiente) return volver();
          setQuitar(undefined);
          descartar.current?.showModal();
        }}>Cancelar</button>
      </div>
    </fieldset>
    <dialog ref={descartar} className="historial-asignaciones" aria-labelledby="descartar-turno">
      <h3 id="descartar-turno">{quitar === undefined ? "¿Descartar el turno sin guardar?" :
        `¿Quitar la ubicación ${quitar + 1} y sus asignaciones de este turno?`}</h3>
      <div className="acciones">
        <button type="button" className="boton" onClick={() => descartar.current?.close()}>Seguir editando</button>
        <button type="button" className="boton secundario" onClick={() => {
          if (quitar === undefined) return volver();
          setFilas(filas.filter((_, i) => i !== quitar));
          descartar.current?.close();
        }}>{quitar === undefined ? "Descartar turno" : "Quitar ubicación"}</button>
      </div>
    </dialog>
  </form>;
}
