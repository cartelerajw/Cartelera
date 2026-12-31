import type { Documento } from "../components/EditorReunion";
import { coincideRolPublica } from "./programaPublica.ts";
import { borrarCifrada, guardarCifrada, leerCifradas } from "./copiasLocales.ts";

export { nuevoIdCopia } from "./copiasLocales.ts";

export type CopiaReunion = { id: string; instante: number; doc: Documento };
export type TipoCopia = "entre_semana" | "publica";

// Conservar sin cambios el nombre de las copias anteriores de Vida y Ministerio.
function prefijoCopia(tipo: string) {
  if (tipo === "entre_semana") return "cartelera:vm:v1:";
  if (tipo === "publica") return "cartelera:publica:v1:";
  throw new Error("Esta reunión no admite copias.");
}

const esId = (n: number) => Number.isSafeInteger(n) && n > 0;

function validar(condicion: boolean) {
  if (!condicion) throw new Error("La copia de la reunión no es válida.");
}

// Lista explícita de campos. Ni el acceso virtual ni los catálogos forman parte de la copia.
function documentoLocal(d: Documento): Documento {
  const { id, version, estado, fecha, hora, tipo, titulo, notas, usa_imagenes } = d;
  validar(estado === "borrador" || estado === "publicado");
  validar(id === undefined
    ? version === undefined && estado === "borrador"
    : esId(id) && typeof version === "string" && version.length > 0);
  validar(typeof titulo === "string" && typeof notas === "string" && typeof usa_imagenes === "boolean");
  validar(typeof fecha === "string" && (!fecha || (/^\d{4}-\d\d-\d\d$/.test(fecha)
    && new Date(fecha).toISOString().slice(0, 10) === fecha)));
  validar(typeof hora === "string" && (!hora || /^(?:[01]\d|2[0-3]):[0-5]\d(?::[0-5]\d(?:\.\d+)?)?$/.test(hora)));
  validar(Array.isArray(d.partes) && Array.isArray(d.apoyos));
  const partes = d.partes.map(({ id, seccion, tipo_actividad, titulo, texto, duracion_minutos, asignaciones }) => {
    validar((id == null || esId(id)) && [seccion, tipo_actividad, titulo, texto].every(t => typeof t === "string"));
    validar((duracion_minutos === null || Number.isFinite(duracion_minutos)) && Array.isArray(asignaciones));
    return {
      id, seccion, tipo_actividad, titulo, texto, duracion_minutos,
      asignaciones: asignaciones.map(({ id, rol, persona, requerido, orador_externo }) => {
        validar((id == null || esId(id)) && typeof rol === "string" && (persona === null || esId(persona)));
        validar(requerido === null || typeof requerido === "boolean");
        if (orador_externo != null) {
          validar(tipo === "publica" && coincideRolPublica(rol, "Orador") && persona === null &&
            typeof orador_externo === "string" && orador_externo.length <= 150);
        }
        return { id, rol, persona, requerido, orador_externo };
      }),
    };
  });
  const apoyos = d.apoyos.map(({ funcion, persona }) => {
    validar(typeof funcion === "string" && esId(persona));
    return { funcion, persona };
  });
  return { id, version, estado, fecha, hora, tipo, titulo, notas, usa_imagenes, partes, apoyos };
}

export async function guardarCopia(
  clave: string, copia: CopiaReunion, vigente: () => boolean,
): Promise<void> {
  await guardarCifrada(prefijoCopia(copia.doc.tipo), clave, copia, documentoLocal(copia.doc), vigente);
}

export async function leerCopias(clave: string, tipo: TipoCopia = "entre_semana"): Promise<CopiaReunion[]> {
  return leerCifradas(prefijoCopia(tipo), clave, texto => {
    const doc = documentoLocal(JSON.parse(texto));
    validar(doc.tipo === tipo);
    return { doc };
  });
}

export function borrarCopia(id: string, instante?: number, tipo = "entre_semana"): void {
  borrarCifrada(prefijoCopia(tipo), id, instante);
}
