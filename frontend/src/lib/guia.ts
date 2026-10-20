import { errorFormulario } from "./api.ts";

export const MAX_PDF_BYTES = 10 * 1024 * 1024;
export const ERROR_TAMANO_GUIA = "La Guía supera el máximo de 10 MB. Selecciona un PDF más pequeño.";

export async function leerRespuestaGuia<T>(respuesta: Response): Promise<T> {
  // Un proxy ajeno a la plantilla también puede devolver un 413 en HTML.
  if (respuesta.status === 413) throw new Error(ERROR_TAMANO_GUIA);
  if (!respuesta.headers.get("content-type")?.includes("application/json"))
    throw new Error("No se pudo analizar la Guía. Comprueba la conexión y el tamaño del PDF.");
  const datos = await respuesta.json();
  if (!respuesta.ok) throw new Error(errorFormulario(datos));
  return datos as T;
}
