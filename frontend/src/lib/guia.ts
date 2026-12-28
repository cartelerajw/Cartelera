import { comprobarRespuestaEdicion, errorFormulario, leerTokenCsrf } from "./api.ts";

export const MAX_PDF_BYTES = 10 * 1024 * 1024;
export const ERROR_TAMANO_GUIA = "La Guía supera el máximo de 10 MB. Selecciona un PDF más pequeño.";

export function anioGuia(nombre: string): string | undefined {
  return /^mwb_S_(20\d\d|2100)(?:0[1-9]|1[0-2])(?:\D|$)/i.exec(nombre)?.[1];
}

type Lote = {
  revision: string;
  seleccion: { inicio: string; fecha: string; hora: string }[];
  minutosIntermedia: string;
};

export async function enviarGuia<T>(archivo: File, anio: string, signal: AbortSignal, lote?: Lote) {
  if (archivo.size > MAX_PDF_BYTES) throw new Error(ERROR_TAMANO_GUIA);
  const formulario = new FormData();
  formulario.set("archivo", archivo);
  formulario.set("anio", anio);
  if (lote) {
    formulario.set("accion", "crear");
    formulario.set("revision", lote.revision);
    formulario.set("seleccion", JSON.stringify(lote.seleccion));
    if (lote.minutosIntermedia) formulario.set("minutos_intermedia", lote.minutosIntermedia);
  }
  const respuesta = await fetch("/api/editores/reuniones/guia/", {
    method: "POST", credentials: "same-origin", signal,
    headers: { "X-CSRFToken": leerTokenCsrf() }, body: formulario,
  });
  if (lote && respuesta.status !== 413) comprobarRespuestaEdicion(respuesta);
  return leerRespuestaGuia<T>(respuesta);
}

export async function leerRespuestaGuia<T>(respuesta: Response): Promise<T> {
  // Un proxy ajeno a la plantilla también puede devolver un 413 en HTML.
  if (respuesta.status === 413) throw new Error(ERROR_TAMANO_GUIA);
  if (!respuesta.headers.get("content-type")?.includes("application/json"))
    throw new Error("No se pudo analizar la Guía. Comprueba la conexión y el tamaño del PDF.");
  const datos = await respuesta.json();
  if (!respuesta.ok) throw new Error(errorFormulario(datos));
  return datos as T;
}
