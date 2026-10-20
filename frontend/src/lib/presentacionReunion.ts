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
