import { createContext, useContext, useEffect, useState, type ReactNode } from "react";
import { alcancePublica, comprobarCoincidencias, consultaCoincidencias, type Coincidencia } from "../lib/coincidencias";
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
  const [resultado, setResultado] = useState<{ consulta: string; datos: Coincidencia[] | null } | null>(null);
  const [intento, setIntento] = useState(0);

  useEffect(() => {
    setResultado(null);
    if (!consulta) return;
    const controlador = new AbortController();
    const espera = window.setTimeout(async () => {
      try {
        const signal = AbortSignal.any([controlador.signal, AbortSignal.timeout(15_000)]);
        const datos = await comprobarCoincidencias(consulta, signal);
        if (!controlador.signal.aborted) setResultado({ consulta, datos });
      } catch {
        if (!controlador.signal.aborted) setResultado({ consulta, datos: null });
      }
    }, 350);
    return () => {
      window.clearTimeout(espera);
      controlador.abort();
    };
  }, [consulta, intento]);

  const actual = doc && resultado && resultado.consulta === consulta ? {
    alcance: alcancePublica(doc),
    fecha: doc.fecha, coincidencias: resultado.datos, reintentar: () => setIntento(i => i + 1),
  } : null;
  return <Horarios.Provider value={actual}>{children}</Horarios.Provider>;
}

function detalleHorario(c: Coincidencia, fecha: string) {
  const dia = c.fecha === fecha ? "" : c.fecha.split("-").reverse().join("/") + " · ";
  const horas = c.fin ? `${c.inicio}–${c.fin}` : c.inicio;
  return `${c.actividad} · ${dia}${horas} (${c.estado})`;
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
