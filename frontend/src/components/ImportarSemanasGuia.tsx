import { useEffect, useRef, useState } from "react";
import { createPortal } from "react-dom";
import { fechaLegible, perfil, sumarDias } from "../lib/cartelera";
import { altaConfirmada, comprobarGuia, enviarGuia, RechazoGuia, type Alta, type Lote } from "../lib/guia";
import { useGuia, type Semana } from "./ImportadorGuia";
import "./ImportarSemanasGuia.css";

type Acciones = { actualizar: () => void; editar?: (id: number, loteGuia: number[]) => void };
type Opciones = { incluir?: boolean; fecha?: string; hora?: string };
type Fase = "inicio" | "guardando" | "comprobando" | "pendiente" | "revisar";
const pausasConsulta = [0, 1500, 4000];

const dias = ["Lunes", "Martes", "Miércoles", "Jueves", "Viernes", "Sábado", "Domingo"];
const fechas = new Intl.DateTimeFormat("es-UY", { timeZone: "UTC", day: "numeric", month: "short", year: "numeric" });

function Progreso({ cantidad, comprobando }: { cantidad: number; comprobando: boolean }) {
  const [segundos, setSegundos] = useState(0);
  useEffect(() => {
    const inicio = Date.now();
    const reloj = window.setInterval(() => setSegundos(Math.floor((Date.now() - inicio) / 1000)), 1000);
    return () => window.clearInterval(reloj);
  }, []);
  return <div className="guia-progreso">
    <strong role="status">{comprobando ? "Comprobando el guardado…" :
      cantidad === 1 ? "Guardando 1 borrador…" : `Guardando ${cantidad} borradores…`}</strong>
    <progress aria-label="Creación de borradores" />
    {segundos >= 5 && <small className="ayuda">
      <span aria-hidden="true">{segundos} s · </span>No hace falta enviar la Guía de nuevo.
    </small>}
  </div>;
}

function Partes({ semana, minutos }: { semana: Semana; minutos: string }) {
  const puestos = semana.partes.reduce((n, p) => n + p.asignaciones.length, 0);
  return <details className="guia-partes">
    <summary>Ver partes · {puestos} puestos · pág. {semana.paginas.join(", ")}</summary>
    <ul>
      {semana.partes.map((p, i) => {
        const duracion = p.duracion_minutos ?? (p.tipo_actividad === "cancion" ? minutos : null);
        return <li key={i}>
          {semana.partes[i - 1]?.seccion !== p.seccion && <strong>{p.seccion}</strong>}
          <div>{p.titulo}{duracion ? ` · ${duracion} min` : duracion === "" && " · Duración pendiente"}</div>
          {p.asignaciones.length > 0 && <div className="ayuda">{p.asignaciones.map(a => a.rol).join(" · ")}</div>}
          {p.texto && <details><summary>Referencia y detalles</summary>{p.texto}</details>}
        </li>;
      })}
    </ul>
  </details>;
}

export function ImportarSemanasGuia(acciones: Acciones) {
  const [abierto, setAbierto] = useState(false);
  return <>
    <button type="button" className="boton secundario" aria-haspopup="dialog" onClick={() => setAbierto(true)}>
      Importar Guía (PDF)
    </button>
    {abierto && createPortal(<DialogoGuia {...acciones} cerrar={() => setAbierto(false)} />, document.body)}
  </>;
}

function DialogoGuia({ actualizar, editar, cerrar }: Acciones & { cerrar: () => void }) {
  const dialogo = useRef<HTMLDialogElement>(null);
  const contenido = useRef<HTMLDivElement>(null);
  const solicitud = useRef<AbortController | null>(null);
  const temporizador = useRef<number | undefined>(undefined);
  const lotePendiente = useRef<Lote | null>(null);
  const guia = useGuia();
  const { resultado, archivo, anio } = guia;
  const [dia, setDia] = useState(4);
  const [hora, setHora] = useState(perfil.entre_semana);
  const [minutos, setMinutos] = useState("");
  const [opciones, setOpciones] = useState<Record<string, Opciones>>({});
  const [fase, setFase] = useState<Fase>("inicio");
  const guardando = fase === "guardando" || fase === "comprobando";
  const [error, setError] = useState("");
  const [alta, setAlta] = useState<Alta>();
  useEffect(() => {
    dialogo.current?.showModal();
    return () => {
      window.clearTimeout(temporizador.current);
      lotePendiente.current = null;
      solicitud.current?.abort();
      solicitud.current = null;
    };
  }, []);
  useEffect(() => {
    if (contenido.current) contenido.current.scrollTop = 0;
    if (resultado || error) contenido.current?.focus();
  }, [resultado, error, alta]);

  const filas = (resultado?.semanas ?? []).map(semana => {
    const { inicio, fin } = semana;
    const opcion = opciones[inicio];
    const disponible = semana.existentes.length === 0;
    const incluir = disponible && (opcion?.incluir ?? true);
    const fecha = opcion?.fecha ?? sumarDias(inicio, dia);
    const horaReunion = opcion?.hora ?? hora;
    const invalida = incluir && (!horaReunion || fecha < inicio || fecha > fin);
    return { semana, inicio, fin, disponible, incluir, fecha, hora: horaReunion, invalida };
  });
  const disponibles = filas.filter(f => f.disponible).length;
  const seleccion = filas.filter(f => f.incluir).map(({ inicio, fecha, hora }) => ({ inicio, fecha, hora }));
  const cantidad = seleccion.length;
  const duracionValida = !minutos || (/^\d+$/.test(minutos) && Number(minutos) >= 1 && Number(minutos) <= 32767);
  const crearHabilitado = cantidad > 0 && duracionValida && !filas.some(f => f.invalida) && !!resultado?.revision;
  const avisos = [...new Set(resultado?.semanas.flatMap(s => s.advertencias))]
    .filter(a => !/canción intermedia/i.test(a));
  const complementos = resultado?.advertencias.filter(a => a.startsWith("Página ")) ?? [];

  function modificar(inicio: string, cambios: Opciones) {
    setOpciones(prev => ({ ...prev, [inicio]: { ...prev[inicio], ...cambios } }));
  }
  function cambiarArchivo() {
    setError("");
    setOpciones({});
    guia.reiniciar();
  }
  function crear() {
    if (lotePendiente.current || !crearHabilitado || !archivo || !resultado) return;
    const lote = { revision: resultado.revision, seleccion, minutosIntermedia: minutos };
    lotePendiente.current = lote;
    setError("");
    void enviar(lote, 0);
  }
  // Solo el paso inicial crea borradores. A partir de ahí consultamos el mismo lote.
  async function enviar(lote: Lote, paso: number) {
    if (solicitud.current || !archivo || lotePendiente.current !== lote) return;
    const controller = new AbortController();
    solicitud.current = controller;
    const crearLote = paso === 0;
    setFase(crearLote ? "guardando" : "comprobando");
    temporizador.current = window.setTimeout(() => controller.abort(), crearLote ? 25000 : 5000);
    let datos: unknown;
    try {
      datos = crearLote ? await enviarGuia(archivo, anio, controller.signal, lote)
        : await comprobarGuia(lote, controller.signal);
    } catch (e) {
      if (solicitud.current !== controller) return;
      if (e instanceof RechazoGuia) {
        if (crearLote) {
          lotePendiente.current = null;
          setError(e.message);
          setFase("inicio");
        } else setFase("revisar");
        return;
      }
    } finally {
      window.clearTimeout(temporizador.current);
      solicitud.current = null;
    }
    if (lotePendiente.current !== lote) return;
    if (altaConfirmada(datos, lote)) {
      lotePendiente.current = null;
      setAlta(datos);
      setFase("inicio");
      actualizar();
      return;
    }
    const espera = pausasConsulta[paso];
    if (espera === undefined) {
      setFase("pendiente");
      return;
    }
    setFase("comprobando");
    temporizador.current = window.setTimeout(() => void enviar(lote, paso + 1), espera);
  }
  return <dialog ref={dialogo} className="historial-asignaciones guia-lote no-imprimir"
    aria-labelledby="guia-lote-titulo" onClose={() => {
      cerrar();
      if (lotePendiente.current) actualizar();
    }} onCancel={e => { if (guardando) e.preventDefault(); }}>
    <h2 id="guia-lote-titulo">Importar Guía (PDF)</h2>
    <div className="guia-contenido" ref={contenido} tabIndex={-1}>
      {alta ? <>
        <p role="status"><strong>{alta.creados === 1 ? "Se creó 1 borrador." : `Se crearon ${alta.creados} borradores.`}</strong> No se publicó nada.</p>
        <p>Los puestos quedaron pendientes. {editar && "Podés abrir cada reunión acá o desde «Ver borradores»."}</p>
        {alta.programas.map(p => <div key={p.id} className="guia-creada">
          <span>{fechaLegible(p.fecha)}</span>
          {editar && <button type="button" className="enlace-boton"
            onClick={() => { dialogo.current?.close(); editar(p.id, alta.programas.map(programa => programa.id)); }}>Asignar participantes</button>}
        </div>)}
      </> : <>
        <div hidden={!!resultado}>
          <p>Elegí la Guía de actividades en español. Vas a poder revisar las partes y los puestos antes de crear un borrador por semana.</p>
          <fieldset className="guia-archivo" disabled={guia.ocupado}>{guia.campos}</fieldset>
          {guia.error && <p role="alert" className="aviso error">{guia.error}</p>}
          {guia.ocupado && <p role="status">Leyendo el PDF…</p>}
        </div>
        {resultado && <fieldset disabled={fase !== "inicio"}>
          <div className="guia-archivo-elegido">
            <span>{archivo?.name} · {anio}</span>
            <button type="button" className="enlace-boton" onClick={cambiarArchivo}>Cambiar PDF o año</button>
          </div>
          {error && <div role="alert" className="aviso error">{error}{" "}
            <button type="button" className="enlace-boton" onClick={() => { cambiarArchivo(); void guia.analizar(); }}>
              Volver a analizar
            </button>
          </div>}
          <p role="status"><strong>{filas.length === 1 ? "1 semana reconocida" : `${filas.length} semanas reconocidas`}</strong>
            {disponibles < filas.length && ". Las semanas con programa se excluyen para evitar duplicados."}</p>
          {resultado.advertencias.filter(a => !a.startsWith("Página ")).map(a => <p key={a} className="aviso">{a}</p>)}
          {!resultado.revision && <p role="alert">El servidor todavía no permite crear varias reuniones desde la Guía.</p>}
          {disponibles > 0 && <>
            <div className="guia-horario">
              <label>Día habitual
                <select value={dia} onChange={e => setDia(Number(e.target.value))}>
                  {dias.map((d, i) => <option key={d} value={i}>{d}</option>)}
                </select>
              </label>
              <label>Hora habitual
                <input type="time" value={hora} onChange={e => setHora(e.target.value)} />
              </label>
              <label>Minutos de la canción intermedia
                <input type="number" min="1" max="32767" value={minutos} placeholder="Opcional" aria-invalid={!duracionValida}
                  onChange={e => setMinutos(e.target.value)} />
              </label>
            </div>
            <p className="ayuda">Podés ajustar cada fecha y hora por separado. Si dejás los minutos en blanco, la duración de la canción intermedia queda pendiente.</p>
            {!duracionValida && <p role="alert">Ingresá una cantidad entera de minutos entre 1 y 32767.</p>}
          </>}
          {(avisos.length > 0 || complementos.length > 0) && <details className="guia-avisos">
            <summary>Avisos y páginas complementarias</summary>
            <ul>{[...avisos, ...complementos].map(a => <li key={a}>{a}</li>)}</ul>
          </details>}
          {disponibles > 0 && <label className="guia-marcar">
            <input type="checkbox" checked={cantidad === disponibles}
              ref={el => { if (el) el.indeterminate = cantidad > 0 && cantidad < disponibles; }}
              onChange={e => {
                const incluir = e.target.checked;
                setOpciones(Object.fromEntries(filas.map(f => [f.inicio, { ...opciones[f.inicio], incluir }])));
              }} />
            Todas las semanas disponibles ({disponibles})
          </label>}
          {filas.map(({ inicio, fin, semana, fecha, hora: h, disponible, incluir, invalida }) => {
            const rango = fechas.formatRange(new Date(inicio), new Date(fin));
            const fechaHabitual = sumarDias(inicio, dia);
            const excepcion = opciones[inicio]?.fecha != null || opciones[inicio]?.hora != null;
            return <section key={inicio} className="guia-semana" aria-label={rango}>
              <div className="guia-fila">
                <div>
                  <label className="guia-marcar">
                    <input type="checkbox" disabled={!disponible} checked={incluir}
                      onChange={e => modificar(inicio, { incluir: e.target.checked })} />
                    {rango}
                  </label>
                  <span className="ayuda">{semana.referencia}</span>
                </div>
                {disponible ? <div className="guia-fecha">
                  <label>Fecha<input type="date" aria-label={`Fecha de la semana ${rango}`} disabled={!incluir}
                    value={fecha} min={inicio} max={fin}
                    onChange={e => modificar(inicio, { fecha: e.target.value === fechaHabitual ? undefined : e.target.value })} /></label>
                  <label>Hora<input type="time" aria-label={`Hora de la semana ${rango}`} disabled={!incluir}
                    value={h} onChange={e => modificar(inicio, { hora: e.target.value === hora ? undefined : e.target.value })} /></label>
                </div> : <span>Ya existe un programa · {semana.existentes.map(r => `${fechaLegible(r.fecha)} (${r.estado})`).join(", ")}</span>}
              </div>
              {invalida && <p role="alert">Completá la hora y elegí una fecha dentro de esta semana.</p>}
              {disponible && excepcion && <button type="button" className="enlace-boton"
                onClick={() => modificar(inicio, { fecha: undefined, hora: undefined })}>Restablecer día y hora habituales</button>}
              <Partes semana={semana} minutos={duracionValida ? minutos : ""} />
            </section>;
          })}
        </fieldset>}
      </>}
    </div>
    <div className="acciones guia-acciones">
      {guardando ? <Progreso cantidad={cantidad} comprobando={fase === "comprobando"} /> :
        fase === "pendiente" || fase === "revisar" ? <>
          <p role="alert" className="guia-pendiente">
            {fase === "pendiente" ? "No se pudo confirmar el guardado. Comprobalo cuando tengas conexión o cerrá y revisá los borradores."
              : "Ya no se puede comprobar el guardado desde acá. Cerrá y revisá los borradores antes de volver a importar."}
          </p>
          <button type="button" className={fase === "revisar" ? "boton" : "boton secundario"}
            autoFocus={fase === "revisar"} onClick={() => dialogo.current?.close()}>Cerrar</button>
          {fase === "pendiente" && <button type="button" className="boton" autoFocus onClick={() => {
            if (lotePendiente.current) void enviar(lotePendiente.current, pausasConsulta.length);
          }}>Comprobar guardado</button>}
        </> : <>
          {resultado && !alta && disponibles > 0 && <span className="ayuda">No se publicará nada.</span>}
          <button type="button" className="boton secundario"
            onClick={() => dialogo.current?.close()}>{alta || (resultado && !disponibles) ? "Listo" : "Cancelar"}</button>
          {!resultado && <button type="button" className="boton" disabled={!guia.puedeAnalizar || guia.ocupado}
            onClick={() => void guia.analizar()}>Analizar Guía</button>}
          {resultado && !alta && disponibles > 0 && <button className="boton" type="button" disabled={!crearHabilitado}
            onClick={crear}>{cantidad === 1 ? "Crear 1 borrador" : `Crear ${cantidad} borradores`}</button>}
        </>}
    </div>
  </dialog>;
}
