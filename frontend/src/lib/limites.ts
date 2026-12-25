import type { Polygon, MultiPolygon, Position } from "geojson";

export interface Pieza {
  id: string;
  territorio: number;
  codigo: string;
  color: string;
  letras: string[];
  editable: boolean;
  geometria: Polygon | MultiPolygon;
}
export interface Paso {
  accion: "mover" | "insertar" | "quitar";
  punto: Position;
  destino?: Position;
}

export function anillos(p: Pieza): Position[][] {
  return p.geometria.type === "Polygon" ? p.geometria.coordinates : p.geometria.coordinates.flat();
}
export function medio(a: Position, b: Position) {
  return [(a[0] + b[0]) / 2, (a[1] + b[1]) / 2];
}
export function igual(a: Position, b: Position) {
  return a[0] === b[0] && a[1] === b[1];
}
export function lados(p: Pieza) {
  return anillos(p).flatMap(aro => aro.slice(1).map((b, i) => ({ a: aro[i], b, pieza: p })));
}
export type Lado = ReturnType<typeof lados>[number];

// Un tramo de dos manzanas del mismo territorio es interior, aun si los
// anillos se recorren en sentidos opuestos.
export function perimetro(red: Lado[], territorio: number) {
  const bordes = new Map<string, Lado | null>();
  for (const lado of red) {
    if (lado.pieza.territorio !== territorio) continue;
    const clave = [lado.a.join(","), lado.b.join(",")].sort().join("|");
    bordes.set(clave, bordes.has(clave) ? null : lado);
  }
  return Array.from(bordes.values()).filter((l): l is Lado => l !== null);
}

// Aproximación local solo para buscar candidatos. El destino queda en la recta GeoJSON.
function metros(a: Position, b: Position) {
  return 111320 * Math.hypot((a[0]-b[0])*Math.cos(a[1]*Math.PI/180), a[1]-b[1]);
}
function proyectar(p: Position, {a,b}: Lado) {
  const dx = b[0]-a[0], dy = b[1]-a[1], cos2 = Math.cos(p[1]*Math.PI/180)**2;
  const t = ((p[0]-a[0])*dx*cos2 + (p[1]-a[1])*dy) / (dx*dx*cos2 + dy*dy);
  if (!(t > 0)) return a;
  if (t >= 1) return b;
  const pie = [a[0]+t*dx, a[1]+t*dy];
  return metros(pie,a) < 0.05 ? a : metros(pie,b) < 0.05 ? b : pie;
}

export function ajustar(p: Position, origen: Position, red: Lado[], radio: number) {
  let vertice, borde;
  let maxVertice = radio, maxBorde = radio;
  for (const lado of red) {
    if (igual(lado.a, origen) || igual(lado.b, origen)) continue;
    const d = metros(p, lado.a);
    if (d < maxVertice) {
      vertice = lado.a;
      maxVertice = d;
    }
    const pie = proyectar(p, lado);
    const distancia = metros(pie, p);
    if (distancia < maxBorde) {
      borde = pie;
      maxBorde = distancia;
    }
  }
  return vertice ?? borde ?? p;
}

// Solo proponer un tramo enfrentado y cercano. No extender polígonos por proximidad global.
export function sugerirUnion({a,b,pieza}: Lado, red: Lado[]) {
  const largo = metros(a,b);
  let mejor: { vecino: Pieza; pasos: Paso[]; distancia: number } | undefined;
  if (largo < 2) return;
  for (const otro of red) {
    if (otro.pieza.id === pieza.id || !otro.pieza.editable) continue;
    const inicio = proyectar(a, otro), fin = proyectar(b, otro);
    const distancia = Math.max(metros(inicio,a), metros(fin,b));
    if (distancia < .01 && metros(inicio,fin) >= largo * .99) return;
    if (distancia > 20 || distancia >= (mejor?.distancia ?? Infinity)) continue;
    if (metros(inicio,fin) < largo * .85) continue;
    const pasos: Paso[] = [];
    if (!igual(a,inicio)) pasos.push({accion:"mover", punto:a, destino:inicio});
    if (!igual(b,fin)) pasos.push({accion:"mover", punto:b, destino:fin});
    mejor = {vecino: otro.pieza, pasos, distancia};
  }
  return mejor;
}
