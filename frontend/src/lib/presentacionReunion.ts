export function tramosDeSeccion<T extends { seccion: string }>(partes: T[]) {
  const tramos: { nombre: string; partes: T[] }[] = [];
  for (const parte of partes) {
    const nombre = parte.seccion.trim() || "Sin sección";
    const anterior = tramos.at(-1);
    if (anterior?.nombre === nombre) anterior.partes.push(parte);
    else tramos.push({ nombre, partes: [parte] });
  }
  return tramos;
}

// Solo presentación de la sección explícita; no deduce actividades ni reglas.
export function colorSeccion(nombre: string) {
  const clave = nombre.toLocaleLowerCase("es");
  return ({
    "tesoros de la biblia": "tesoros",
    "seamos mejores maestros": "maestros",
    "nuestra vida cristiana": "vida-cristiana",
  } as Record<string, string>)[clave] || "neutral";
}

export const seccionesVida = [
  "Encabezado",
  "Apertura",
  "Tesoros de la Biblia",
  "Seamos mejores maestros",
  "Nuestra vida cristiana",
  "Cierre",
];

const claveSeccion = (nombre: string) => nombre.trim().replace(/\s+/g, " ").normalize("NFD")
  .replace(/[\u0300-\u036f]/g, "").toLocaleLowerCase("es");
const ordenSeccionesVida = seccionesVida.map(claveSeccion);

export function seccionesParaAgregarVida(partes: readonly { seccion: string }[]) {
  const opciones = new Map(seccionesVida.slice(1).map(seccion => [claveSeccion(seccion), seccion]));
  for (const { seccion } of partes) {
    const clave = claveSeccion(seccion);
    if (clave && clave !== "encabezado" && !opciones.has(clave)) opciones.set(clave, seccion);
  }
  return [...opciones.values()];
}

export function destinoActividadVida(partes: readonly { seccion: string }[], seccion: string) {
  const clave = claveSeccion(seccion);
  const ultima = partes.reduce((indice, parte, i) => claveSeccion(parte.seccion) === clave ? i : indice, -1);
  if (ultima >= 0) return { indice: ultima + 1, seccion: partes[ultima].seccion };

  const orden = ordenSeccionesVida.indexOf(clave);
  const siguiente = orden < 0 ? -1 : partes.findIndex(parte => ordenSeccionesVida.indexOf(claveSeccion(parte.seccion)) > orden);
  return { indice: siguiente < 0 ? partes.length : siguiente, seccion };
}
