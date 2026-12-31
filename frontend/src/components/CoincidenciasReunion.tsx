import { createContext, useContext, type ReactNode } from "react";
import { alcancePublica, comprobarCoincidencias, consultaCoincidencias, detalleHorario, type Coincidencia } from "../lib/coincidencias";
import { useCoincidencias } from "../lib/useCoincidencias";
import type { Documento } from "./EditorReunion";
import "./CoincidenciasReunion.css";

const Horarios = createContext<{
  fecha: string;
  alcance: string;
  coincidencias: Coincidencia[] | null;
  reintentar: () => void;
} | null>(null);

export function ProveedorCoincidencias({ doc, children }: { doc: Documento | null; children: ReactNode }) {
  const consulta = doc && consultaCoincidencias(doc);
  const resultado = useCoincidencias(consulta, comprobarCoincidencias);
  const actual = doc && resultado ? { ...resultado, alcance: alcancePublica(doc), fecha: doc.fecha } : null;
  return <Horarios.Provider value={actual}>{children}</Horarios.Provider>;
}

export function useAvisoPersona(persona: number | null) {
  const actual = useContext(Horarios);
  if (!actual?.coincidencias || !persona) return null;
  const avisos = actual.coincidencias.filter(c => c.persona === persona);
  if (!avisos.length) return null;
  return "Coincide con " + avisos.map(c => detalleHorario(c, actual.fecha)).join(" y ");
}

export function CoincidenciasReunion({ personas }: { personas: { id: number; nombre: string }[] }) {
  const actual = useContext(Horarios);
  return (
    <div className="coincidencias-reunion no-imprimir" role="status">
      <Resumen personas={personas} />
      {actual?.alcance && actual.coincidencias && <div className="ayuda">{actual.alcance}</div>}
    </div>
  );
}

function Resumen({ personas }: { personas: { id: number; nombre: string }[] }) {
  const actual = useContext(Horarios);
  if (!actual) return null;
  const { coincidencias, reintentar, fecha } = actual;
  if (!coincidencias) return (
    <>
      No se pudieron comprobar los horarios. Podés seguir editando.{" "}
      <button type="button" className="enlace-boton" onClick={reintentar}>Reintentar</button>
    </>
  );
  if (!coincidencias.length) return null;

  const nombres = new Map(personas.map(p => [p.id, p.nombre]));
  function detalle(c: Coincidencia) {
    return (
      <>
        <strong>{nombres.get(c.persona) || "Participante"}</strong> · {detalleHorario(c, fecha)}
      </>
    );
  }
  if (coincidencias.length === 1) return <>Coincidencia de horario · {detalle(coincidencias[0])}</>;
  return (
    <details>
      <summary>{coincidencias.length} coincidencias de horario</summary>
      <ul>
        {coincidencias.map((c, i) => <li key={i}>{detalle(c)}</li>)}
      </ul>
    </details>
  );
}
