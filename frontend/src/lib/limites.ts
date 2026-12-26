import type { Polygon, MultiPolygon, Position } from "geojson";

export interface Pieza {
  id: string;
  territorio: number;
  codigo: string;
  color: string;
  letras: string[];
  puntos?: number[];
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

// Misma tolerancia que edicion_limites.interior para una proyección redondeada.
function interior(p: Position, a: Position, b: Position) {
  const dx = b[0] - a[0], dy = b[1] - a[1];
  const t = ((p[0] - a[0]) * dx + (p[1] - a[1]) * dy) / (dx * dx + dy * dy);
  return t > 0 && t < 1 && Math.abs(a[0] + dx*t - p[0]) < 1e-11 && Math.abs(a[1] + dy*t - p[1]) < 1e-11;
}

// Una frontera puede estar dividida de forma distinta a cada lado. Tomamos
// el vecino más próximo en cada tramo antes de contar las ramas del cruce.
function cortes(a: Position, b: Position, vertices: Position[]) {
  return vertices.filter(p => interior(p, a, b))
    .sort((p,q) => ((p[0]-q[0])*(b[0]-a[0]) + (p[1]-q[1])*(b[1]-a[1])));
}

export function redEdicion(piezas: Pieza[]) {
  const red = piezas.flatMap(lados);
  const vertices = [...new Map(red.map(l => [l.a.join(","), l.a])).values()];
  return {red, vertices};
}
type RedEdicion = ReturnType<typeof redEdicion>;

export function impedimento(punto: Position, {red, vertices}: RedEdicion) {
  const ramas = new Set<string>();
  for (const {a,b,pieza} of red) {
    if (!igual(punto,a) && !igual(punto,b) && !interior(punto,a,b)) continue;
    if (!pieza.editable) return "El punto pertenece a un límite de solo lectura.";
    for (const p of [a,b]) {
      if (igual(p,punto)) continue;
      ramas.add((cortes(punto,p,vertices)[0] ?? p).join(","));
    }
    if (igual(punto,a) && anillos(pieza).some(aro => aro.length <= 4 && aro.includes(a))) {
      return "Este contorno necesita sus tres vértices. Podés mover el punto o agregar otro antes de quitarlo.";
    }
  }
  if (ramas.size !== 2) return "En este cruce se unen varios bordes. Podés moverlo, pero no quitarlo.";
}

// Borrador local: conservar las piezas intactas por referencia para deshacer.
// Django sigue validando la topología completa al revisar y al confirmar.
export function aplicarPaso(piezas: Pieza[], paso: Paso, malla = redEdicion(piezas)): Pieza[] {
  const {punto, accion, destino} = paso;
  if (accion === "quitar") {
    const motivo = impedimento(punto, malla);
    if (motivo) throw Error(motivo);
  }
  const existe = malla.vertices.some(v => igual(v, punto));
  if (accion === "insertar" && existe) throw Error("Ya existe un vértice allí. Mové ese punto.");
  if (accion !== "insertar" && !existe) throw Error("Elegí un vértice del mapa.");
  const afectados = new Set<Pieza>();
  for (const {a,b,pieza} of malla.red) {
    if (igual(a,punto) || interior(punto,a,b)) {
      if (!pieza.editable) throw Error("El punto pertenece a un límite de solo lectura.");
      afectados.add(pieza);
    }
  }
  if (!afectados.size) throw Error("Volvé a elegir el tramo.");

  function modificar(aro: Position[]) {
    const nuevo: Position[] = [];
    for (let i = 0; i < aro.length - 1; i++) {
      const a = aro[i], b = aro[i+1];
      if (!igual(a,punto) && !igual(b,punto) && !interior(punto,a,b)) {
        nuevo.push(a);
        continue;
      }
      const tramo = [a, ...cortes(a,b,malla.vertices), b];
      for (let j = 0; j < tramo.length - 1; j++) {
        const v = tramo[j];
        if (igual(v,punto)) {
          if (destino) nuevo.push(destino);
        } else {
          nuevo.push(v);
          if (destino && interior(punto,v,tramo[j+1])) nuevo.push(destino);
        }
      }
    }
    nuevo.push(nuevo[0]);
    if (nuevo.length < 4) throw Error("El contorno necesita al menos tres vértices.");
    if (nuevo.some((v,i) => i && igual(v,nuevo[i-1]))) throw Error("Ya hay un punto ahí. Usá Quitar punto para unir los tramos.");
    return nuevo;
  }

  function actualizar(aro: Position[], pieza: Pieza) {
    const resultado = afectados.has(pieza) ? modificar(aro) : aro;
    if (!destino) return resultado;
    // Si se ajusta a otro borde, insertar también el vértice en el vecino.
    let dividido: Position[] | undefined;
    for (let i = resultado.length - 2; i >= 0; i--) {
      if (interior(destino, resultado[i], resultado[i+1])) {
        dividido ??= resultado.slice();
        dividido.splice(i+1, 0, destino);
      }
    }
    return dividido ?? resultado;
  }
  return piezas.map(p => {
    if (!p.editable) return p;
    let cambio = false;
    const transformar = (aro: Position[]) => {
      const siguiente = actualizar(aro, p);
      if (siguiente !== aro) cambio = true;
      return siguiente;
    };
    const g = p.geometria;
    const geometria = g.type === "Polygon"
      ? {...g, coordinates:g.coordinates.map(transformar)}
      : {...g, coordinates:g.coordinates.map(pol => pol.map(transformar))};
    return cambio ? {...p, geometria} : p;
  });
}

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

export function ajustar(p: Position, origen: Position, red: Lado[], radio: number, tolerancia = 0) {
  let vertice, borde;
  let maxVertice = Math.max(radio, tolerancia), maxBorde = maxVertice;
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
  // A escala de centímetros, priorizar primero la misma esquina y después
  // el borde exacto antes de atraer el punto hacia una esquina más lejana.
  if (vertice && maxVertice <= tolerancia) return vertice;
  if (borde && maxBorde <= tolerancia) return borde;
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
