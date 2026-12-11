import type { Documento } from "../components/EditorReunion";
import { coincideRolPublica, type RolPublica } from "./programaPublica.ts";

const normal = (s: string) => s.normalize("NFD").replace(/[\u0300-\u036f]/g, "").toLowerCase().trim();

export function esTituloCongregacion(titulo: string) {
  return normal(titulo) === "congregacion";
}

function esDiscursoPublica(parte: Documento["partes"][number]) {
  return normal(parte.seccion) === "discurso publico" && parte.tipo_actividad !== "informativa";
}

export function localizarCamposPublica(partes: Documento["partes"]) {
  return {
    cancion: partes.findIndex(p => p.tipo_actividad === "cancion"),
    discurso: partes.findIndex(esDiscursoPublica),
    congregacion: partes.findIndex(p => esTituloCongregacion(p.titulo)),
  };
}

export function esTituloDeFormatoPublica(parte: Pick<Documento["partes"][number], "titulo" | "tipo_actividad">) {
  return esTituloCongregacion(parte.titulo) || (parte.tipo_actividad === "informativa" &&
    ["presidente", "conductor y lector"].includes(normal(parte.titulo)));
}

export function localizarPuestoPublica(doc: Documento, rol: RolPublica) {
  const actividad = doc.partes.findIndex(p => p.asignaciones.some(a => coincideRolPublica(a.rol, rol)));
  return actividad < 0 ? null : {
    actividad,
    puesto: doc.partes[actividad].asignaciones.findIndex(a => coincideRolPublica(a.rol, rol)),
  };
}

/** Reutilizar la actividad explícita; no crear otro discurso al asignar su orador. */
export function asignarPersonaPublica(doc: Documento, rol: RolPublica, persona: number | null): Documento {
  const encontrado = localizarPuestoPublica(doc, rol);
  if (encontrado) return { ...doc, partes: doc.partes.map((p, i) => i !== encontrado.actividad ? p : {
    ...p, asignaciones: p.asignaciones.map((a, j) => j === encontrado.puesto ? { ...a, persona } : a),
  }) };
  if (persona === null) return doc;
  const actividad = rol === "Orador"
    ? doc.partes.findIndex(esDiscursoPublica)
    : rol === "Conductor" || rol === "Lector"
      ? doc.partes.findIndex(p => normal(p.seccion) === "estudio" && (
        p.tipo_actividad === "estudio" || p.asignaciones.some(a => coincideRolPublica(a.rol, "Conductor") || coincideRolPublica(a.rol, "Lector"))
      ))
      : -1;
  const asignacion = { rol, persona, requerido: null };
  if (actividad >= 0) return { ...doc, partes: doc.partes.map((p, i) => i !== actividad ? p : { ...p, asignaciones: [...p.asignaciones, asignacion] }) };
  return { ...doc, partes: [...doc.partes, {
    seccion: rol === "Orador" ? "Discurso público" : "Estudio",
    titulo: rol === "Orador" ? "" : rol === "Presidente" ? "Presidente" : "Conductor y lector",
    texto: "", tipo_actividad: rol === "Orador" ? "expositiva" : "informativa",
    duracion_minutos: null, asignaciones: [asignacion],
  }] };
}
