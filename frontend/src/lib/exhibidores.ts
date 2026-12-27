import type { Registro } from "./cartelera";

export type PersonaTurno = { id: number; nombre: string };
export type Contacto = PersonaTurno & {
  telefono: string; trato: string; congregacion: string; avisar_a: number | null; nota: string; version: string;
};
export type FilaTurno = {
  persona: number; nombre: string; ausente: boolean; sustituto: number | null;
  asistencia: boolean | null; avisado: boolean; avisado_lluvia: boolean;
};
export type Seguimiento = { id: number; version: string; filas: FilaTurno[]; lluvia: boolean };
export type Coordinacion = { turnos: Seguimiento[]; personas: PersonaTurno[] };

export function fechasExtra(fecha: string, hasta: string, paso: 1 | 7) {
  const dias: string[] = [];
  const fin = Date.parse(hasta);
  const salto = paso * 86400000;
  for (let d = Date.parse(fecha) + salto; d <= fin && dias.length < 500; d += salto)
    dias.push(new Date(d).toISOString().slice(0, 10));
  return dias;
}

export function franja(t: Registro) {
  return t.inicio?.slice(0, 5) + " – " + t.fin?.slice(0, 5);
}

export function coinciden(a: Registro, b: Registro) {
  return a.fecha === b.fecha && a.lugar_id === b.lugar_id && a.especial === b.especial && b.estado !== "cancelado"
    && a.inicio! < b.fin! && b.inicio! < a.fin!;
}

export function previstos(f: FilaTurno) {
  return f.ausente ? f.sustituto : f.persona;
}

// Una coincidencia parcial no cubre por sí sola todo el horario.
export function faltantes(t: Registro, turnos: Registro[]) {
  if (t.estado === "cancelado") return [];
  const cruzados = turnos.filter(o => coinciden(t, o));
  const cortes = [...new Set(cruzados.flatMap(o => [o.inicio!, o.fin!]))]
    .filter(h => h >= t.inicio! && h <= t.fin!).sort();
  return cortes.slice(1).flatMap((fin, i) => {
    const inicio = cortes[i];
    const activos = cruzados.filter(o => o.inicio! <= inicio && o.fin! >= fin);
    const personas = new Set(activos.flatMap(o => o.participantes ?? []));
    const faltan = (t.cupo ?? 2) - personas.size;
    return faltan > 0 ? [{ inicio, fin, faltan }] : [];
  });
}

export const recordatorio = "Hola {nombre}, te recordamos el turno del {fecha} de {horario} en {punto}. Compañía prevista: {companeros}.";
export const avisoLluvia = "Hola {nombre}, hay aviso de lluvia para el {fecha} de {horario} en {punto}. Por favor, confirmá con quien coordina antes de salir.";

export function mensaje(texto: string, valores: Record<string, string>, trato: string) {
  return texto.replace(/\{([^{}]+)\}/g, (original, clave: string) => {
    if (clave.includes("|")) {
      const [el, ella] = clave.split("|");
      return trato === "hermana" ? ella : trato === "hermano" ? el : el + "/" + ella;
    }
    return Object.hasOwn(valores, clave) ? valores[clave] : original;
  });
}
