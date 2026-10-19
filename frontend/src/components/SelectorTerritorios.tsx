import { useId, useState } from "react";

type Territorio = { id: number; codigo: string };

export function SelectorTerritorios({
  territorios,
  seleccionados,
  onChange,
}: {
  territorios: Territorio[];
  seleccionados: number[];
  onChange: (ids: number[]) => void;
}) {
  const id = useId();
  const [busqueda, setBusqueda] = useState("");
  const [soloElegidos, setSoloElegidos] = useState(false);
  const normalizar = (texto: string) => texto.normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "").toLocaleLowerCase("es");
  const visibles = territorios.filter((t) =>
    (!soloElegidos || seleccionados.includes(t.id)) &&
    normalizar(t.codigo).includes(normalizar(busqueda.trim())),
  );
  function quitar(territorio: number) {
    onChange(seleccionados.filter((actual) => actual !== territorio));
  }
  return (
    <fieldset className="selector-territorios">
      <legend>Territorios</legend>
      <p role="status">
        {seleccionados.length} {seleccionados.length === 1 ? "seleccionado" : "seleccionados"}
      </p>
      {seleccionados.length > 0 && (
        <ul className="territorios-elegidos" aria-label="Territorios seleccionados">
          {seleccionados.map((valor) => {
            const codigo = territorios.find((t) => t.id === valor)?.codigo
              || `Fuera del catálogo (ID ${valor})`;
            return (
              <li key={valor}>
                <span>{codigo}</span>{" "}
                <button type="button" aria-label={`Quitar territorio ${codigo}`} onClick={() => quitar(valor)}>
                  Quitar
                </button>
              </li>
            );
          })}
        </ul>
      )}
      <details>
        <summary>Buscar y seleccionar territorios</summary>
        <label htmlFor={id}>Buscar territorio por código</label>
        <input id={id} type="search" value={busqueda} onChange={(e) => setBusqueda(e.target.value)} />
        <label className="panel-opcion">
          <input type="checkbox" checked={soloElegidos} onChange={(e) => setSoloElegidos(e.target.checked)} />
          Mostrar solo seleccionados
        </label>
        <button type="button" onClick={() => { setBusqueda(""); setSoloElegidos(false); }}>
          Limpiar filtros de territorios
        </button>
        <p className="ayuda" role="status">
          {visibles.length} de {territorios.length} territorios disponibles.
          {visibles.length === 0 && " No hay coincidencias. Cambia el código o limpia los filtros."}
        </p>
        <div className="territorios-opciones">
          {visibles.map((t) => (
            <label className="panel-opcion" key={t.id}>
              <input type="checkbox" checked={seleccionados.includes(t.id)} onChange={(e) =>
                e.target.checked ? onChange([...seleccionados, t.id]) : quitar(t.id)
              } />
              {t.codigo}
            </label>
          ))}
        </div>
      </details>
    </fieldset>
  );
}
