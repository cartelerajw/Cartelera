import { leerTokenCsrf } from "./api.ts";

export type CanalAvisos = "" | "whatsapp" | "correo";
export type PreferenciasAvisosFicha = {
  canal: CanalAvisos;
  disponibles: Exclude<CanalAvisos, "">[];
  version: string;
};

export const sinConfirmar = "No se pudo confirmar el guardado. Actualizá la ficha para revisar tu preferencia.";

export async function guardarPreferencia(
  actual: PreferenciasAvisosFicha, canal: CanalAvisos, signal: AbortSignal,
): Promise<PreferenciasAvisosFicha> {
  if (canal && !actual.disponibles.includes(canal)) throw new Error("Revisá el contacto de tu ficha.");
  const respuesta = await fetch("/api/mi-ficha/avisos/", {
    method: "POST", credentials: "same-origin", signal,
    headers: { "Content-Type": "application/json", "X-CSRFToken": leerTokenCsrf() },
    body: JSON.stringify({ canal, version: actual.version }),
  });
  if (respuesta.status === 401 || respuesta.status === 403) throw new Error("Revisá tu sesión antes de guardar.");
  if (respuesta.status === 404) throw new Error("Tu ficha ya no está disponible.");
  if (respuesta.status === 409) throw new Error("Tu ficha cambió. Actualizala y revisá el contacto antes de guardar.");
  if (respuesta.status === 400) throw new Error("Revisá el contacto de tu ficha antes de guardar.");
  if (!respuesta.ok || !respuesta.headers.get("content-type")?.includes("application/json")) throw new Error(sinConfirmar);
  const nueva = (await respuesta.json())?.preferencias_avisos;
  if (nueva?.canal !== canal || typeof nueva.version !== "string" || !nueva.version ||
    !Array.isArray(nueva.disponibles) || !nueva.disponibles.every((c: unknown) => c === "whatsapp" || c === "correo") ||
    (canal && !nueva.disponibles.includes(canal))) throw new Error(sinConfirmar);
  return nueva;
}
