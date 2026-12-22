import type { Registro } from "./cartelera";

const normal = (s: string) => s.normalize("NFD").replace(/[\u0300-\u036f]/g, "").toLowerCase().trim();
export const rolesPublica = {
  Presidente: ["presidente"],
  Orador: ["orador", "orador visitante", "conferenciante", "conferencista"],
  Conductor: ["conductor", "conductor del estudio"],
  Lector: ["lector"],
} as const;
export type RolPublica = keyof typeof rolesPublica;
export function coincideRolPublica(valor: string, rol: RolPublica) {
  return (rolesPublica[rol] as readonly string[]).includes(normal(valor));
}
export function filasPublica(r: Registro): { etiqueta: string; valor: string }[] {
  const partes = r.partes || [];
  const persona = (...roles: string[]) => partes.flatMap(p => p.asignaciones)
    .filter(a => roles.includes(normal(a.rol))).map(a => a.persona).filter(Boolean).join(" · ");
  const campo = (etiquetas: string[]) => partes.find(p => etiquetas.includes(normal(p.titulo)) || etiquetas.includes(normal(p.seccion)));
  const valor = (p: typeof partes[number] | undefined, etiquetas: string[]) =>
    p ? (etiquetas.includes(normal(p.titulo)) ? p.texto : p.titulo) : "";
  const discurso = campo(["discurso", "discurso público", "discurso publico"]);
  const cancion = partes.find(p => p.tipo_actividad === "cancion") || campo(["cantico", "cancion"]);
  const congregacion = campo(["congregación", "congregacion"]);
  return [
    { etiqueta: "Presidente", valor: persona(...rolesPublica.Presidente) },
    { etiqueta: "Cántico", valor: valor(cancion, ["cancion", "cantico"]).replace(/^(?:canci[oó]n|c[aá]ntico)\s*/i, "") },
    { etiqueta: "Discurso", valor: valor(discurso, ["discurso", "discurso publico"]) },
    { etiqueta: "Orador", valor: persona(...rolesPublica.Orador) },
    { etiqueta: "Congregación", valor: valor(congregacion, ["congregacion"]) },
    { etiqueta: "Conductor", valor: persona(...rolesPublica.Conductor) },
    { etiqueta: "Lector", valor: persona(...rolesPublica.Lector) },
  ];
}

export const funcionesApoyo = [
  ["Audio", ["audio"]], ["Video", ["video"]],
  ["Mic 1", ["microfono 1", "microfono_1", "mic 1"]],
  ["Mic 2", ["microfono 2", "microfono_2", "mic 2"]],
  ["Plataforma", ["plataforma"]],
  ["Acomodador entrada", ["acomodador de entrada", "entrada"]],
  ["Acomodador auditorio", ["acomodador de auditorio", "auditorio"]],
] as const;

export function filasApoyo(r: Registro) {
  return funcionesApoyo.map(([etiqueta, aliases]) => ({ etiqueta,
    persona: (r.apoyos || []).filter(a => (aliases as readonly string[]).includes(normal(a.funcion))).map(a => a.persona).join(" · "),
  }));
}
