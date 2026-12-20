import { useMemo, useState } from "react";
import cruces from "../data/crucesTerritorios.json";

const catalogo = new Map<string, readonly string[][]>(Object.entries(cruces));
const ordenar = new Intl.Collator("es", { sensitivity: "base" }).compare;

export function SelectorEsquina({ codigos, encuentro, cambiar }: {
  codigos: string[];
  encuentro: string;
  cambiar: (texto: string) => void;
}) {
  const [territorio, setTerritorio] = useState("");
  const [calle, setCalle] = useState("");
  const codigo = codigos.length === 1 ? codigos[0] : codigos.includes(territorio) ? territorio : "";
  const opciones = useMemo(() => {
    const calles = new Map<string, Set<string>>();
    for (const [primera, segunda] of catalogo.get(codigo) ?? []) {
      for (const [origen, destino] of [[primera, segunda], [segunda, primera]]) {
        const esquinas = calles.get(origen) ?? new Set<string>();
        esquinas.add(destino);
        calles.set(origen, esquinas);
      }
    }
    return calles;
  }, [codigo]);

  const primera = opciones.has(calle) ? calle : "";
  const segundas = Array.from(opciones.get(primera) ?? []).sort(ordenar);
  const segunda = segundas.find(nombre => encuentro === `${primera} y ${nombre}`) ?? "";

  return (
    <details>
      <summary>Elegir esquina</summary>
      {codigos.length > 1 && (
        <label>
          Territorio del cruce
          <select value={codigo} onChange={evento => {
            setTerritorio(evento.target.value);
            setCalle("");
          }}>
            <option value="">Elegí un territorio…</option>
            {codigos.map(codigoTerritorio => (
              <option key={codigoTerritorio} value={codigoTerritorio}>{codigoTerritorio}</option>
            ))}
          </select>
        </label>
      )}
      {codigos.length === 1 && <small>Territorio {codigo}</small>}
      {!opciones.size ? (
        <small>{codigo
          ? "No hay cruces registrados para este territorio. Podés escribir el encuentro."
          : codigos.length === 0
            ? "Seleccioná un territorio de la salida para ver sus esquinas."
            : null}</small>
      ) : (
        <>
          <label>
            Primera calle
            <select value={primera} onChange={evento => setCalle(evento.target.value)}>
              <option value="">Elegí una calle…</option>
              {Array.from(opciones.keys()).sort(ordenar).map(nombre => (
                <option key={nombre}>{nombre}</option>
              ))}
            </select>
          </label>
          <label>
            Calle que cruza
            <select
              value={segunda}
              disabled={!primera}
              onChange={evento => {
                if (evento.target.value) cambiar(`${primera} y ${evento.target.value}`);
              }}
            >
              <option value="" disabled>Elegí un cruce…</option>
              {segundas.map(nombre => <option key={nombre}>{nombre}</option>)}
            </select>
          </label>
        </>
      )}
    </details>
  );
}
