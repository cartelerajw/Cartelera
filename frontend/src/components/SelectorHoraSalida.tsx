import { perfil } from "../lib/cartelera";
const todas = Array.from({ length: 48 }, (_, i) =>
  `${String(Math.floor(i / 2)).padStart(2, "0")}:${i % 2 ? "30" : "00"}`,
);

export function SelectorHoraSalida({ hora, cambiar }: {
  hora: string;
  cambiar: (hora: string) => void;
}) {
  const valor = hora.slice(0, 5);
  const habituales = perfil.salidas;
  return <label>
    Hora
    <select data-hora-salida value={valor} onChange={e => cambiar(e.target.value)}>
      <option value="">Seleccionar hora</option>
      {valor && !todas.includes(valor) && <option value={valor}>{valor} (horario anterior)</option>}
      <optgroup label="Horarios habituales">
        {habituales.map(h => <option key={h}>{h}</option>)}
      </optgroup>
      <optgroup label="Otros horarios">
        {todas.filter(h => !habituales.includes(h)).map(h => <option key={h}>{h}</option>)}
      </optgroup>
    </select>
  </label>;
}
