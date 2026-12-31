import type { Documento, Fila } from "../components/EditorPredicacion";
import { firmaSalidas } from "./cambiosEdicion.ts";
import { borrarCifrada, guardarCifrada, leerCifradas } from "./copiasLocales.ts";

export { nuevoIdCopia } from "./copiasLocales.ts";

const prefijo = "cartelera:predicacion:v1:";
export type FilaLocal = Pick<Fila,
  "id" | "fecha" | "hora" | "modalidad" | "lugar" | "encuentro" |
  "conductor" | "auxiliar" | "territorios" | "notas" | "estado"
>;
type Datos = {
  doc: Pick<Documento, "desde" | "hasta" | "version"> & { filas: FilaLocal[] };
  eliminar: number[];
};
export type CopiaPredicacion = Datos & { id: string; instante: number };

// La respuesta del editor también puede traer campos restringidos y catálogos.
// Tanto la comparación como la copia se limitan a los datos recuperables.
function filaLocal(fila: FilaLocal): FilaLocal {
  const { id, fecha, hora, modalidad, lugar, encuentro, conductor, auxiliar, territorios, notas, estado } = fila;
  return {
    ...(id !== undefined ? { id } : {}), fecha, hora, modalidad, lugar, encuentro,
    conductor, auxiliar, territorios, notas, estado,
  };
}

export function firmaPublica(filas: FilaLocal[]): string {
  return firmaSalidas(filas.map(filaLocal).sort((a, b) => (a.id ?? 0) - (b.id ?? 0)));
}

const esId = (n: number) => Number.isSafeInteger(n) && n > 0;
const esFecha = (s: string) => typeof s === "string" && /^\d{4}-\d\d-\d\d$/.test(s)
  && Number.isFinite(Date.parse(s)) && new Date(s).toISOString().slice(0, 10) === s;

function validar(condicion: boolean) {
  if (!condicion) throw new Error("La copia de Predicación no es válida.");
}

function datosLocales({ doc, eliminar }: Datos): Datos {
  const { desde, hasta, version } = doc;
  validar(esFecha(desde) && esFecha(hasta) && new Date(desde).getUTCDay() === 1
    && Date.parse(hasta) - Date.parse(desde) === 6 * 86400000);
  validar(typeof version === "string" && version.length > 0 && Array.isArray(doc.filas));
  validar(Array.isArray(eliminar) && eliminar.every(esId));
  const ids = new Set(eliminar);
  validar(ids.size === eliminar.length);
  const filas = doc.filas.map(fila => {
    const f = filaLocal(fila);
    if (f.id == null) {
      validar(f.estado === "borrador");
    } else {
      validar(esId(f.id) && !ids.has(f.id) && ["borrador", "publicado", "cancelado"].includes(f.estado));
      ids.add(f.id);
    }
    validar(f.fecha === "" || (esFecha(f.fecha) && desde <= f.fecha && f.fecha <= hasta));
    validar(typeof f.hora === "string" && (!f.hora || /^(?:[01]\d|2[0-3]):[0-5]\d(?::[0-5]\d(?:\.\d+)?)?$/.test(f.hora)));
    validar(f.modalidad === "presencial" || f.modalidad === "telefonica");
    validar(typeof f.encuentro === "string" && typeof f.notas === "string");
    validar([f.lugar, f.conductor, f.auxiliar].every(n => n === null || esId(n)));
    validar(Array.isArray(f.territorios) && f.territorios.every(esId));
    return f;
  });
  return { doc: { desde, hasta, version, filas }, eliminar };
}

export async function guardarCopia(clave: string, copia: CopiaPredicacion, vigente: () => boolean): Promise<void> {
  await guardarCifrada(prefijo, clave, copia, datosLocales(copia), vigente);
}

export function leerCopias(clave: string): Promise<CopiaPredicacion[]> {
  return leerCifradas(prefijo, clave, texto => datosLocales(JSON.parse(texto)));
}

export function borrarCopia(id: string, instante?: number): void {
  borrarCifrada(prefijo, id, instante);
}

// Cada salida guardada debe aparecer exactamente una vez, en las filas o en
// las bajas explícitas de borradores. Una copia incompatible solo se consulta.
export function restaurarPredicacion(copia: CopiaPredicacion, servidor: Documento): Documento | null {
  let datos: Datos;
  try {
    datos = datosLocales(copia);
  } catch {
    return null;
  }
  const { doc, eliminar } = datos;
  if (doc.desde !== servidor.desde || doc.hasta !== servidor.hasta || doc.version !== servidor.version) return null;
  const originales = new Map(servidor.filas.map(f => [f.id, f]));
  if (originales.size !== servidor.filas.length) return null;
  for (const id of eliminar) {
    if (originales.get(id)?.estado !== "borrador") return null;
    originales.delete(id);
  }
  const filas: Fila[] = [];
  for (const f of doc.filas) {
    if (f.id == null) {
      filas.push({ ...f, notas_privadas: "", telefono_conductor: "", telefono_auxiliar: "", acceso_virtual: "" });
      continue;
    }
    const original = originales.get(f.id);
    if (!original || original.estado !== f.estado) return null;
    // Conservar los privados solo si la respuesta actual los incluyó.
    filas.push({ ...original, ...f });
    originales.delete(f.id);
  }
  return originales.size === 0 ? { ...servidor, filas } : null;
}
