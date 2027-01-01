import type { Ficha, Participacion } from "./cartelera";

const fuentes = {
  asignacion: "asignaciones",
  apoyo: "apoyos",
  salida: "salidas",
  exhibidor: "exhibidores",
} as const;

type Fuente = (typeof fuentes)[Participacion["tipo"]];
type Pendiente<F extends Fuente> = {
  fuente: F;
  registro: Ficha[F][number];
  participacion: Participacion;
  fecha: string;
  hora: string;
};
export type PendienteFicha = { [F in Fuente]: Pendiente<F> }[Fuente];

function participacionPendiente(p: Participacion | undefined, fuente: Fuente): p is Participacion {
  // La sede determina si todavía se puede responder, incluso si el dispositivo usa otra zona horaria.
  return p?.estado === "pendiente" && p.puede_responder === true && fuentes[p.tipo] === fuente &&
    Number.isSafeInteger(p.id) && p.id > 0 && typeof p.version === "string" && !!p.version.trim() &&
    typeof p.rol === "string" && !!p.rol.trim();
}

function porResponder<F extends Fuente>(fuente: F, registros: Ficha[F][number][]): Pendiente<F>[] {
  const tareas: Pendiente<F>[] = [];
  for (const registro of registros) {
    const { participacion, fecha } = registro;
    if (registro.estado !== "publicado" || !participacionPendiente(participacion, fuente)) continue;
    if ("id" in registro && registro.id !== participacion.id) continue;
    const hora = fuente === "exhibidores" ? ("inicio" in registro && registro.inicio) : registro.hora;
    if (!fecha || !/^\d{4}-\d\d-\d\d$/.test(fecha) || !Number.isFinite(Date.parse(fecha))) continue;
    if (!hora || !/^([01]\d|2[0-3]):[0-5]\d(:[0-5]\d)?$/.test(hora)) continue;
    tareas.push({ fuente, registro, participacion, fecha, hora });
  }
  return tareas;
}

export function pendientesFicha(ficha: Ficha): PendienteFicha[] {
  const tareas = [
    ...porResponder("asignaciones", ficha.asignaciones),
    ...porResponder("apoyos", ficha.apoyos),
    ...porResponder("salidas", ficha.salidas),
    ...porResponder("exhibidores", ficha.exhibidores),
  ];
  // Al coincidir los horarios, conservar el orden de las partes de la reunión.
  return tareas.sort((a, b) => a.fecha.localeCompare(b.fecha) ||
    a.hora.padEnd(8, ":00").localeCompare(b.hora.padEnd(8, ":00")));
}

export function actualizarParticipacion(ficha: Ficha, anterior: Participacion, nueva: Participacion): Ficha {
  if (nueva.tipo !== anterior.tipo || nueva.id !== anterior.id) return ficha;
  const fuente = fuentes[anterior.tipo];
  const registros = ficha[fuente];
  const indice = registros.findIndex(({ estado, participacion }) =>
    estado === "publicado" && participacion?.tipo === anterior.tipo &&
    participacion.id === anterior.id && participacion.version === anterior.version);
  if (indice < 0) return ficha;
  const copia = registros.slice();
  copia[indice] = { ...copia[indice], participacion: nueva };
  return { ...ficha, [fuente]: copia };
}
