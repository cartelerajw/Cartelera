import type { Documento } from "../components/EditorReunion";
import { leerTokenCsrf } from "./api.ts";

export type Coincidencia = {
  persona: number;
  actividad: "Reunión" | "Predicación" | "Exhibidores";
  fecha: string;
  inicio: string;
  fin: string | null;
  estado: "borrador" | "publicado";
};

/** El cuerpo también es la clave de la consulta. Editar títulos o reordenar puestos no la cambia. */
export function consultaCoincidencias(doc: Documento): string | null {
  if (!doc.fecha || !doc.hora || doc.estado === "cancelado") return null;
  const personas = new Set<number>();
  let minutos = 0;
  for (const parte of doc.partes) {
    for (const puesto of parte.asignaciones) {
      if (puesto.persona) personas.add(puesto.persona);
    }
    // Si quedan tiempos por completar, solo se puede garantizar esta duración mínima.
    if (parte.tipo_actividad !== "informativa") minutos += parte.duracion_minutos ?? 0;
  }
  for (const apoyo of doc.apoyos) {
    if (apoyo.persona) personas.add(apoyo.persona);
  }
  if (!personas.size) return null;
  return JSON.stringify({
    fecha: doc.fecha,
    hora: doc.hora.slice(0, 5),
    duracion_minutos: minutos || null,
    personas: [...personas].sort((a, b) => a - b),
    reunion: doc.id ?? null,
  });
}

export async function comprobarCoincidencias(consulta: string, signal: AbortSignal): Promise<Coincidencia[]> {
  const respuesta = await fetch("/api/editores/reuniones/coincidencias/", {
    method: "POST",
    credentials: "same-origin",
    headers: { "Content-Type": "application/json", "X-CSRFToken": leerTokenCsrf() },
    body: consulta,
    signal,
  });
  if (!respuesta.ok) throw new Error("No se pudieron comprobar los horarios.");
  const datos = await respuesta.json();
  if (!Array.isArray(datos?.coincidencias) || !datos.coincidencias.every((c: Coincidencia) =>
    c && Number.isInteger(c.persona) && typeof c.fecha === "string" &&
    typeof c.inicio === "string" && (c.fin === null || typeof c.fin === "string") &&
    ["Reunión", "Predicación", "Exhibidores"].includes(c.actividad) &&
    ["borrador", "publicado"].includes(c.estado)
  )) throw new Error("Respuesta de horarios incompleta.");
  return datos.coincidencias;
}
