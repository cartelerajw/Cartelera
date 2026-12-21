import { useId, useState } from "react";
import { sugerirTerritorios } from "../lib/territoriosSugeridos";

type Territorio = { id: number; codigo: string };

export function SelectorTerritorios({
  territorios,
  seleccionados,
  encuentro = "",
  onChange,
}: {
  territorios: Territorio[];
  seleccionados: number[];
  encuentro?: string;
  onChange: (ids: number[]) => void;
}) {
  const id = useId();
  const [busqueda, setBusqueda] = useState("");
  const [soloElegidos, setSoloElegidos] = useState(false);
  const porCodigo = new Map(territorios.map(territorio => [territorio.codigo, territorio]));
  const codigosElegidos = territorios.filter(t => seleccionados.includes(t.id)).map(t => t.codigo);
  const sugeridos = sugerirTerritorios(encuentro, codigosElegidos).flatMap(codigo => {
    const territorio = porCodigo.get(codigo);
    return territorio ? [territorio] : [];
  });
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
      {sugeridos.length > 0 && (
        <div>
          <p>Sugeridos cerca de la esquina</p>
          <ul className="territorios-elegidos" aria-label="Territorios sugeridos">
            {sugeridos.map(t => (
              <li key={t.id}>
                <button type="button" onClick={() => onChange([...seleccionados, t.id])}>
                  Agregar {t.codigo}
                </button>
              </li>
            ))}
          </ul>
        </div>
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
