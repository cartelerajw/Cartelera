import { useEffect, useRef, useState } from "react";
import { obtener, periodoMes, sumarDias, type Pagina } from "../lib/cartelera";

export function UltimoProgramaPublicado({ endpoint, antesDe, abrir }: {
  endpoint: "salidas" | "limpieza";
  antesDe: string;
  abrir: (desde: string, hasta: string) => void;
}) {
  const solicitud = useRef<AbortController | null>(null);
  const [buscando, setBuscando] = useState(false);
  const [mensaje, setMensaje] = useState("");
  useEffect(() => () => solicitud.current?.abort(), []);

  async function buscar() {
    const controller = new AbortController();
    solicitud.current = controller;
    setBuscando(true);
    setMensaje("");
    try {
      const hasta = sumarDias(antesDe, -1);
      const query = new URLSearchParams({ desde: sumarDias(hasta, -365), hasta, orden: "reciente" });
      const pagina = await obtener<Pagina>(`/api/${endpoint}/?${query}`, controller.signal);
      if (controller.signal.aborted) return;
      const ultimo = pagina.resultados[0];
      const fecha = ultimo?.fecha ?? ultimo?.inicio;
      if (fecha) {
        const mes = periodoMes(fecha);
        abrir(mes.desde, mes.hasta);
      } else {
        setMensaje("No hay publicaciones anteriores en el último año.");
      }
    } catch {
      if (!controller.signal.aborted) setMensaje("No se pudo consultar el historial. Intentá de nuevo.");
    } finally {
      if (!controller.signal.aborted) setBuscando(false);
    }
  }

  return <div className="vacio">
    <p>No hay información publicada para este período.</p>
    <button className="boton secundario" type="button" disabled={buscando} onClick={() => void buscar()}>
      {buscando ? "Buscando…" : "Ver última publicación anterior"}
    </button>
    {mensaje && <p role="status">{mensaje}</p>}
  </div>;
}
