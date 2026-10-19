import { useEffect, useId, useRef, useState } from "react";
import { fechaLocal, obtener, sumarDias } from "../lib/cartelera";

type Persona = { id: number; nombre: string; activo: boolean };
type Resultado = {
  areas: string[];
  total: number;
  hay_mas: boolean;
  resultados: {
    id: string;
    categoria: string;
    fecha: string;
    hora: string;
    programa: string;
    actividad: string;
    funcion: string;
    estado: string;
  }[];
};

export function HistorialAsignaciones({
  personas,
  valor,
  fechaReferencia,
  etiqueta,
  onElegir,
  onCerrar,
}: {
  personas: Persona[];
  valor: number | null;
  fechaReferencia?: string;
  etiqueta: string;
  onElegir: (id: number) => void;
  onCerrar: () => void;
}) {
  const dialogo = useRef<HTMLDialogElement>(null);
  const titulo = useId();
  const inicial = fechaReferencia || fechaLocal();
  const [persona, setPersona] = useState(valor);
  const [desde, setDesde] = useState(sumarDias(inicial, -180));
  const [hasta, setHasta] = useState(inicial);
  const [periodo, setPeriodo] = useState({ desde, hasta });
  const [pagina, setPagina] = useState(1);
  const [respuesta, setRespuesta] = useState<{
    url: string;
    datos?: Resultado;
    error?: string;
  }>();
  const url = persona
    ? `/api/personas/${persona}/asignaciones/?${new URLSearchParams({ ...periodo, pagina: String(pagina) })}`
    : "";
  useEffect(() => {
    dialogo.current?.showModal();
  }, []);
  useEffect(() => {
    if (!url) return;
    const controller = new AbortController();
    obtener<Resultado>(url, controller.signal).then(
      (datos) => setRespuesta({ url, datos }),
      (error) => {
        if (!controller.signal.aborted)
          setRespuesta({
            url,
            error:
              error instanceof Error
                ? error.message
                : "No se pudo consultar el historial.",
          });
      },
    );
    return () => controller.abort();
  }, [url]);
  const actual = respuesta?.url === url ? respuesta : undefined;
  const datos = actual?.datos;
  return (
    <dialog
      ref={dialogo}
      className="historial-asignaciones"
      aria-labelledby={titulo}
      onCancel={(e) => {
        e.preventDefault();
        onCerrar();
      }}
      onClose={onCerrar}
    >
      <div className="cabecera-historial">
        <h2 id={titulo}>Historial de asignaciones</h2>
        <button type="button" onClick={onCerrar}>
          Cerrar
        </button>
      </div>
      <p>Consulta antes de asignar: {etiqueta}.</p>
      <label>
        Persona a consultar
        <select
          value={persona ?? ""}
          onChange={(e) => {
            setPersona(e.target.value ? Number(e.target.value) : null);
            setPagina(1);
          }}
        >
          <option value="">Selecciona una persona</option>
          {personas
            .filter((p) => p.activo || p.id === valor)
            .map((p) => (
              <option key={p.id} value={p.id}>
                {p.nombre}
                {!p.activo && " (inactivo)"}
              </option>
            ))}
        </select>
      </label>
      <div className="filtros-historial">
        <label>
          Desde
          <input
            type="date"
            value={desde}
            onChange={(e) => setDesde(e.target.value)}
          />
        </label>
        <label>
          Hasta
          <input
            type="date"
            value={hasta}
            onChange={(e) => setHasta(e.target.value)}
          />
        </label>
        <button
          type="button"
          disabled={!desde || !hasta}
          onClick={() => {
            setPeriodo({ desde, hasta });
            setPagina(1);
          }}
        >
          Consultar periodo
        </button>
      </div>
      <p className="ayuda">
        Asignaciones guardadas, no confirmaciones de realización. Incluye
        borradores y canceladas. Los cambios sin guardar no aparecen. Periodo
        máximo: 366 días.
      </p>
      {!persona ? (
        <p>Selecciona una persona para consultar sus asignaciones.</p>
      ) : actual?.error ? (
        <p role="alert">{actual.error}</p>
      ) : !datos ? (
        <p role="status">Consultando historial…</p>
      ) : (
        <>
          <p role="status">
            {datos.total} asignaciones registradas. Áreas autorizadas:{" "}
            {datos.areas.join(", ")}.
          </p>
          <ul className="lista-historial">
            {datos.resultados.map((r) => (
              <li key={r.id}>
                <strong>
                  {r.fecha.split("-").reverse().join("/")} ·{" "}
                  {r.hora.slice(0, 5)} — {r.funcion}
                </strong>
                <div>
                  {r.programa}
                  {r.actividad && ` · ${r.actividad}`}
                </div>
                <small>
                  {r.categoria} · {r.estado}
                </small>
              </li>
            ))}
          </ul>
          {!datos.total && (
            <p>No hay asignaciones registradas en este periodo.</p>
          )}
          <div className="filtros-historial">
            <button
              type="button"
              disabled={pagina === 1}
              onClick={() => setPagina(pagina - 1)}
            >
              Anterior
            </button>
            <span>Página {pagina}</span>
            <button
              type="button"
              disabled={!datos.hay_mas}
              onClick={() => setPagina(pagina + 1)}
            >
              Siguiente
            </button>
          </div>
        </>
      )}
      <p>
        <button
          type="button"
          disabled={!persona || !personas.find((p) => p.id === persona)?.activo}
          onClick={() => {
            if (persona) onElegir(persona);
          }}
        >
          Asignar esta persona
        </button>
      </p>
    </dialog>
  );
}
