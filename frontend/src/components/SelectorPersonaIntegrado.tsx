import { useId, useMemo, useRef, useState } from "react";
import { HistorialAsignaciones } from "./HistorialAsignaciones";
import { useAvisoPersona } from "./CoincidenciasReunion";

type Persona = { id: number; nombre: string; activo: boolean };
export const normalizarNombre = (valor: string) =>
  valor
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .toLocaleLowerCase("es");
export function prepararPersonas<T extends Persona>(personas: T[]) {
  return personas.map((persona) => ({
    ...persona,
    busqueda: normalizarNombre(persona.nombre),
  }));
}
export function SelectorPersonaIntegrado({
  etiqueta,
  personas,
  valor,
  onChange,
  pendiente = "Sin asignar",
  fechaReferencia,
  contexto,
  indice,
  invalido = false,
  descripcion,
}: {
  etiqueta: string;
  personas: Persona[];
  valor: number | null;
  onChange: (valor: number | null) => void;
  pendiente?: string;
  fechaReferencia?: string;
  contexto?: string;
  indice?: ReturnType<typeof prepararPersonas>;
  invalido?: boolean;
  descripcion?: string;
}) {
  const id = useId();
  const avisoHorario = useAvisoPersona(valor);
  const input = useRef<HTMLInputElement>(null);
  const lista = useRef<HTMLUListElement>(null);
  const [abierto, setAbierto] = useState(false);
  const [busqueda, setBusqueda] = useState("");
  const [activo, setActivo] = useState(0);
  const [limite, setLimite] = useState(50);
  const [historial, setHistorial] = useState(false);
  const botonHistorial = useRef<HTMLButtonElement>(null);
  const preparados = useMemo(
    () => indice ?? prepararPersonas(personas),
    [indice, personas],
  );
  const asignada = preparados.find((p) => p.id === valor);
  const filtro = normalizarNombre(busqueda.trim());
  const coincidencias = useMemo(
    () =>
      preparados.filter(
        (p) => (p.activo || p.id === valor) && p.busqueda.includes(filtro),
      ),
    [preparados, valor, filtro],
  );
  const opciones = coincidencias.slice(0, limite);
  function abrir() {
    setAbierto(true);
    setBusqueda("");
    setActivo(0);
    setLimite(50);
  }
  function elegir(id: number | null) {
    if (id !== valor) onChange(id);
    setAbierto(false);
    input.current?.focus({ preventScroll: true });
  }
  function cerrarHistorial() {
    setHistorial(false);
    requestAnimationFrame(() =>
      botonHistorial.current?.focus({ preventScroll: true }),
    );
  }
  return (
    <div
      className="persona-integrada"
      onBlur={(e) => {
        if (!e.currentTarget.contains(e.relatedTarget as Node | null))
          setAbierto(false);
      }}
    >
      <label htmlFor={id}>
        {etiqueta}
        <span className="solo-lectores">{contexto && ` · ${contexto}`}</span>
      </label>
      <div className="persona-control">
        <input
          id={id}
          ref={input}
          role="combobox"
          autoComplete="off"
          aria-autocomplete="list"
          aria-expanded={abierto}
          aria-controls={abierto ? `${id}-lista` : undefined}
          aria-describedby={avisoHorario ? [descripcion, `${id}-horario`].filter(Boolean).join(" ") : descripcion}
          aria-invalid={invalido}
          aria-activedescendant={
            abierto && opciones[activo]
              ? `${id}-opcion-${opciones[activo].id}`
              : undefined
          }
          placeholder={pendiente}
          value={
            abierto
              ? busqueda
              : asignada
                ? `${asignada.nombre}${!asignada.activo ? " (inactivo)" : ""}`
                : ""
          }
          title={asignada?.nombre}
          onClick={() => {
            if (!abierto) abrir();
          }}
          onChange={(e) => {
            setAbierto(true);
            setBusqueda(e.target.value);
            setActivo(0);
            setLimite(50);
          }}
          onKeyDown={(e) => {
            if (e.key === "Escape") {
              e.preventDefault();
              setAbierto(false);
            }
            if (e.key === "ArrowDown" || e.key === "ArrowUp") {
              e.preventDefault();
              if (!abierto) abrir();
              else
                setActivo((a) =>
                  Math.max(
                    0,
                    Math.min(
                      opciones.length - 1,
                      a + (e.key === "ArrowDown" ? 1 : -1),
                    ),
                  ),
                );
            }
            if (e.key === "Enter") {
              e.preventDefault();
              if (!abierto) abrir();
              else if (opciones[activo]?.activo) elegir(opciones[activo].id);
            }
          }}
        />
        <button
          type="button"
          className="abrir-personas"
          aria-label={`Abrir selección: ${etiqueta}`}
          tabIndex={-1}
          onMouseDown={(e) => e.preventDefault()}
          onClick={() => {
            if (abierto) setAbierto(false);
            else abrir();
            input.current?.focus({ preventScroll: true });
          }}
        >
          ⌄
        </button>
      </div>
      {!abierto && asignada && asignada.nombre.length > 48 && (
        <span className="persona-nombre-extenso" aria-hidden="true">
          {asignada.nombre}
        </span>
      )}
      {avisoHorario && <small className="coincidencia-persona" id={`${id}-horario`}>{avisoHorario}</small>}
      {abierto && (
        <div className="persona-desplegable">
          <p className="ayuda" role="status">
            {coincidencias.length} personas · escribe para buscar
          </p>
          <ul
            role="listbox"
            ref={lista}
            id={`${id}-lista`}
            aria-label={`Personas para ${etiqueta}`}
          >
            {opciones.map((p, i) => (
              <li
                role="option"
                key={p.id}
                id={`${id}-opcion-${p.id}`}
                aria-selected={i === activo}
                aria-disabled={!p.activo}
                ref={(el) => {
                  const contenedor = lista.current;
                  if (el && contenedor && i === activo) {
                    const top = el.offsetTop - contenedor.offsetTop;
                    if (top < contenedor.scrollTop) contenedor.scrollTop = top;
                    else if (
                      top + el.offsetHeight >
                      contenedor.scrollTop + contenedor.clientHeight
                    )
                      contenedor.scrollTop =
                        top + el.offsetHeight - contenedor.clientHeight;
                  }
                }}
                onMouseDown={(e) => e.preventDefault()}
                onClick={() => {
                  if (p.activo) elegir(p.id);
                }}
              >
                {p.nombre}
                {!p.activo && " (inactivo; asignación conservada)"}
              </li>
            ))}
          </ul>
          {coincidencias.length === 0 && (
            <p role="status">
              No hay coincidencias. La asignación actual se conserva.
            </p>
          )}
          {opciones.length < coincidencias.length && (
            <button type="button" onClick={() => setLimite((n) => n + 50)}>
              Mostrar más personas
            </button>
          )}
          <button type="button" onClick={() => elegir(null)}>
            Dejar sin asignar
          </button>
          <button
            type="button"
            ref={botonHistorial}
            aria-haspopup="dialog"
            onClick={() => setHistorial(true)}
          >
            Consultar historial
          </button>
        </div>
      )}
      {historial && (
        <HistorialAsignaciones
          personas={personas}
          valor={valor}
          fechaReferencia={fechaReferencia}
          etiqueta={contexto ? `${etiqueta} · ${contexto}` : etiqueta}
          onCerrar={cerrarHistorial}
          onElegir={(persona) => {
            setHistorial(false);
            elegir(persona);
            // Esperar al desmontaje del diálogo nativo antes de devolver el foco.
            requestAnimationFrame(() =>
              input.current?.focus({ preventScroll: true }),
            );
          }}
        />
      )}
    </div>
  );
}
