import datos from "../data/sugerenciasTerritorios.json";

const vecinos = new Map<string, Set<string>>();
for (const [a, b] of datos.vecinos) {
  for (const [origen, destino] of [[a, b], [b, a]]) {
    const adyacentes = vecinos.get(origen) ?? new Set<string>();
    adyacentes.add(destino);
    vecinos.set(origen, adyacentes);
  }
}

const esquinas = new Map<string, string[]>();
for (const { calles: [a, b], territorios } of datos.esquinas) {
  esquinas.set(`${a} y ${b}`, territorios);
  esquinas.set(`${b} y ${a}`, territorios);
}

function hastaDosSaltos(origenes: readonly string[]): Map<string, number> {
  const distancias = new Map(origenes.map(codigo => [codigo, 0]));
  let frente = [...origenes];
  for (let distancia = 1; distancia <= 2; distancia += 1) {
    const siguiente: string[] = [];
    for (const codigo of frente) {
      for (const vecino of vecinos.get(codigo) ?? []) {
        if (distancias.has(vecino)) continue;
        distancias.set(vecino, distancia);
        siguiente.push(vecino);
      }
    }
    frente = siguiente;
  }
  return distancias;
}

export function sugerirTerritorios(encuentro: string, seleccionados: string[]): string[] {
  const origenes = esquinas.get(encuentro.trim());
  if (!origenes) return [];
  const distancias = hastaDosSaltos(origenes);
  const alcanzablesDesdeCadaElegido = seleccionados.map(codigo => hastaDosSaltos([codigo]));
  return Array.from(distancias)
    .filter(([codigo]) => !seleccionados.includes(codigo) &&
      alcanzablesDesdeCadaElegido.every(alcanzables => alcanzables.has(codigo)))
    .sort(([a, distanciaA], [b, distanciaB]) =>
      distanciaA - distanciaB || a.localeCompare(b, "es", { numeric: true }))
    .map(([codigo]) => codigo);
}
