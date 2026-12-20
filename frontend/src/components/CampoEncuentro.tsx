import type { Catalogos, Fila } from "./EditorPredicacion";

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
        value={salida.encuentro ?? ""}
        placeholder="Esquina, hogar o sitio de interés"
        maxLength={250}
        onChange={evento => cambiar({ encuentro: evento.target.value, lugar: null })}
      />
    </label>
    <label>
      Lugar guardado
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
        {lugares.map(lugar => <option key={lugar.id} value={lugar.id}>{lugar.nombre}</option>)}
      </select>
    </label>
  </>;
}
