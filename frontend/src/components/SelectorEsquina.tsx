import { useState } from "react";
import cruces from "../data/crucesCallesRegion.json";

const ordenar = new Intl.Collator("es", { sensitivity: "base" }).compare;
const conexiones = new Map<string, Set<string>>();
const callePorEncuentro = new Map<string, string>();
for (const [primera, segunda] of cruces) {
  for (const [origen, destino] of [[primera, segunda], [segunda, primera]]) {
    const esquinas = conexiones.get(origen) ?? new Set<string>();
    esquinas.add(destino);
    conexiones.set(origen, esquinas);
    callePorEncuentro.set(`${origen} y ${destino}`, origen);
  }
}
const calles = Array.from(conexiones.entries())
  .sort(([a, crucesA], [b, crucesB]) => crucesB.size - crucesA.size || ordenar(a, b))
  .map(([nombre]) => nombre);

export function SelectorEsquina({ encuentro, cambiar }: {
  encuentro: string;
  cambiar: (texto: string) => void;
}) {
  const [calle, setCalle] = useState<string | null>(null);
  const primera = calle ?? callePorEncuentro.get(encuentro) ?? "";
  const segundas = Array.from(conexiones.get(primera) ?? []).sort(ordenar);
  const segunda = segundas.find(nombre => encuentro === `${primera} y ${nombre}`) ?? "";

  return (
    <details>
      <summary>Elegir esquina</summary>
      <label>
        Primera calle
        <select value={primera} onChange={evento => setCalle(evento.target.value)}>
          <option value="">Elegí una calle…</option>
          {calles.map(nombre => <option key={nombre}>{nombre}</option>)}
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
    </details>
  );
}
