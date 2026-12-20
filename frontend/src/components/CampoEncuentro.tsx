import type { Catalogos, Fila } from "./EditorPredicacion";
import { SelectorEsquina } from "./SelectorEsquina";

export function CampoEncuentro({ salida, lugares, territorios, numero, cambiar }: {
  salida: Fila;
  lugares: Catalogos["lugares"];
  territorios: Catalogos["territorios"];
  numero: number;
  cambiar: (valores: Pick<Fila, "lugar" | "encuentro">) => void;
}) {
  return <>
    <label>
      Encuentro público
      <input
        aria-label={`Encuentro de salida ${numero}`}
        aria-describedby={`encuentro-publico-ayuda-${numero}`}
        value={salida.encuentro ?? ""}
        placeholder="Esquina, hogar o sitio de interés"
        maxLength={250}
        onChange={evento => cambiar({ encuentro: evento.target.value, lugar: null })}
      />
      <small id={`encuentro-publico-ayuda-${numero}`}>Se muestra en la cartelera al publicar.</small>
    </label>
    <SelectorEsquina
      codigos={territorios.filter(territorio => salida.territorios.includes(territorio.id)).map(territorio => territorio.codigo)}
      encuentro={salida.encuentro}
      cambiar={encuentro => cambiar({ encuentro, lugar: null })}
    />
    <label>
      O elegí un lugar guardado
      <select
        aria-label={`Lugar guardado de salida ${numero}`}
        value={salida.lugar ?? ""}
        onChange={evento => {
          const lugar = evento.target.value ? Number(evento.target.value) : null;
          cambiar({ lugar, encuentro: lugar === null ? salida.encuentro : "" });
        }}
      >
        <option value="">Elegir lugar guardado…</option>
        {salida.lugar !== null && !lugares.some(lugar => lugar.id === salida.lugar) && (
          <option value={salida.lugar}>Lugar guardado inactivo</option>
        )}
        {lugares.map(lugar => (
          <option key={lugar.id} value={lugar.id}>
            {lugar.direccion ? `${lugar.nombre} — ${lugar.direccion}` : lugar.nombre}
          </option>
        ))}
      </select>
    </label>
  </>;
}
