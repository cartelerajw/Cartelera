import { useEffect, useRef, useState } from "react";
import type { Participacion } from "../lib/cartelera";
import { responderParticipacion, sinConfirmacion, type RespuestaPersonal } from "../lib/responderParticipacion";
import "./RespuestaParticipacion.css";

const estados = {
  pendiente: "Pendiente de respuesta",
  confirmado: "Participación confirmada",
  rechazado: "No podés participar",
};

export function RespuestaParticipacion({ inicial, detalle, actualizar }: {
  inicial: Participacion;
  detalle: string;
  actualizar: () => void;
}) {
  const [actual, mostrar] = useState(inicial);
  const [cambiando, cambiar] = useState(false);
  const [guardando, guardar] = useState(false);
  const [error, avisar] = useState("");
  const operacion = useRef<AbortController | null>(null);
  const { tipo, id, rol, estado, puede_responder } = actual;
  const pendiente = estado === "pendiente";
  const contexto = rol + " · " + detalle;

  useEffect(() => () => operacion.current?.abort(), []);

  async function responder(respuesta: RespuestaPersonal) {
    if (operacion.current || !puede_responder || error || respuesta === estado) return;
    if (respuesta === "rechazado" && !window.confirm(
      "¿Indicar que no podés participar?\n\n" + contexto + "\n\nEl responsable verá que necesitás un reemplazo.",
    )) return;
    const controller = new AbortController();
    operacion.current = controller;
    guardar(true);
    try {
      const signal = AbortSignal.any([controller.signal, AbortSignal.timeout(15000)]);
      const nueva = await responderParticipacion(actual, respuesta, signal);
      if (!controller.signal.aborted) {
        mostrar(nueva);
        cambiar(false);
      }
    } catch (e) {
      if (!controller.signal.aborted) avisar(e instanceof Error && e.name === "Error" ? e.message : sinConfirmacion);
    } finally {
      operacion.current = null;
      if (!controller.signal.aborted) guardar(false);
    }
  }

  if (!puede_responder && pendiente) return null;
  return (
    <div className="respuesta-participacion" role="group" aria-label={contexto} data-tipo={tipo} data-id={id}>
      {(tipo === "salida" || tipo === "exhibidor") && <strong>{rol}</strong>}
      {error ? <>
        <p role="alert">{error}</p>
        <button className="boton secundario" type="button" onClick={actualizar}>Actualizar ficha</button>
      </> : <>
        <span role="status">{guardando ? "Guardando respuesta…" : estados[estado]}</span>
        {puede_responder && <div className="acciones">
          {!pendiente && (
            <button className="enlace-boton" type="button" disabled={guardando} aria-expanded={cambiando}
              onClick={() => cambiar(!cambiando)}>
              {cambiando ? "Volver" : "Cambiar respuesta"}
            </button>
          )}
          {(pendiente || cambiando) && estado !== "confirmado" && (
            <button className="boton" type="button" disabled={guardando} onClick={() => void responder("confirmado")}>
              Confirmar participación
            </button>
          )}
          {(pendiente || cambiando) && estado !== "rechazado" && (
            <button className="boton secundario" type="button" disabled={guardando} onClick={() => void responder("rechazado")}>
              No puedo participar
            </button>
          )}
        </div>}
      </>}
    </div>
  );
}
