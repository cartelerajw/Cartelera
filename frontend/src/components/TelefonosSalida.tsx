import { useEffect, useState } from "react";
import { fechaLocal, obtener } from "../lib/cartelera";
type Lista = {
  fecha: string;
  resultados: {
    id: number;
    territorio: string;
    manzana: string;
    numero: string;
    observaciones: string;
  }[];
};
export function TelefonosSalida({ id, fecha }: { id: number; fecha: string }) {
  const [lista, setLista] = useState<Lista | null>(null);
  const [error, setError] = useState("");
  const [abierta, setAbierta] = useState(false);
  const [vigente, setVigente] = useState(fechaLocal() === fecha);
  useEffect(() => {
    if (!abierta) return;
    let controller = new AbortController();
    const caducar = () => {
      if (fechaLocal() === fecha) return false;
      setLista(null);
      setAbierta(false);
      setVigente(false);
      controller.abort();
      return true;
    };
    const validar = () => {
      if (caducar()) return;
      controller.abort();
      controller = new AbortController();
      const signal = controller.signal;
      void obtener<Lista>(`/api/salidas/${id}/telefonos/`, signal)
        .then((r) => {
          if (!signal.aborted && !caducar()) {
            setLista(r);
            setError("");
          }
        })
        .catch((e: Error) => {
          if (!signal.aborted) {
            setLista(null);
            setError(e.message);
          }
        });
    };
    validar();
    const interval = window.setInterval(validar, 15000);
    const reloj = window.setInterval(caducar, 1000);
    const cambiarVisibilidad = () => {
      setLista(null);
      if (!document.hidden) validar();
    };
    document.addEventListener("visibilitychange", cambiarVisibilidad);
    return () => {
      controller.abort();
      window.clearInterval(interval);
      window.clearInterval(reloj);
      document.removeEventListener("visibilitychange", cambiarVisibilidad);
    };
  }, [id, fecha, abierta]);
  if (!vigente) return null;
  return (
    <section className="programa no-imprimir">
      <h4>Predicación telefónica</h4>
      <button
        onClick={() => {
          setLista(null);
          setError("");
          setAbierta(!abierta);
        }}
      >
        {abierta ? "Ocultar números" : "Consultar teléfonos asignados"}
      </button>
      {error && <p role="alert">{error}</p>}
      {abierta && !lista && !error && (
        <p role="status">Comprobando asignación…</p>
      )}
      {abierta && lista && (
        <>
          <p>Solo para esta salida, durante el día de hoy según la hora de la congregación.</p>
          {lista.resultados.length === 0 && (
            <p>
              Sin teléfonos activos registrados para los territorios asignados.
            </p>
          )}
          {lista.resultados.map((t) => (
            <article key={t.id}>
              <h5>
                Territorio {t.territorio} · Manzana {t.manzana}
              </h5>
              <p>
                <a href={`tel:${t.numero.replace(/[^+0-9]/g, "")}`}>
                  {t.numero}
                </a>
              </p>
              {t.observaciones && <p>{t.observaciones}</p>}
            </article>
          ))}
        </>
      )}
    </section>
  );
}
