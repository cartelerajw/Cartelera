import { useEffect, useRef, useState } from "react";
import { guardarPreferencia, sinConfirmar, type CanalAvisos, type PreferenciasAvisosFicha } from "../lib/preferenciasAvisos";
import "./PreferenciasAvisos.css";

const nombres = { "": "Sin avisos", whatsapp: "WhatsApp", correo: "Correo electrónico" };

export function PreferenciasAvisos({ inicial, telefono, email, actualizar }: {
  inicial: PreferenciasAvisosFicha;
  telefono: string;
  email: string;
  actualizar: () => void;
}) {
  const [actual, mostrar] = useState(inicial);
  const [canal, elegir] = useState(inicial.canal);
  const [guardando, esperar] = useState(false);
  const [error, fallar] = useState("");
  const [mensaje, avisar] = useState("");
  const operacion = useRef<AbortController | null>(null);
  const destino = canal === "whatsapp" ? telefono : email;
  const cambio = canal !== actual.canal;

  useEffect(() => () => operacion.current?.abort(), []);

  async function guardar() {
    if (!cambio || operacion.current || error) return;
    const controlador = new AbortController();
    operacion.current = controlador;
    esperar(true);
    try {
      const signal = AbortSignal.any([controlador.signal, AbortSignal.timeout(15000)]);
      const nueva = await guardarPreferencia(actual, canal, signal);
      if (!controlador.signal.aborted) {
        mostrar(nueva);
        avisar("Preferencia guardada.");
      }
    } catch (e) {
      if (!controlador.signal.aborted) fallar(e instanceof Error && e.name === "Error" ? e.message : sinConfirmar);
    } finally {
      operacion.current = null;
      if (!controlador.signal.aborted) esperar(false);
    }
  }

  return <details className="preferencias-avisos">
    <summary>Avisos de asignaciones · {nombres[actual.canal]}</summary>
    <p className="ayuda">Los responsables de reuniones y Predicación pueden avisarte por el medio que autorices.</p>
    {actual.disponibles.length > 0 && <>
      <label>Cómo recibir los avisos
        <select value={canal} disabled={guardando || !!error} onChange={e => {
          elegir(e.target.value as CanalAvisos);
          avisar("");
        }}>
          <option value="">Sin avisos</option>
          {actual.disponibles.map(c => <option key={c} value={c}>{nombres[c]}</option>)}
        </select>
      </label>
      {canal && <p>{nombres[canal]} · <strong>{destino}</strong></p>}
    </>}
    {(!canal && cambio) && <p>Al guardar, retirás tu autorización para estos avisos.</p>}
    {actual.disponibles.length < 2 && <p className="ayuda">{!actual.disponibles.length
      ? "Tu ficha no tiene un celular o correo válido. " : ""}
      Si necesitás agregar o corregir un contacto, pedíselo al administrador.</p>}
    {error ? <div>
      <p role="alert">{error}</p>
      <button type="button" className="boton secundario" onClick={actualizar}>Actualizar ficha</button>
    </div> : <>
      {cambio && <div className="acciones">
        <button type="button" className="boton" disabled={guardando} onClick={() => void guardar()}>
          {canal ? "Autorizar avisos" : "Dejar de recibir avisos"}
        </button>
        <button type="button" className="enlace-boton" disabled={guardando} onClick={() => elegir(actual.canal)}>
          Cancelar
        </button>
      </div>}
      <span role="status">{guardando ? "Guardando preferencia…" : mensaje}</span>
    </>}
  </details>;
}
