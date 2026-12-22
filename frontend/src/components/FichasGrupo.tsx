import { useEffect, useState } from "react";
import { obtener } from "../lib/cartelera";
import { FichaPersonal } from "./FichaPersonal";

type Integrante = { persona_id: number; persona__nombre: string };

export function FichasGrupo({ grupo, desde, hasta }: { grupo: number; desde: string; hasta: string }) {
  const [integrantes, setIntegrantes] = useState<Integrante[] | null>(null);
  const [persona, setPersona] = useState<number>();
  const [error, setError] = useState("");
  const [intento, setIntento] = useState(0);

  useEffect(() => {
    const controller = new AbortController();
    obtener<Integrante[]>(`/api/grupos/${grupo}/fichas/`, controller.signal)
      .then((datos) => { if (!controller.signal.aborted) setIntegrantes(datos); })
      .catch((e: Error) => { if (!controller.signal.aborted) setError(e.message); });
    return () => controller.abort();
  }, [grupo, intento]);

  if (error) return <div className="aviso error" role="alert">
    <p>{error}</p>
    <button type="button" className="boton secundario" onClick={() => {
      setError("");
      setIntento((n) => n + 1);
    }}>Reintentar</button>
  </div>;
  if (!integrantes) return <p role="status">Cargando integrantes…</p>;
  if (!integrantes.length) return <p>El grupo no tiene integrantes activos.</p>;

  return <div className="ficha">
    <label>
      Seleccioná un integrante
      <select value={persona ?? ""} onChange={(e) => setPersona(Number(e.target.value) || undefined)}>
        <option value="">Elegir persona</option>
        {integrantes.map(({ persona_id, persona__nombre }) => <option key={persona_id} value={persona_id}>{persona__nombre}</option>)}
      </select>
    </label>
    {persona && <FichaPersonal key={persona} personaId={persona} desde={desde} hasta={hasta} />}
  </div>;
}
