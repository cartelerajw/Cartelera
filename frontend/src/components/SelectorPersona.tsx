import { useId, useRef, useState } from "react";
import { HistorialAsignaciones } from "./HistorialAsignaciones";

type Persona = { id: number; nombre: string; activo: boolean };

function normalizar(texto: string) {
  return texto
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .toLocaleLowerCase("es");
}

export function SelectorPersona({
  etiqueta,
  personas,
  valor,
  onChange,
  pendiente = "Pendiente",
  fechaReferencia,
  contexto,
}: {
  etiqueta: string;
  personas: Persona[];
  valor: number | null;
  onChange: (valor: number | null) => void;
  pendiente?: string;
  fechaReferencia?: string;
  contexto?: string;
}) {
  const id = useId();
  const botonHistorial = useRef<HTMLButtonElement>(null);
  const [buscando, setBuscando] = useState(false);
  const [historialAbierto, setHistorialAbierto] = useState(false);
  const [busqueda, setBusqueda] = useState("");
  const filtro = normalizar(busqueda.trim());
  const coincide = (p: Persona) =>
    p.activo && normalizar(p.nombre).includes(filtro);
  const opciones = personas.filter((p) => p.id === valor || coincide(p));
  const sinResultados = Boolean(filtro) && !personas.some(coincide);
  function cerrarHistorial() {
    setHistorialAbierto(false);
    requestAnimationFrame(() =>
      botonHistorial.current?.focus({ preventScroll: true }),
    );
  }
  return (
    <div className="selector-persona">
      <label htmlFor={id}>
        {etiqueta}
        {contexto && <span className="solo-lectores"> · {contexto}</span>}
      </label>
      <select
        id={id}
        value={valor ?? ""}
        onChange={(e) =>
          onChange(e.target.value ? Number(e.target.value) : null)
        }
      >
        <option value="">{pendiente}</option>
        {opciones.map((p) => (
          <option key={p.id} value={p.id}>
            {p.nombre}
            {!p.activo && " (inactivo)"}
          </option>
        ))}
      </select>
      <button
        type="button"
        className="enlace-boton"
        aria-haspopup="dialog"
        ref={botonHistorial}
        onClick={() => setHistorialAbierto(true)}
      >
        Historial de asignaciones
        <span className="solo-lectores">
          {" "}
          · {etiqueta}
          {contexto && ` · ${contexto}`}
        </span>
      </button>
      {historialAbierto && (
        <HistorialAsignaciones
          personas={personas}
          valor={valor}
          etiqueta={contexto ? `${etiqueta} · ${contexto}` : etiqueta}
          fechaReferencia={fechaReferencia}
          onCerrar={cerrarHistorial}
          onElegir={(persona) => {
            if (persona !== valor) onChange(persona);
            cerrarHistorial();
          }}
        />
      )}
      <button
        type="button"
        className="enlace-boton"
        aria-expanded={buscando}
        aria-controls={`${id}-busqueda`}
        onClick={() => {
          setBuscando(!buscando);
          setBusqueda("");
        }}
      >
        {buscando ? "Cerrar búsqueda" : "Buscar por nombre"}
        <span className="solo-lectores">
          {" "}
          · {etiqueta}
          {contexto && ` · ${contexto}`}
        </span>
      </button>
      {buscando && (
        <div id={`${id}-busqueda`}>
          <label htmlFor={`${id}-filtro`}>
            Buscar para {etiqueta.toLocaleLowerCase("es")}
          </label>
          <input
            id={`${id}-filtro`}
            type="search"
            value={busqueda}
            onChange={(e) => setBusqueda(e.target.value)}
            aria-describedby={sinResultados ? `${id}-aviso` : undefined}
          />
          {sinResultados && (
            <p id={`${id}-aviso`} role="status" className="ayuda">
              No hay personas activas con ese nombre. La asignación actual se
              conserva.
            </p>
          )}
        </div>
      )}
    </div>
  );
}
