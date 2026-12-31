import { leerTokenCsrf } from "./api.ts";
import type { Participacion } from "./cartelera";

export type RespuestaPersonal = Exclude<Participacion["estado"], "pendiente">;
export const sinConfirmacion = "No se pudo comprobar si se guardó tu respuesta. Actualizá la ficha para revisarla.";

export async function responderParticipacion(
  actual: Participacion,
  respuesta: RespuestaPersonal,
  signal: AbortSignal,
): Promise<Participacion> {
  const { tipo, id, version } = actual;
  const r = await fetch("/api/mi-ficha/participacion/", {
    method: "POST",
    credentials: "same-origin",
    headers: { "Content-Type": "application/json", "X-CSRFToken": leerTokenCsrf() },
    body: JSON.stringify({ tipo, id, version, respuesta }),
    signal,
  });
  if (r.status === 401 || r.status === 403) throw new Error("Revisá tu sesión antes de volver a responder.");
  if (r.status === 404) throw new Error("Esta asignación ya no está disponible.");
  if (!r.headers.get("content-type")?.includes("application/json")) throw new Error(sinConfirmacion);
  const datos = await r.json();
  if (r.status === 409) {
    throw new Error(typeof datos?.detail === "string" && datos.detail.trim()
      ? datos.detail : "Cambió la asignación o tu respuesta. Actualizá la ficha.");
  }
  const nueva = datos?.participacion;
  if (!r.ok || nueva?.id !== id || nueva.tipo !== tipo || nueva.estado !== respuesta ||
      typeof nueva.version !== "string" || !nueva.version || typeof nueva.rol !== "string" ||
      typeof nueva.puede_responder !== "boolean") throw new Error(sinConfirmacion);
  return nueva;
}
