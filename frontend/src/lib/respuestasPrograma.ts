export type SeccionRespuestas = "reuniones" | "salidas" | "exhibidores";

const grupos = [
  { estado: "rechazado", titulo: "Necesitan reemplazo" },
  { estado: "pendiente", titulo: "Pendientes" },
  { estado: "confirmado", titulo: "Confirmadas" },
  { estado: "sin_cuenta", titulo: "Sin cuenta" },
] as const;

type Respuesta = {
  nombre: string;
  rol: string;
  estado: (typeof grupos)[number]["estado"];
};

type Programa = {
  titulo: string;
  fecha: string;
  hora: string;
  respuestas: Respuesta[];
};

// Se cuentan puestos, incluso cuando una persona participa más de una vez.
export function agruparRespuestas(respuestas: Respuesta[]) {
  return grupos.map(grupo => ({
    ...grupo, filas: respuestas.filter(r => r.estado === grupo.estado),
  })).filter(grupo => grupo.filas.length > 0);
}

export async function consultarRespuestas(seccion: SeccionRespuestas, id: number, signal: AbortSignal) {
  const r = await fetch(`/api/participaciones/${seccion}/${id}/`, {
    credentials: "same-origin", cache: "no-store", signal,
  });
  if (r.status === 401 || r.status === 403) {
    throw Error("Tu sesión o tus permisos no permiten consultar las respuestas.");
  }
  if (r.status === 404) throw Error("El programa ya no está disponible. Actualizá la cartelera.");
  if (!r.ok) throw Error("No se pudieron consultar las respuestas.");
  const programa: Programa = await r.json();
  if (typeof programa?.titulo !== "string" || !/^\d{4}-\d\d-\d\d$/.test(programa.fecha) ||
    !Number.isFinite(Date.parse(programa.fecha)) || typeof programa.hora !== "string" ||
    !Array.isArray(programa.respuestas) ||
    !programa.respuestas.every(f => f && typeof f.nombre === "string" && typeof f.rol === "string" &&
      grupos.some(g => g.estado === f.estado))) {
    throw Error("No se recibieron los datos completos del programa.");
  }
  return programa;
}
