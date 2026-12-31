import type { Documento, Fila } from "../components/EditorPredicacion";
import { detalleHorario, pedirCoincidencias, type Coincidencia } from "./coincidencias.ts";

export const maximoSalidasHorario = 200;
export type CoincidenciaSalida = Coincidencia & { fila: number };

// Conservamos el índice de cada salida. Una fila incompleta no debe impedir
// comprobar las demás ni ocupar el lugar de otra al recibir la respuesta.
export function consultaHorarioSalidas({ desde, hasta, filas }: Documento): string | null {
  if (filas.length > maximoSalidasHorario) return null;
  const enSemana = (fecha: string) => fecha >= desde && fecha <= hasta;
  if (!filas.some(f => f.estado !== "cancelado" && enSemana(f.fecha) && f.hora && (f.conductor || f.auxiliar))) {
    return null;
  }
  return JSON.stringify({
    desde, hasta,
    filas: filas.map(f => ({
      id: f.id ?? null,
      fecha: enSemana(f.fecha) ? f.fecha : "",
      hora: f.hora.slice(0, 5),
      conductor: f.conductor,
      auxiliar: f.auxiliar,
    })),
  });
}

export async function comprobarHorarioSalidas(consulta: string, signal: AbortSignal) {
  const datos = await pedirCoincidencias("predicacion", consulta, signal);
  const { filas }: { filas: Pick<Fila, "conductor" | "auxiliar">[] } = JSON.parse(consulta);
  if (!datos.every((c): c is CoincidenciaSalida => {
    if (!("fila" in c) || typeof c.fila !== "number" || !Number.isInteger(c.fila)) return false;
    const fila = filas[c.fila];
    return fila && (c.persona === fila.conductor || c.persona === fila.auxiliar);
  })) throw new Error("La coincidencia no corresponde a la salida consultada.");
  return datos;
}

export function agruparPorSalida(datos: CoincidenciaSalida[]) {
  const grupos = new Map<number, CoincidenciaSalida[]>();
  for (const aviso of datos) {
    const grupo = grupos.get(aviso.fila);
    if (grupo) grupo.push(aviso);
    else grupos.set(aviso.fila, [aviso]);
  }
  return grupos;
}

export function detalleAvisosSalida(avisos: CoincidenciaSalida[], fecha: string) {
  // Otra fila de la semana puede tener cambios pendientes, incluso si ya estaba publicada.
  const detalles = avisos.map(c => c.actividad === "Predicación"
    ? `otra salida de Predicación a las ${c.inicio}`
    : detalleHorario(c, fecha));
  return [...new Set(detalles)].join(" y ");
}
