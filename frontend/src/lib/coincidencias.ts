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

// Los minutos conocidos garantizan solo un mínimo si todavía faltan tiempos.
function minutosConocidos(doc: Documento): number | null {
  const minutos = doc.partes.reduce((total, parte) => parte.tipo_actividad === "informativa"
    ? total : total + (parte.duracion_minutos ?? 0), 0);
  return minutos || null;
}

export function alcancePublica(doc: Documento): string {
  if (doc.tipo !== "publica") return "";
  const minutos = minutosConocidos(doc);
  if (minutos === null) return "Sin duración definida, solo se comprueba el inicio de la reunión.";
  if (!doc.partes.some(p => p.tipo_actividad !== "informativa" && p.duracion_minutos === null)) return "";
  return minutos === 1 ? "Faltan duraciones. Solo se comprueba el primer minuto."
    : `Faltan duraciones. Solo se comprueban los primeros ${minutos} minutos.`;
}

/** El cuerpo también es la clave de la consulta. Editar títulos o reordenar puestos no la cambia. */
export function consultaCoincidencias(doc: Documento): string | null {
  if (doc.tipo !== "entre_semana" && doc.tipo !== "publica") return null;
  if (!doc.fecha || !doc.hora || doc.estado === "cancelado") return null;
  const personas = new Set<number>();
  for (const parte of doc.partes) {
    // En Pública algunos puestos, como Presidente, se guardan en filas informativas.
    for (const puesto of parte.asignaciones) {
      if (puesto.persona && !puesto.orador_externo) personas.add(puesto.persona);
    }
  }
  for (const apoyo of doc.apoyos) {
    if (apoyo.persona) personas.add(apoyo.persona);
  }
  if (!personas.size) return null;
  return JSON.stringify({
    fecha: doc.fecha,
    hora: doc.hora.slice(0, 5),
    duracion_minutos: minutosConocidos(doc),
    personas: [...personas].sort((a, b) => a - b),
    reunion: doc.id ?? null,
  });
}

export function detalleHorario(c: Coincidencia, fecha: string) {
  const dia = c.fecha === fecha ? "" : c.fecha.split("-").reverse().join("/") + " · ";
  const horas = c.fin ? `${c.inicio}–${c.fin}` : c.inicio;
  return `${c.actividad} · ${dia}${horas} (${c.estado})`;
}

export function comprobarCoincidencias(consulta: string, signal: AbortSignal) {
  return pedirCoincidencias("reuniones", consulta, signal);
}

export async function pedirCoincidencias(
  seccion: "reuniones" | "predicacion",
  consulta: string,
  signal: AbortSignal,
): Promise<Coincidencia[]> {
  const ruta = seccion === "reuniones"
    ? "/api/editores/reuniones/coincidencias/"
    : "/api/editores/predicacion/coincidencias/";
  const respuesta = await fetch(ruta, {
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
