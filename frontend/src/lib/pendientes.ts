export type Pendiente = {
  tarea: "reuniones" | "salidas" | "exhibidores" | "limpieza" | "agasajo" | "anuncios";
  tipo?: "entre_semana" | "publica" | "especial";
  id: number;
  titulo: string;
  fecha: string;
  hora: string;
  estado: "borrador" | "publicado" | "cancelado";
  editable: boolean;
  borrador: boolean;
  reemplazos?: number;
  por_confirmar?: number;
  vacantes: number;
  sin_clasificar: number;
  avisos: number;
  lluvia?: number;
  revisar: number;
};

export const categorias = {
  reemplazos: "Necesitan reemplazo",
  por_confirmar: "Por confirmar",
  borrador: "Borradores",
  vacantes: "Puestos sin cubrir",
  avisos: "Avisos pendientes",
  revisar: "Contactos por revisar",
};

export type Categoria = keyof typeof categorias;
export type ResultadoPendientes = {
  desde: string;
  hasta: string;
  filas: Pendiente[];
  categorias: Record<Categoria, boolean>;
};

const areas = {
  entre_semana: "Vida y Ministerio", publica: "Reunión Pública", especial: "Reunión especial",
  reuniones: "Reuniones", salidas: "Predicación", exhibidores: "Exhibidores",
  limpieza: "Limpieza", agasajo: "Agasajo", anuncios: "Anuncios",
};

export function area(fila: Pendiente) {
  return areas[fila.tipo ?? fila.tarea];
}

export function totales(filas: Pendiente[]) {
  const total = { reemplazos: 0, por_confirmar: 0, borrador: 0, vacantes: 0, avisos: 0, revisar: 0 };
  for (const fila of filas) {
    total.reemplazos += fila.reemplazos ?? 0;
    total.por_confirmar += fila.por_confirmar ?? 0;
    total.borrador += Number(fila.borrador);
    total.vacantes += fila.vacantes;
    total.avisos += fila.avisos;
    total.revisar += fila.revisar;
  }
  return total;
}

export function detalle(fila: Pendiente) {
  const datos = [];
  if (fila.reemplazos) datos.push(fila.reemplazos === 1 ? "1 reemplazo" : fila.reemplazos + " reemplazos");
  if (fila.por_confirmar) datos.push(fila.por_confirmar + " por confirmar");
  if (fila.estado === "cancelado") datos.push("Cancelación");
  if (fila.borrador) datos.push("Borrador");
  if (fila.estado === "borrador" && (fila.avisos || fila.revisar)) datos.push("Retiro");
  const libres = fila.vacantes - fila.sin_clasificar;
  if (libres) datos.push(fila.tarea === "salidas" ? "Falta conductor" :
    libres === 1 ? "1 puesto sin cubrir" : libres + " puestos sin cubrir");
  if (fila.sin_clasificar) datos.push(fila.sin_clasificar + " por definir");
  const avisos = fila.avisos - (fila.lluvia ?? 0);
  if (avisos) datos.push(avisos === 1 ? "1 aviso" : avisos + " avisos");
  if (fila.lluvia) datos.push(fila.lluvia === 1 ? "1 aviso de lluvia" : fila.lluvia + " avisos de lluvia");
  if (fila.revisar) datos.push(fila.revisar + " por revisar");
  return datos.join(" · ");
}

export function accionesPendiente(fila: Pendiente, categoria: Categoria | "todos") {
  const { tarea, estado, editable, reemplazos, por_confirmar } = fila;
  const seguimiento = categoria === "reemplazos" || categoria === "por_confirmar";
  const respuestas = (seguimiento || categoria === "todos") && estado === "publicado" &&
    (reemplazos || por_confirmar) && (tarea === "reuniones" || tarea === "salidas" || tarea === "exhibidores")
    ? tarea : undefined;
  let edicion: string | undefined;
  if (editable) {
    if (respuestas && reemplazos && categoria !== "por_confirmar") edicion = "Gestionar reemplazo";
    else if (!seguimiento && fila.vacantes) edicion = "Completar";
    else if (!seguimiento && fila.borrador) edicion = "Abrir borrador";
  }
  return { respuestas, edicion, avisos: !seguimiento && Boolean(fila.avisos || fila.revisar) };
}
