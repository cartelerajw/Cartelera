import { useState, type ReactNode } from "react";
import { fechaLegible, obtener } from "../lib/cartelera";
import type { Lista, Registro } from "./Panel";
import { EditarTurnos } from "./EditarTurnos";

export async function cargarTurnos(query: URLSearchParams, signal: AbortSignal): Promise<Lista> {
  query.set("vista", "turnos");
  const cargar = () => obtener<Lista>(`/api/panel/exhibidores/?${query}`, signal);
  const primera = await cargar();
  const registros = [...primera.registros];
  // Los lugares anteriores solo viajan con la página que contiene esos turnos.
  const campoLugar = primera.campos.find(c => c.nombre === "lugar");
  const lugares = new Map(campoLugar?.opciones?.map(o => [o.valor, o]));
  let actual = primera;
  const cambio = "La lista de turnos cambió mientras se cargaba. Volvé a intentarlo.";
  while (actual.hay_mas) {
    query.set("pagina", String(actual.pagina + 1));
    const otra = await cargar();
    if (otra.pagina <= actual.pagina || otra.total !== primera.total) throw Error(cambio);
    registros.push(...otra.registros);
    for (const opcion of otra.campos.find(c => c.nombre === "lugar")?.opciones ?? []) {
      if (opcion.inactiva && !lugares.has(opcion.valor)) lugares.set(opcion.valor, opcion);
    }
    actual = otra;
  }
  if (new Set(registros.map(r => r.id)).size !== primera.total) throw Error(cambio);
  if (campoLugar) campoLugar.opciones = Array.from(lugares.values());
  return { ...primera, registros, hay_mas: false };
}

export const filtrosIniciales = {
  buscar: "", desde: "", hasta: "", lugar: "", estado: "", cobertura: "", tipo: "",
  agrupar: "fecha", orden: "fecha", inverso: false,
};

type Filtros = typeof filtrosIniciales;
const normalizar = (s: string) => s.normalize("NFD").replace(/[\u0300-\u036f]/g, "").toLowerCase();
const comparar = new Intl.Collator("es", { numeric: true, sensitivity: "base" }).compare;
const fechaCorta = new Intl.DateTimeFormat("es-UY", { timeZone:"UTC", day:"numeric", month:"short", year:"numeric" });

function Marcar({ ids, seleccion, cambiar, etiqueta, bloqueado }: {
  ids: number[]; seleccion: Set<number>; cambiar: (ids: number[]) => void; etiqueta: string; bloqueado: boolean;
}) {
  const marcados = ids.filter(id => seleccion.has(id)).length;
  return <input type="checkbox" aria-label={etiqueta} disabled={bloqueado || !ids.length}
    ref={el => { if (el) el.indeterminate = marcados > 0 && marcados < ids.length; }}
    checked={!!ids.length && marcados === ids.length}
    onChange={e => {
      const siguientes = new Set(seleccion);
      for (const id of ids) {
        if (e.target.checked) siguientes.add(id);
        else siguientes.delete(id);
      }
      cambiar([...siguientes]);
    }} />;
}

export function ListaTurnos({ lista, filtros, filtrar, seleccion, seleccionar, crear, editar,
  editando, bloqueado, publicar, terminar, soloBorradores, children }: {
  lista: Lista; filtros: Filtros; filtrar: (f: Filtros) => void;
  seleccion: number[]; seleccionar: (ids: number[]) => void;
  crear?: () => void; editar?: (r: Registro) => void; editando?: number;
  bloqueado: boolean; publicar?: () => void; terminar: (mensaje: string) => void;
  soloBorradores: boolean; children: ReactNode;
}) {
  const [abierto, abrir] = useState(false);
  const [mostrarFiltros, mostrar] = useState(false);
  const activos = [filtros.desde, filtros.hasta, filtros.lugar, filtros.estado, filtros.cobertura, filtros.tipo].filter(Boolean).length;
  const opciones = (campo: string) => lista.campos.find(c => c.nombre === campo)?.opciones ?? [];
  const catalogo = (campo: string) => new Map(opciones(campo).map(o => [o.valor, o.etiqueta]));
  const lugares = catalogo("lugar"), personas = catalogo("participantes"), estados = catalogo("estado");
  const patron = normalizar(filtros.buscar.trim());
  const filas = lista.registros.map(r => {
    const d = r.datos;
    const fecha = String(d.fecha);
    const horario = String(d.inicio).slice(0, 5) + " – " + String(d.fin).slice(0, 5);
    const lugar = lugares.get(String(d.lugar)) ?? r.titulo;
    const estado = estados.get(String(d.estado)) || String(d.estado);
    const evento = String(d.especial || "");
    const previstos = r.previstos ?? (Array.isArray(d.participantes) ? d.participantes : []);
    const equipo = previstos.map(id => personas.get(String(id)) ?? "Sin identificar");
    const vacantes = Math.max(0, Number(d.cupo) - equipo.length);
    return { r, fecha, horario, lugar, equipo, evento, estado, vacantes };
  });
  const puntos = new Set(filas.map(f => String(f.r.datos.lugar)));
  const visibles = filas.filter(({ r, fecha, horario, lugar, equipo, evento, vacantes }) =>
    (!patron || normalizar([lugar, evento, ...equipo, horario, r.datos.notas].join(" ")).includes(patron)) &&
    (!filtros.desde || fecha >= filtros.desde) && (!filtros.hasta || fecha <= filtros.hasta) &&
    (!filtros.lugar || String(r.datos.lugar) === filtros.lugar) &&
    (!filtros.estado || filtros.estado === r.datos.estado) &&
    (!filtros.tipo || (filtros.tipo === "especial" ? evento : !evento)) &&
    (!filtros.cobertura || (filtros.cobertura === "libres" ? vacantes > 0
      : filtros.cobertura === "vacios" ? !equipo.length : !vacantes))
  );
  type Fila = typeof filas[number];
  const clave = (f: Fila, campo: string) => {
    switch (campo) {
      case "fecha": return f.fecha;
      case "lugar": return f.lugar;
      case "horario": return f.horario;
      case "estado": return f.estado;
      case "evento": return f.evento || "Turnos habituales";
      case "vacantes": return String(f.vacantes);
      default: return "";
    }
  };
  const ordenar = (a: Fila, b: Fila, campo: string) =>
    comparar(clave(a, campo), clave(b, campo)) * (filtros.inverso ? -1 : 1);
  visibles.sort((a, b) => ordenar(a, b, filtros.agrupar) || ordenar(a, b, filtros.orden)
    || ordenar(a, b, "fecha") || ordenar(a, b, "horario") || comparar(a.lugar, b.lugar));
  const grupos = new Map<string, Fila[]>();
  for (const f of visibles) {
    const k = clave(f, filtros.agrupar);
    if (!grupos.has(k)) grupos.set(k, []);
    grupos.get(k)!.push(f);
  }
  const marcados = new Set(seleccion);
  const editable = (r: Registro) => !!publicar || r.datos.estado === "borrador";
  const elegidos = visibles.filter(f => editable(f.r) && marcados.has(f.r.id)).map(f => f.r);
  const soloBorradoresMarcados = elegidos.every(r => r.datos.estado === "borrador");
  const marcar = (turnos: Fila[], etiqueta: string) =>
    <Marcar ids={turnos.filter(f => editable(f.r) && f.r.datos.estado !== "cancelado").map(f => f.r.id)}
      seleccion={marcados} cambiar={seleccionar} bloqueado={bloqueado} etiqueta={etiqueta} />;
  function cambiar(nuevos: Partial<Filtros>) {
    if (Object.keys(nuevos).some(k => !["orden","agrupar","inverso"].includes(k))) seleccionar([]);
    filtrar({ ...filtros, ...nuevos });
  }
  const criterios = <>
    <option value="fecha">Fecha</option><option value="lugar">Lugar</option>
    <option value="horario">Horario</option><option value="estado">Estado</option>
    <option value="evento">Evento</option>
  </>;
  return <div className="gestion-turnos">
    <div className="barra-turnos buscar-turnos">
      <input type="search" aria-label="Buscar" placeholder="Buscar persona, lugar, evento…" value={filtros.buscar}
        disabled={bloqueado} onChange={e => cambiar({ buscar: e.target.value })} />
      <button className="boton secundario" aria-expanded={mostrarFiltros} aria-controls="opciones-turnos"
        onClick={() => mostrar(!mostrarFiltros)}>Filtros y orden{activos > 0 && ` (${activos})`} {mostrarFiltros ? "▴" : "▾"}</button>
      {(activos > 0 || filtros.buscar) && <button className="enlace-boton" disabled={bloqueado}
        onClick={() => cambiar(filtrosIniciales)}>Limpiar filtros</button>}
      {crear && <button id="panel-crear-registro" className="boton" disabled={bloqueado || !!seleccion.length} onClick={crear}>Nuevo turno</button>}
    </div>
    <div id="opciones-turnos" hidden={!mostrarFiltros}>
    <fieldset className="filtros-turnos" disabled={bloqueado}>
      <legend className="solo-lectores">Filtrar turnos</legend>
      <label>Desde<input type="date" value={filtros.desde} onChange={e => cambiar({ desde: e.target.value })} /></label>
      <label>Hasta<input type="date" value={filtros.hasta} onChange={e => cambiar({ hasta: e.target.value })} /></label>
      <label>Lugar<select value={filtros.lugar} onChange={e => cambiar({ lugar: e.target.value })}>
        <option value="">Todos los lugares</option>
        {opciones("lugar").filter(o => puntos.has(o.valor)).map(o => <option key={o.valor} value={o.valor}>{o.etiqueta}</option>)}
      </select></label>
      {!soloBorradores && <label>Estado<select value={filtros.estado} onChange={e => cambiar({ estado: e.target.value })}>
        <option value="">Todos</option>
        {opciones("estado").filter(o => o.valor).map(o => <option key={o.valor} value={o.valor}>{o.etiqueta}</option>)}
      </select></label>}
      <label>Participantes<select value={filtros.cobertura} onChange={e => cambiar({ cobertura: e.target.value })}>
        <option value="">Todos</option><option value="libres">Con vacantes</option>
        <option value="vacios">Sin asignar</option><option value="llenos">Completos</option>
      </select></label>
      <label>Tipo<select value={filtros.tipo} onChange={e => cambiar({ tipo: e.target.value })}>
        <option value="">Todos</option><option value="habitual">Habituales</option><option value="especial">Especiales</option>
      </select></label>
    </fieldset>
    <div className="barra-turnos">
      <label>Agrupar por<select disabled={bloqueado} value={filtros.agrupar} onChange={e => cambiar({ agrupar: e.target.value })}>
        <option value="">Sin agrupar</option>{criterios}</select></label>
      <label>Ordenar por<select disabled={bloqueado} value={filtros.orden} onChange={e => cambiar({ orden: e.target.value })}>
        {criterios}<option value="vacantes">Vacantes</option></select></label>
      <button className="boton secundario" disabled={bloqueado} onClick={() => cambiar({ inverso: !filtros.inverso })}>
        {filtros.inverso ? "↓ Descendente" : "↑ Ascendente"}</button>
    </div>
    </div>
    {filtros.hasta && filtros.desde > filtros.hasta
      ? <p className="aviso error" role="alert">La fecha final debe ser igual o posterior a la inicial.</p>
      : !visibles.length && <p role="status">No hay turnos para esta consulta.</p>}
    <div className="barra-turnos seleccion-turnos">
      <label>{editar && marcar(visibles, "Seleccionar todos los turnos filtrados")}
        <span role="status">{visibles.length} de {filas.length} turnos{elegidos.length > 0 && ` · ${elegidos.length} seleccionados`}</span>
      </label>
      {editar && elegidos.length > 0 && <>
        <button className="boton" disabled={bloqueado || elegidos.length > 500} onClick={() => abrir(true)}>Editar seleccionados</button>
        {publicar && soloBorradoresMarcados && <button className="boton secundario" disabled={bloqueado || elegidos.length > 50}
          onClick={publicar}>Publicar seleccionados ({elegidos.length})</button>}
        <button className="enlace-boton" disabled={bloqueado} onClick={() => seleccionar([])}>Quitar selección</button>
        {elegidos.length > 500 && <span>Elegí hasta 500 turnos para editar.</span>}
        {publicar && soloBorradoresMarcados && elegidos.length > 50 && <span>Podés publicar hasta 50 borradores por vez.</span>}
      </>}
    </div>
    {abierto && <EditarTurnos seleccion={elegidos} lista={lista}
      cerrar={() => abrir(false)} terminar={terminar} />}
    {[...grupos].map(([k, turnos]) => {
      const titulo = filtros.agrupar === "fecha" ? fechaLegible(k) : k;
      return <section key={k} className="grupo-turnos">
        {titulo && <h3><label>{editar && marcar(turnos, "Seleccionar grupo " + titulo)}{titulo} <small>({turnos.length})</small></label></h3>}
        {turnos.map(f => {
          const { r, fecha, horario, lugar, equipo, evento, estado, vacantes } = f;
          return <div key={r.id} id={`registro-panel-exhibidores-${r.id}`}>
            <div className="fila-turno" data-seleccion={marcados.has(r.id)}>
              {editar && editable(r) && r.datos.estado !== "cancelado" ?
                marcar([f],
                  (soloBorradores && publicar ? "Seleccionar para publicar: " : "Seleccionar turno ") + r.titulo) : <span />}
              <div><strong>{horario}</strong>{filtros.agrupar !== "fecha" && <small>{fechaCorta.format(new Date(fecha))}</small>}</div>
              <div>{lugar}{evento && <small>{evento}</small>}{!!r.datos.lluvia && <small>Aviso de lluvia</small>}</div>
              <div>{equipo.join(", ") || "Sin asignar"}<small>{equipo.length} de {String(r.datos.cupo)} previstos{vacantes > 0 && ` · ${vacantes} libre${vacantes > 1 ? "s" : ""}`}</small></div>
              <span>{estado}</span>
              {editar && editable(r) && <button className="enlace-boton admin-lapiz" disabled={bloqueado || !!seleccion.length}
                aria-label={`Editar ${r.titulo}`} onClick={() => editar(r)}>Editar</button>}
              {!!r.datos.notas && <small className="nota-turno">{String(r.datos.notas)}</small>}
            </div>
            {editando === r.id && children}
          </div>;
        })}
      </section>;
    })}
  </div>;
}
