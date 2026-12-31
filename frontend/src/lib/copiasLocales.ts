type Identidad = { id: string; instante: number };

const vigencia = 7 * 24 * 60 * 60 * 1000;
const codificador = new TextEncoder();
const esUUID = (id: string) => /^[0-9a-f]{8}-(?:[0-9a-f]{4}-){3}[0-9a-f]{12}$/.test(id);

function validar(condicion: boolean) {
  if (!condicion) throw new Error("La copia local no es válida.");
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

export async function guardarCifrada(
  prefijo: string, clave: string, { id, instante }: Identidad, datos: object, vigente: () => boolean,
): Promise<void> {
  validar(esUUID(id) && Number.isSafeInteger(instante) && instante > 0);
  const nombre = prefijo + id;
  const contenido = codificador.encode(JSON.stringify(datos));
  const iv = crypto.getRandomValues(new Uint8Array(12));
  const llave = await abrirClave(clave, "encrypt");
  const cifrado = await crypto.subtle.encrypt(parametros(nombre, instante, iv), llave, contenido);
  const valor = JSON.stringify({ instante, iv: base64(iv), datos: base64(new Uint8Array(cifrado)) });
  // Otra edición, guardado o descarte pudo terminar mientras se cifraba.
  if (vigente()) localStorage.setItem(nombre, valor);
}

export async function leerCifradas<T extends object>(
  prefijo: string, clave: string, interpretar: (texto: string) => T,
): Promise<(T & Identidad)[]> {
  const llave = await abrirClave(clave, "decrypt");
  const copias: (T & Identidad)[] = [];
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
      borrarCifrada(prefijo, id, instante);
      continue;
    }
    let contenido: T;
    try {
      const bytes = await crypto.subtle.decrypt(parametros(nombre, instante, decodificar(iv)), llave, decodificar(datos));
      contenido = interpretar(new TextDecoder().decode(bytes));
    } catch {
      // Copia dañada o de otra cuenta o congregación.
      continue;
    }
    if (localStorage.getItem(nombre) === valor) copias.push({ ...contenido, id, instante });
  }
  return copias.sort((a, b) => b.instante - a.instante);
}

export function borrarCifrada(prefijo: string, id: string, instante?: number): void {
  validar(esUUID(id));
  const nombre = prefijo + id;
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
