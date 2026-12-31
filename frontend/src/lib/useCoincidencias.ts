import { useEffect, useState } from "react";
import type { Coincidencia } from "./coincidencias";

export function useCoincidencias<T extends Coincidencia>(
  consulta: string | null,
  comprobar: (consulta: string, signal: AbortSignal) => Promise<T[]>,
  version = "",
) {
  const [resultado, setResultado] = useState<{ consulta: string; version: string; datos: T[] | null } | null>(null);
  const [intento, setIntento] = useState(0);

  useEffect(() => {
    setResultado(null);
    if (!consulta) return;
    const controlador = new AbortController();
    const espera = window.setTimeout(async () => {
      try {
        const signal = AbortSignal.any([controlador.signal, AbortSignal.timeout(15_000)]);
        const datos = await comprobar(consulta, signal);
        if (!controlador.signal.aborted) setResultado({ consulta, version, datos });
      } catch {
        if (!controlador.signal.aborted) setResultado({ consulta, version, datos: null });
      }
    }, 350);
    return () => {
      window.clearTimeout(espera);
      controlador.abort();
    };
  }, [consulta, comprobar, version, intento]);

  if (!resultado || resultado.consulta !== consulta || resultado.version !== version) return null;
  return { coincidencias: resultado.datos, reintentar: () => setIntento(i => i + 1) };
}
