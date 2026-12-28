import type { Catalogos, Fila } from "./EditorPredicacion";
import { SelectorEsquina } from "./SelectorEsquina";

export function CampoEncuentro({ salida, lugares, numero, cambiar }: {
  salida: Fila;
  lugares: Catalogos["lugares"];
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
          <option value={salida.lugar}>Lugar anterior · solo para esta salida</option>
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
