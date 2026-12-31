import { createContext, useContext, useMemo, type ReactNode } from "react";
import {
  agruparPorSalida, comprobarHorarioSalidas, consultaHorarioSalidas, detalleAvisosSalida, maximoSalidasHorario,
} from "../lib/horarioSalidas";
import { useCoincidencias } from "../lib/useCoincidencias";
import type { Catalogos, Documento } from "./EditorPredicacion";
import "./CoincidenciasReunion.css";

const Horarios = createContext<{
  doc: Documento;
  grupos: ReturnType<typeof agruparPorSalida>;
} | null>(null);

export function AvisosHorarioSalidas({ doc, personas, irASalida, children }: {
  doc: Documento | null;
  personas: Catalogos["personas"];
  irASalida: (indice: number) => void;
  children: ReactNode;
}) {
  const consulta = doc && consultaHorarioSalidas(doc);
  // Cancelar o retirar una salida puede cambiar su estado sin cambiar el cuerpo de la consulta.
  const resultado = useCoincidencias(consulta, comprobarHorarioSalidas, doc?.version);
  const datos = resultado?.coincidencias;
  const grupos = useMemo(() => agruparPorSalida(datos ?? []), [datos]);
  const indices = [...grupos.keys()].sort((a, b) => a - b);
  const limite = doc && doc.filas.length > maximoSalidasHorario;

  function enlace(i: number) {
    if (!doc) return null;
    const fila = doc.filas[i];
    const afectados = new Set(grupos.get(i)?.map(c => c.persona));
    const nombres = [...afectados].map(id =>
      personas.find(p => p.id === id)?.nombre ?? (fila.conductor === id ? "Conductor" : "Auxiliar"));
    return <>
      <button type="button" className="enlace-boton" onClick={() => irASalida(i)}>
        Salida {i + 1} · {fila.fecha.slice(5).split("-").reverse().join("/")} · {fila.hora.slice(0, 5)}
      </button>{" · "}{nombres.join(", ")}
    </>;
  }

  return <Horarios.Provider value={doc && { doc, grupos }}>
    <div role="status" className={limite || datos === null || indices.length ? "coincidencias-reunion" : "ayuda"}>
      {limite && <>Se pueden comprobar los horarios de hasta {maximoSalidasHorario} salidas por semana.</>}
      {resultado && datos === null && <>
        No se pudieron comprobar los horarios. Podés seguir editando.{" "}
        <button type="button" className="enlace-boton" onClick={resultado.reintentar}>Reintentar</button>
      </>}
      {indices.length === 1 && <>Coincidencia de horario · {enlace(indices[0])}</>}
      {indices.length > 1 && <details>
        <summary>{indices.length} salidas con coincidencias de horario</summary>
        <ul>{indices.map(i => <li key={i}>{enlace(i)}</li>)}</ul>
      </details>}
      {consulta && datos !== null && <div className="ayuda">Solo se comprueba la hora de inicio de cada salida.</div>}
    </div>
    {children}
  </Horarios.Provider>;
}

export function AvisoHorarioSalida({ fila, persona, campo }: {
  fila: number;
  persona: number | null;
  campo: "conductor" | "auxiliar";
}) {
  const actual = useContext(Horarios);
  const avisos = actual?.grupos.get(fila)?.filter(c => c.persona === persona);
  const id = `horario-salida-${fila}-${campo}`;
  if (!actual || !avisos?.length) return <span hidden id={id} />;
  const fecha = actual.doc.filas[fila].fecha;
  return <small id={id} className="coincidencia-persona">
    Coincide con {detalleAvisosSalida(avisos, fecha)}
  </small>;
}
