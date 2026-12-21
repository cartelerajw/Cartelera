import { fechaLocal, sumarDias } from "../lib/cartelera.ts";
import type { Apoyo, Pagina, Parte, Registro } from "../lib/cartelera.ts";

// Ejemplos creados para esta demostración. Sus fechas siguen el calendario de Montevideo.
const personas = Array.from({ length: 12 }, (_, i) => `Persona de ejemplo ${String(i + 1).padStart(2, "0")}`);
const grupos: Registro[] = [
  { id: 1, nombre: "Grupo de ejemplo A", superintendente: personas[0], auxiliar: personas[1], integrantes: personas.slice(2, 6) },
  { id: 2, nombre: "Grupo de ejemplo B", superintendente: personas[6], auxiliar: personas[7], integrantes: personas.slice(8, 12) },
];
const responsabilidades: Registro[] = [
  { id: 1, titulo: "Coordinación de ejemplo", persona: personas[0] },
  { id: 2, titulo: "Programas de ejemplo", persona: personas[2] },
  { id: 3, titulo: "Audio, video y plataforma", persona: personas[7] },
];

function territorio(id: number, oeste: number, color: string): Registro {
  // Rectángulos y puntos imaginarios, sin usar límites ni manzanas de Cartelera Real.
  const este = oeste + 0.004;
  const norte = -34.929;
  const sur = -34.933;
  return {
    id,
    codigo: `DEMO-0${id}`,
    color,
    geometria: {
      type: "Polygon",
      coordinates: [[[oeste, norte], [oeste, sur], [este, sur], [este, norte], [oeste, norte]]],
    },
    manzanas: [
      { etiqueta: "A", longitud: oeste + 0.001, latitud: norte - 0.0015 },
      { etiqueta: "B", longitud: este - 0.001, latitud: sur + 0.0015 },
    ],
  };
}

const territorios = [
  territorio(1, -56.085, "#326d92"),
  territorio(2, -56.08, "#537e64"),
];
const apoyos: Apoyo[] = [
  "Audio", "Video", "Micrófono 1", "Micrófono 2", "Plataforma",
  "Acomodador de entrada", "Acomodador de auditorio",
].map((funcion, i) => ({ funcion, persona: personas[i] }));

type Tema = Omit<Parte, "id" | "orden" | "hora_prevista">;
const temasVida: Tema[] = [
  { seccion: "Encabezado", titulo: "Referencia semanal de ejemplo", texto: "Material ficticio para recorrer la cartelera.", tipo_actividad: "informativa", asignaciones: [] },
  { seccion: "Apertura", titulo: "Bienvenida", texto: "", duracion_minutos: 5, asignaciones: [{ rol: "Presidente", persona: personas[0] }] },
  { seccion: "Tesoros de la Biblia", titulo: "Lectura de ejemplo", texto: "", duracion_minutos: 10, asignaciones: [{ rol: "Participante", persona: personas[1] }] },
  { seccion: "Seamos mejores maestros", titulo: "Presentación de ejemplo", texto: "", duracion_minutos: 5, asignaciones: [{ rol: "Estudiante", persona: personas[2] }, { rol: "Ayudante", persona: personas[3] }] },
  { seccion: "Nuestra vida cristiana", titulo: "Conversación de ejemplo", texto: "", duracion_minutos: 15, asignaciones: [{ rol: "Conductor", persona: personas[4] }] },
  { seccion: "Cierre", titulo: "Comentarios finales", texto: "", duracion_minutos: 5, asignaciones: [{ rol: "Presidente", persona: personas[0] }] },
];
const temasPublica: Tema[] = [
  { seccion: "Apertura", titulo: "Presidente", texto: "", asignaciones: [{ rol: "Presidente", persona: personas[6] }] },
  { seccion: "Apertura", titulo: "12", texto: "", tipo_actividad: "cancion", asignaciones: [] },
  { seccion: "Discurso público", titulo: "Discurso de ejemplo", texto: "", asignaciones: [{ rol: "Orador", persona: personas[7] }] },
  { seccion: "Datos", titulo: "Congregación", texto: "Congregación de ejemplo", tipo_actividad: "informativa", asignaciones: [] },
  { seccion: "Estudio", titulo: "Estudio de ejemplo", texto: "", asignaciones: [{ rol: "Conductor", persona: personas[8] }, { rol: "Lector", persona: personas[9] }] },
];

function programaVida(id: number, fecha: string): Registro {
  let minutos = 19 * 60 + 30;
  const horaPrevista = () => `${fecha}T${String(Math.floor(minutos / 60)).padStart(2, "0")}:${String(minutos % 60).padStart(2, "0")}:00-03:00`;
  const partes = temasVida.map((tema, i) => {
    const hora_prevista = tema.duracion_minutos ? horaPrevista() : null;
    minutos += tema.duracion_minutos ?? 0;
    return { ...tema, id: i + 1, orden: i + 1, hora_prevista };
  });
  return {
    id, fecha, hora: "19:30:00", estado: "publicado", tipo: "entre_semana",
    titulo: "Vida y Ministerio · Ejemplo", partes, apoyos, fin_previsto: horaPrevista(),
  };
}

function crearDatos(hoy: string): Record<string, Registro[]> {
  const diaSemana = new Date(`${hoy}T12:00:00Z`).getUTCDay() || 7;
  const lunes = sumarDias(hoy, 1 - diaSemana);
  const semanas = [-2, -1, 0, 1, 2, 3].map(semana => sumarDias(lunes, semana * 7));
  return {
    territorios,
    grupos,
    responsabilidades,
    precursores: [personas[2], personas[5], personas[10]].map((persona, i) => ({
      id: i + 1, persona, tipo: "Regular", fecha_referencia: lunes,
    })),
    agasajo: [],
    anuncios: [],
    salidas: semanas.flatMap((inicio, i) => [
      { id: 2 * i + 1, fecha: sumarDias(inicio, 4), hora: "16:00:00", estado: "publicado", modalidad: "presencial",
        lugar: "Punto de encuentro de ejemplo", conductor: personas[2], auxiliar: personas[3], territorios: ["DEMO-01"] },
      { id: 2 * i + 2, fecha: sumarDias(inicio, 5), hora: "10:00:00", estado: "publicado", modalidad: "telefonica",
        conductor: personas[6], territorios: ["DEMO-02"] },
    ]),
    reuniones: semanas.flatMap((inicio, i) => [
      programaVida(2 * i + 1, sumarDias(inicio, 4)),
      { id: 2 * i + 2, fecha: sumarDias(inicio, 6), hora: "10:00:00", estado: "publicado", tipo: "publica",
        titulo: "Reunión pública · Ejemplo", apoyos,
        partes: temasPublica.map((tema, n) => ({ ...tema, id: n + 1, orden: n + 1 })) },
    ]),
    limpieza: semanas.map((inicio, i) => {
      const grupo = grupos[i % grupos.length];
      return {
        id: i + 1, inicio, fin: sumarDias(inicio, 6), estado: "publicado",
        grupo: grupo.nombre, superintendente: grupo.superintendente, auxiliar: grupo.auxiliar,
      };
    }),
  };
}

function fechaValida(fecha: string): boolean {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(fecha)) return false;
  const valor = new Date(`${fecha}T12:00:00Z`);
  return !Number.isNaN(valor.valueOf()) && valor.toISOString().slice(0, 10) === fecha;
}

export function consultarDemostracionPages(url: string, hoy = fechaLocal()): Pagina | { fecha: string | null } {
  const origen = "https://cartelera.invalid";
  const { pathname, searchParams, origin } = new URL(url, origen);
  const datos = crearDatos(hoy);
  const endpoint = /^\/api\/([a-z]+)\/$/.exec(pathname)?.[1];
  if (origin !== origen || (pathname !== "/api/reuniones/siguiente/" && (!endpoint || !Object.hasOwn(datos, endpoint)))) {
    throw new Error("Esta consulta no está disponible en la demostración.");
  }

  const tipo = searchParams.get("tipo");
  const reuniones = datos.reuniones.filter(r => !tipo || r.tipo === tipo);
  if (pathname === "/api/reuniones/siguiente/") {
    return { fecha: reuniones.find(r => r.fecha! >= hoy)?.fecha ?? null };
  }
  let resultados = endpoint === "reuniones" ? reuniones : datos[endpoint!];
  if (endpoint === "limpieza" || endpoint === "salidas" || endpoint === "reuniones") {
    const desde = searchParams.get("desde") ?? hoy;
    const hasta = searchParams.get("hasta") ?? sumarDias(hoy, 42);
    if (!fechaValida(desde) || !fechaValida(hasta) || desde > hasta || hasta > sumarDias(desde, 366))
      throw new Error("Revisa las fechas: el periodo debe ser ordenado y no superar 366 días.");
    resultados = endpoint === "limpieza"
      ? resultados.filter(r => r.inicio! <= hasta && r.fin! >= desde)
      : resultados.filter(r => desde <= r.fecha! && r.fecha! <= hasta);
  }
  if ((endpoint === "limpieza" || endpoint === "salidas") && searchParams.get("orden") === "reciente") {
    resultados = resultados.filter(r => r.estado === "publicado").sort(
      (a, b) => (b.fecha ?? b.inicio ?? "").localeCompare(a.fecha ?? a.inicio ?? "") ||
        (b.hora ?? "").localeCompare(a.hora ?? "") || b.id - a.id,
    );
  }
  const pagina = Number(searchParams.get("pagina") ?? 1);
  if (!Number.isInteger(pagina) || pagina < 1)
    throw new Error("La página debe ser un entero positivo.");
  const fin = pagina * 50;
  return { total: resultados.length, pagina, hay_mas: fin < resultados.length, resultados: resultados.slice(fin - 50, fin) };
}
