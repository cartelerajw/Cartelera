import type { Documento } from "../components/EditorReunion";
import { coincideRolPublica } from "./programaPublica.ts";

export type CopiaReunion = { id: string; instante: number; doc: Documento };
export type TipoCopia = "entre_semana" | "publica";

// Conservar sin cambios el nombre de las copias anteriores de Vida y Ministerio.
function prefijoCopia(tipo: string) {
  if (tipo === "entre_semana") return "cartelera:vm:v1:";
  if (tipo === "publica") return "cartelera:publica:v1:";
  throw new Error("Esta reunión no admite copias.");
}

const vigencia = 7 * 24 * 60 * 60 * 1000;
const codificador = new TextEncoder();
const esId = (n: number) => Number.isSafeInteger(n) && n > 0;
const esUUID = (id: string) => /^[0-9a-f]{8}-(?:[0-9a-f]{4}-){3}[0-9a-f]{12}$/.test(id);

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

function abrirClave(clave: string, uso: "encrypt" | "decrypt") {
  validar(/^[a-f0-9]{64}$/i.test(clave));
  const bytes = Uint8Array.from(clave.match(/../g)!, par => parseInt(par, 16));
  return crypto.subtle.importKey("raw", bytes, "AES-GCM", false, [uso]);
}

function base64(bytes: Uint8Array) {
  let texto = "";
  for (let i = 0; i < bytes.length; i += 8192) {
    texto += String.fromCharCode(...bytes.subarray(i, i + 8192));
  }
  return btoa(texto);
}

const decodificar = (s: string) => Uint8Array.from(atob(s), c => c.charCodeAt(0));

// El nombre de la entrada y su vencimiento quedan autenticados junto con el documento.
function parametros(nombre: string, instante: number, iv: Uint8Array<ArrayBuffer>) {
  return { name: "AES-GCM", iv, additionalData: codificador.encode(nombre + ":" + instante) };
}

export function nuevoIdCopia(): string {
  return crypto.randomUUID();
}

export async function guardarCopia(
  clave: string, { id, instante, doc }: CopiaReunion, vigente: () => boolean,
): Promise<void> {
  validar(esUUID(id) && Number.isSafeInteger(instante) && instante > 0);
  const nombre = prefijoCopia(doc.tipo) + id;
  const contenido = codificador.encode(JSON.stringify(documentoLocal(doc)));
  const iv = crypto.getRandomValues(new Uint8Array(12));
  const llave = await abrirClave(clave, "encrypt");
  const cifrado = await crypto.subtle.encrypt(parametros(nombre, instante, iv), llave, contenido);
  const valor = JSON.stringify({ instante, iv: base64(iv), datos: base64(new Uint8Array(cifrado)) });
  // Otra edición, guardado o descarte pudo terminar mientras se cifraba.
  if (vigente()) localStorage.setItem(nombre, valor);
}

export async function leerCopias(clave: string, tipo: TipoCopia = "entre_semana"): Promise<CopiaReunion[]> {
  const prefijo = prefijoCopia(tipo);
  const llave = await abrirClave(clave, "decrypt");
  const copias: CopiaReunion[] = [];
  // Las posiciones pueden cambiar al recoger copias vencidas o al guardar desde otra pestaña.
  const nombres = Array.from({ length: localStorage.length }, (_, i) => localStorage.key(i));
  for (const nombre of nombres) {
    if (!nombre?.startsWith(prefijo)) continue;
    const id = nombre.slice(prefijo.length);
    const valor = localStorage.getItem(nombre);
    if (!esUUID(id) || !valor) continue;
    let entrada;
    try {
      entrada = JSON.parse(valor);
    } catch {
      continue;
    }
    if (!Number.isSafeInteger(entrada?.instante)) continue;
    const { instante, iv, datos } = entrada;
    if (Date.now() - instante >= vigencia) {
      borrarCopia(id, instante, tipo);
      continue;
    }
    let doc: Documento;
    try {
      const bytes = await crypto.subtle.decrypt(parametros(nombre, instante, decodificar(iv)), llave, decodificar(datos));
      doc = documentoLocal(JSON.parse(new TextDecoder().decode(bytes)));
    } catch {
      // Copia dañada o de otra cuenta o congregación.
      continue;
    }
    if (doc.tipo === tipo && localStorage.getItem(nombre) === valor) copias.push({ id, instante, doc });
  }
  return copias.sort((a, b) => b.instante - a.instante);
}

export function borrarCopia(id: string, instante?: number, tipo = "entre_semana"): void {
  validar(esUUID(id));
  const nombre = prefijoCopia(tipo) + id;
  if (instante !== undefined) {
    const actual = localStorage.getItem(nombre);
    if (!actual) return;
    try {
      if (JSON.parse(actual)?.instante !== instante) return;
    } catch {
      return;
    }
  }
  localStorage.removeItem(nombre);
}
