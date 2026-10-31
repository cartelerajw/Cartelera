import { useEffect, useId, useRef, useState } from "react";

/** El documento del editor sigue siendo la única fuente de los valores locales. */
export function CampoContextual({
  etiqueta,
  valor,
  cambiar,
  tipo = "texto",
  vacio = "Completar…",
  error = "",
}: {
  etiqueta: string;
  valor: string;
  cambiar: (valor: string) => void;
  tipo?: "texto" | "detalle" | "minutos";
  vacio?: string;
  error?: string;
}) {
  const [editando, setEditando] = useState(false);
  const [expandido, setExpandido] = useState(false);
  const original = useRef(valor);
  const restaurar = useRef(cambiar);
  const control = useRef<HTMLInputElement | HTMLTextAreaElement | null>(null);
  const boton = useRef<HTMLButtonElement>(null);
  const ayuda = useId();
  useEffect(() => {
    if (editando) {
      control.current?.focus({ preventScroll: true });
      control.current?.select();
    }
  }, [editando]);
  function terminar(cancelar: boolean) {
    if (cancelar) restaurar.current(original.current);
    setEditando(false);
    requestAnimationFrame(() => boton.current?.focus({ preventScroll: true }));
  }
  return (
    <div className={`campo-contextual campo-${tipo}`}>
      {!editando ? (
        <button
          type="button"
          ref={boton}
          className={`texto-editable ${valor ? "" : "vacio"}`}
          aria-label={`Editar ${etiqueta}`}
          aria-invalid={Boolean(error)}
          aria-describedby={`${ayuda}-valor${error ? ` ${ayuda}-error` : ""}`}
          onClick={() => {
            original.current = valor;
            restaurar.current = cambiar;
            setEditando(true);
          }}
        >
          <span
            id={`${ayuda}-valor`}
            className={
              tipo === "detalle" && valor.length > 220 && !expandido
                ? "texto-contextual-resumido"
                : undefined
            }
          >
            {valor || vacio}
            {tipo === "minutos" && valor && " min"}
          </span>
          <span aria-hidden="true" className="lapiz-contextual">
            {" "}
            ✎
          </span>
        </button>
      ) : (
        <div
          className="edicion-contextual-campo"
          onBlur={(e) => {
            if (!e.currentTarget.contains(e.relatedTarget as Node | null))
              setEditando(false);
          }}
          onKeyDown={(e) => {
            if (e.key === "Escape") {
              e.preventDefault();
              e.stopPropagation();
              terminar(true);
            }
            if (e.key === "Enter" && (tipo !== "detalle" || e.ctrlKey)) {
              e.preventDefault();
              terminar(false);
            }
          }}
        >
          {tipo === "detalle" ? (
            <textarea
              ref={(el) => {
                control.current = el;
              }}
              aria-label={etiqueta}
              aria-invalid={Boolean(error)}
              aria-describedby={`${ayuda}${error ? ` ${ayuda}-error` : ""}`}
              value={valor}
              rows={3}
              onChange={(e) => cambiar(e.target.value)}
            />
          ) : (
            <input
              ref={(el) => {
                control.current = el;
              }}
              aria-label={etiqueta}
              aria-invalid={Boolean(error)}
              aria-describedby={`${ayuda}${error ? ` ${ayuda}-error` : ""}`}
              type={tipo === "minutos" ? "number" : "text"}
              min={tipo === "minutos" ? 1 : undefined}
              step={tipo === "minutos" ? 1 : undefined}
              value={valor}
              onChange={(e) => cambiar(e.target.value)}
            />
          )}
          <span id={ayuda} className="solo-lectores">
            Escape cancela este cambio; Tab continúa. No se guarda en el
            servidor.
          </span>
          <div className="acciones-campo">
            <button type="button" onClick={() => terminar(false)}>
              Listo
            </button>
            <button type="button" onClick={() => terminar(true)}>
              Cancelar
            </button>
          </div>
        </div>
      )}
      {!editando && tipo === "detalle" && valor.length > 220 && (
        <button
          type="button"
          className="enlace-boton detalle-completo"
          aria-expanded={expandido}
          aria-controls={`${ayuda}-valor`}
          onClick={() => setExpandido(!expandido)}
        >
          {expandido ? "Resumir detalle" : "Mostrar detalle completo"}
        </button>
      )}
      {error && (
        <p id={`${ayuda}-error`} className="error-campo" role="status">
          {error}
        </p>
      )}
    </div>
  );
}
