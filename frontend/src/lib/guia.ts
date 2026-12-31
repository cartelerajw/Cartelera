import { errorFormulario, leerTokenCsrf } from "./api.ts";

export const MAX_PDF_BYTES = 10 * 1024 * 1024;
export const ERROR_TAMANO_GUIA = "La Guía supera el máximo de 10 MB. Selecciona un PDF más pequeño.";

export function anioGuia(nombre: string): string | undefined {
  return /^mwb_S_(20\d\d|2100)(?:0[1-9]|1[0-2])(?:\D|$)/i.exec(nombre)?.[1];
}

export type Lote = {
  revision: string;
  seleccion: { inicio: string; fecha: string; hora: string }[];
  minutosIntermedia: string;
};

export type Alta = { creados: number; programas: { id: number; fecha: string }[] };

export function altaConfirmada(datos: unknown, lote: Lote): datos is Alta {
  if (!datos || typeof datos !== "object") return false;
  const { creados, programas } = datos as Partial<Alta>;
  if (creados !== lote.seleccion.length || !creados || !Array.isArray(programas) ||
      programas.length !== creados) return false;
  const fechas = new Set(lote.seleccion.map(s => s.fecha));
  const ids = new Set<number>();
  return programas.every(p => {
    if (!p || !Number.isSafeInteger(p.id) || p.id <= 0 || ids.has(p.id) || !fechas.delete(p.fecha)) return false;
    ids.add(p.id);
    return true;
  });
}

// Un rechazo explícito permite corregir la selección. Ante una respuesta incierta
// primero hay que comprobar el lote, sin volver a enviarlo.
export class RechazoGuia extends Error {}

function formularioLote(lote: Lote, accion: "crear" | "comprobar") {
  const formulario = new FormData();
  formulario.set("accion", accion);
  formulario.set("revision", lote.revision);
  formulario.set("seleccion", JSON.stringify(lote.seleccion));
  if (lote.minutosIntermedia) formulario.set("minutos_intermedia", lote.minutosIntermedia);
  return formulario;
}

export async function enviarGuia<T>(archivo: File, anio: string, signal: AbortSignal, lote?: Lote) {
  if (archivo.size > MAX_PDF_BYTES) throw new RechazoGuia(ERROR_TAMANO_GUIA);
  const formulario = lote ? formularioLote(lote, "crear") : new FormData();
  formulario.set("archivo", archivo);
  formulario.set("anio", anio);
  const respuesta = await solicitarGuia(formulario, signal);
  if (respuesta.status === 202) throw new Error("El servidor todavía está procesando la Guía.");
  return leerRespuestaGuia<T>(respuesta);
}

export async function comprobarGuia(lote: Lote, signal: AbortSignal) {
  const respuesta = await solicitarGuia(formularioLote(lote, "comprobar"), signal);
  if (respuesta.status === 202) return { pendiente: true };
  return leerRespuestaGuia<unknown>(respuesta);
}

async function solicitarGuia(formulario: FormData, signal: AbortSignal) {
  const respuesta = await fetch("/api/editores/reuniones/guia/", {
    method: "POST", credentials: "same-origin", signal,
    headers: { "X-CSRFToken": leerTokenCsrf() }, body: formulario,
  });
  if (formulario.has("accion") && respuesta.status >= 400 && respuesta.status < 500 &&
      respuesta.status !== 408) {
    if (respuesta.status === 413) throw new RechazoGuia(ERROR_TAMANO_GUIA);
    if (respuesta.status === 401 || respuesta.status === 403)
      throw new RechazoGuia("Revisá tu sesión y los permisos para crear borradores.");
    if (!respuesta.headers.get("content-type")?.includes("application/json"))
      throw new RechazoGuia("La solicitud fue rechazada. Revisá los datos y volvé a intentarlo.");
    throw new RechazoGuia(errorFormulario(await respuesta.json()));
  }
  return respuesta;
}

export async function leerRespuestaGuia<T>(respuesta: Response): Promise<T> {
  // Un proxy ajeno a la plantilla también puede devolver un 413 en HTML.
  if (respuesta.status === 413) throw new Error(ERROR_TAMANO_GUIA);
  if (respuesta.status >= 500 || !respuesta.headers.get("content-type")?.includes("application/json"))
    throw new Error("No se pudo analizar la Guía. Comprueba la conexión y el tamaño del PDF.");
  const datos = await respuesta.json();
  if (!respuesta.ok) throw new Error(errorFormulario(datos));
  return datos as T;
}
