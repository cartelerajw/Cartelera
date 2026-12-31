import { useState } from "react";
import { SelectorPersonaIntegrado } from "./SelectorPersonaIntegrado";
import { candidatosPuesto, type PersonaReunion } from "../lib/habilitacionesReunion";

export function OradorPublica({ personas, puesto, fecha, cambiar }: {
  personas: PersonaReunion[];
  puesto?: { rol: string; persona: number | null; orador_externo?: string | null };
  fecha: string;
  cambiar: (persona: number | null, nombre: string | null) => void;
}) {
  const [manual, setManual] = useState(false);
  const invitado = puesto?.orador_externo != null || (manual && !puesto?.persona);
  const actual = puesto?.persona ?? null;
  return <div className="orador-publica">
    {invitado ? (
      <label>Nombre del orador invitado
        <input type="text" aria-label="Nombre del orador invitado" autoComplete="off" placeholder="Nombre y apellido" maxLength={150}
          value={puesto?.orador_externo ?? ""} onChange={e => cambiar(null, e.target.value)} />
        <small>Se mostrará en el programa. Sin ficha no se comprueban los horarios del orador.</small>
      </label>
    ) : (
      <SelectorPersonaIntegrado etiqueta="Orador" personas={candidatosPuesto(personas, puesto?.rol ?? "Orador", actual)}
        valor={actual} fechaReferencia={fecha} onChange={id => cambiar(id, null)} />
    )}
    <button type="button" className="enlace-boton" onClick={() => {
      setManual(!invitado);
      if (actual !== null || puesto?.orador_externo != null) cambiar(null, null);
    }}>{invitado ? "Elegir de la lista" : "Escribir orador invitado"}</button>
  </div>;
}
