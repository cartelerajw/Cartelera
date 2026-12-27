import { useId, useState } from "react";

export type Opcion = { valor: string; etiqueta: string };
const normalizar = (s: string) =>
  s
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .toLocaleLowerCase("es");

/** Opciones del servidor; el select nativo conserva teclado, foco y validación HTML. */
export function SelectorOpciones({
  id,
  etiqueta,
  opciones,
  valor,
  cambiar,
  multiple = false,
  soloCoincidencias = false,
  obligatorio = false,
  invalido = false,
  descripcion,
}: {
  id: string;
  etiqueta: string;
  opciones: Opcion[];
  valor: string | string[];
  cambiar: (v: string | string[]) => void;
  multiple?: boolean;
  soloCoincidencias?: boolean;
  obligatorio?: boolean;
  invalido?: boolean;
  descripcion?: string;
}) {
  const [buscar, setBuscar] = useState("");
  const uid = useId();
  const valores = Array.isArray(valor) ? valor : [valor];
  const filtro = normalizar(buscar.trim());
  const coincide = (o: Opcion) => normalizar(o.etiqueta).includes(filtro);
  const coincidencias = opciones.filter(coincide).length;
  const conservaSeleccion = opciones.some(
    (o) => valores.includes(o.valor) && !coincide(o),
  );
  const idResultado = filtro ? `${uid}-resultado` : undefined;
  const descripcionCompleta =
    [descripcion, idResultado].filter(Boolean).join(" ") || undefined;
  const visibles = opciones.filter(
    (o) => coincide(o) || (!soloCoincidencias && valores.includes(o.valor)),
  );
  return (
    <div className="admin-selector">
      {opciones.length > 20 && (
        <label className="admin-busqueda-selector" htmlFor={uid}>
          Buscar en {etiqueta.toLocaleLowerCase("es")}
          <input
            id={uid}
            type="search"
            value={buscar}
            aria-describedby={idResultado}
            onKeyDown={(e) => {
              if (e.key === "Enter") e.preventDefault();
            }}
            onChange={(e) => setBuscar(e.target.value)}
          />
        </label>
      )}
      {filtro && (
        <p id={idResultado} className="ayuda" role="status">
          {coincidencias === 0
            ? "No hay coincidencias."
            : coincidencias === 1
              ? "1 opción coincide."
              : `${coincidencias} opciones coinciden.`}
          {conservaSeleccion &&
            " La selección actual se conserva aunque no coincida con la búsqueda."}
        </p>
      )}
      {multiple ? (
        <div
          id={id}
          role="group"
          tabIndex={-1}
          aria-label={etiqueta}
          aria-describedby={descripcionCompleta}
          className="admin-opciones-multiples"
        >
          {visibles.map((o) => (
            <label key={o.valor}>
              <input
                type="checkbox"
                checked={valores.includes(o.valor)}
                aria-invalid={invalido}
                onChange={(e) =>
                  cambiar(
                    e.target.checked
                      ? [...valores, o.valor]
                      : valores.filter((v) => v !== o.valor),
                  )
                }
              />
              {o.etiqueta}
            </label>
          ))}
          {!visibles.length && !filtro && (
            <p role="status">No hay coincidencias.</p>
          )}
        </div>
      ) : (
        <select
          id={id}
          value={typeof valor === "string" ? valor : ""}
          required={obligatorio}
          aria-invalid={invalido}
          aria-describedby={descripcionCompleta}
          onChange={(e) => cambiar(e.target.value)}
        >
          <option value="">{opciones.find(o => o.valor === "")?.etiqueta || "Seleccionar…"}</option>
          {visibles
            .filter((o) => o.valor !== "")
            .map((o) => (
              <option key={o.valor} value={o.valor}>
                {o.etiqueta}
              </option>
            ))}
        </select>
      )}
    </div>
  );
}
