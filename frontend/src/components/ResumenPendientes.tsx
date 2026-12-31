import { useEffect, useState } from "react";
import { fechaLegible, obtener, type Permisos } from "../lib/cartelera";
import { accionesPendiente, area, categorias, detalle, totales, type Categoria, type Pendiente, type ResultadoPendientes } from "../lib/pendientes";
import { BotonAvisos } from "./BotonAvisos";
import { BotonRespuestas } from "./BotonRespuestas";
import { BotonAvisosTurno } from "./ArreglosExhibidores";
import "./ResumenPendientes.css";

const porPagina = 6;
const corto = new Intl.DateTimeFormat("es-UY", { day: "numeric", month: "short", timeZone: "UTC" });
const fechaCorta = (dia: string) => corto.format(new Date(dia + "T12:00:00Z"));
const opciones = Object.keys(categorias) as Categoria[];

export function ResumenPendientes({ activo, permisos, abrir }: {
  activo: boolean; permisos: Permisos; abrir: (fila: Pendiente) => void;
}) {
  const [dias, cambiarDias] = useState("30");
  const [revision, actualizar] = useState(0);
  const [datos, mostrar] = useState<ResultadoPendientes>();
  const [error, fallar] = useState(false);
  const [cargando, esperar] = useState(true);
  const [seleccion, elegir] = useState<Categoria | "todos" | null>(null);
  const [programa, filtrar] = useState("");
  const [limite, ampliar] = useState(porPagina);
  const recargar = () => actualizar(n => n + 1);

  useEffect(() => {
    if (!activo) return;
    const controller = new AbortController();
    esperar(true);
    fallar(false);
    obtener<ResultadoPendientes>("/api/panel/pendientes/?dias=" + dias, controller.signal)
      .then(respuesta => {
        if (!controller.signal.aborted) mostrar(respuesta);
      })
      .catch(() => {
        if (!controller.signal.aborted) {
          mostrar(undefined);
          fallar(true);
        }
      })
      .finally(() => { if (!controller.signal.aborted) esperar(false); });
    return () => controller.abort();
  }, [dias, revision, activo]);

  const filas = datos?.filas ?? [];
  const disponibles = opciones.filter(c => datos?.categorias[c]);
  if (datos && !disponibles.length) return null;
  const total = totales(filas);
  const abierto = seleccion && (seleccion === "todos" || disponibles.includes(seleccion)) ? seleccion : null;
  const lista = abierto && abierto !== "todos" ? filas.filter(f => f[abierto]) : filas;
  const areas = [...new Set(lista.map(area))].sort((a, b) => a.localeCompare(b, "es"));
  const filtro = areas.includes(programa) ? programa : "";
  const visibles = filtro ? lista.filter(f => area(f) === filtro) : lista;

  function cambiar(categoria: typeof seleccion) {
    elegir(abierto === categoria ? null : categoria);
    filtrar("");
    ampliar(porPagina);
  }

  return <section className="pendientes-panel" aria-labelledby="titulo-pendientes" aria-busy={cargando}>
    <div className="pendientes-cabecera">
      <h2 id="titulo-pendientes" tabIndex={-1}>Pendientes</h2>
      <select aria-label="Período de pendientes" value={dias} onChange={e => {
        cambiarDias(e.target.value);
        mostrar(undefined);
        ampliar(porPagina);
      }}>
        {[7, 30, 90].map(n => <option key={n} value={n}>{n} días</option>)}
      </select>
      <button type="button" className="pendientes-actualizar" aria-label="Actualizar pendientes"
        title="Actualizar pendientes" onClick={recargar} disabled={cargando}>
        <svg viewBox="0 0 24 24" aria-hidden="true"><path d="M20 11a8 8 0 1 0-1.7 6M20 5v6h-6" /></svg>
      </button>
    </div>
    {error ? <p role="alert">No se pudieron consultar los pendientes.{" "}
      <button type="button" className="enlace-boton" onClick={recargar}>Reintentar</button>
    </p> : !datos ? <p role="status">Consultando pendientes…</p> :
      !filas.length ? <p role="status">No hay pendientes en tus áreas del {fechaCorta(datos.desde)} al {fechaCorta(datos.hasta)}.</p> :
      <>
        <div className="pendientes-categorias">
          {disponibles.map(c => <button type="button" key={c} className="pendientes-categoria"
            data-categoria={total[c] ? c : undefined}
            aria-expanded={abierto === c} aria-controls="lista-pendientes"
            onClick={() => cambiar(c)}>
            <strong>{total[c]}</strong>
            <span>{categorias[c]}{c === "por_confirmar" && <small>Próximas 48 h</small>}</span>
          </button>)}
        </div>
        <div className="pendientes-pie">
          <span>{fechaCorta(datos.desde)} – {fechaCorta(datos.hasta)}</span>
          <button type="button" className="enlace-boton" aria-expanded={!!abierto}
            aria-controls="lista-pendientes" onClick={() => cambiar(abierto ? null : "todos")}>
            {abierto ? "Ocultar lista" : "Ver todos"}
          </button>
        </div>
        <div id="lista-pendientes" hidden={!abierto}>
          {abierto && <>
            <div className="pendientes-filtros">
              <h3>{abierto === "todos" ? "Todos los pendientes" : categorias[abierto]}</h3>
              {areas.length > 1 && <select aria-label="Filtrar pendientes por área" value={filtro}
                onChange={e => { filtrar(e.target.value); ampliar(porPagina); }}>
                <option value="">Todas las áreas</option>
                {areas.map(a => <option key={a}>{a}</option>)}
              </select>}
            </div>
            {abierto === "reemplazos" && <p className="ayuda">Estas personas indicaron que no pueden participar. Consultá las respuestas antes de cambiar el programa.</p>}
            {abierto === "por_confirmar" && <p className="ayuda">Asignaciones sin respuesta de personas con cuenta activa para las próximas 48 horas.</p>}
            {abierto === "vacantes" && <p className="ayuda">Se incluyen los puestos necesarios y los que faltan definir. Los opcionales quedan fuera.</p>}
            {abierto === "revisar" && <p className="ayuda">Falta una ficha, un contacto válido o autorización para avisar. Revisá cada caso antes de coordinarlo.</p>}
            {!visibles.length && <p role="status">No quedan pendientes en esta categoría.</p>}
            {visibles.slice(0, limite).map(fila => {
              const id = "pendiente-" + fila.tarea + "-" + fila.id;
              const { respuestas, edicion, avisos } = accionesPendiente(fila, abierto);
              return <article key={id} className="pendientes-fila" aria-labelledby={id + "-titulo"}>
                <time dateTime={fila.fecha} title={fechaLegible(fila.fecha)}>
                  {fila.fecha === datos.desde ? "Hoy" : fechaCorta(fila.fecha)} {fila.hora}
                  {fila.fecha < datos.desde && <small> · Vigente</small>}
                </time>
                <div>
                  <h4 id={id + "-titulo"}>{area(fila)}{fila.titulo && " · " + fila.titulo}</h4>
                  <small>{detalle(fila)}</small>
                </div>
                <div className="pendientes-acciones">
                  {respuestas && permisos.participaciones?.[respuestas] &&
                    <BotonRespuestas id={fila.id} seccion={respuestas} alCerrar={recargar} />}
                  {edicion &&
                    <button className="enlace-boton" type="button" id={id} onClick={() => abrir(fila)}>
                      {edicion}
                    </button>}
                  {avisos && (fila.tarea === "exhibidores"
                    ? <BotonAvisosTurno id={fila.id} fecha={fila.fecha} permisos={permisos} alCerrar={recargar} />
                    : <BotonAvisos id={fila.id} seccion={fila.tarea === "salidas" ? "predicacion" : "reuniones"} alCerrar={recargar} />)}
                </div>
              </article>;
            })}
            {visibles.length > limite && <button type="button" className="enlace-boton"
              onClick={() => ampliar(n => n + porPagina)}>Ver más ({visibles.length - limite})</button>}
          </>}
        </div>
      </>}
  </section>;
}
