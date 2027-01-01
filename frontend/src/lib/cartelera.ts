export type Seccion =
  | "inicio"
  | "predicacion"
  | "entre-semana"
  | "reunion-publica"
  | "apoyo"
  | "territorios"
  | "limpieza"
  | "agasajo"
  | "anuncios"
  | "grupos"
  | "precursores"
  | "responsabilidades"
  | "conductores"
  | "exhibidores"
  | "mi-ficha"
  | "panel"
  | "sistema";
export const esDemostracionPages = import.meta.env?.MODE === "pages";

export interface PerfilCartelera {
  nombre: string;
  siglas: string;
  zona: string;
  entre_semana: string;
  publica: string;
  salidas: string[];
}

// El perfil se carga una vez, antes de montar calendarios y editores.
// Pages funciona sin servidor y sin edición.
export let perfil: PerfilCartelera = {
  nombre: "Demostración", siglas: "CD", zona: "America/Montevideo",
  entre_semana: "", publica: "", salidas: [],
};

export function configurarCartelera(datos: PerfilCartelera) {
  if (!datos?.nombre || !datos.siglas || !datos.zona || !datos.entre_semana ||
      !datos.publica || !Array.isArray(datos.salidas)) {
    throw new Error("Falta la configuración de la congregación.");
  }
  // Comprobar la zona en este navegador antes de calcular cualquier fecha.
  new Intl.DateTimeFormat("es", { timeZone: datos.zona });
  perfil = datos;
}

export const secciones: {
  id: Seccion;
  titulo: string;
  descripcion: string;
  icono: string;
}[] = [
  { id: "anuncios", titulo: "Anuncios", descripcion: "Avisos, listas y documentos de la congregación.", icono: "▤" },
  {
    id: "predicacion",
    titulo: "Salidas de predicación",
    descripcion: "Horarios, conductores y territorios.",
    icono: "↗",
  },
  {
    id: "entre-semana",
    titulo: "Vida y Ministerio",
    descripcion: "Programa de la reunión entre semana.",
    icono: "▤",
  },
  {
    id: "reunion-publica",
    titulo: "Reunión pública",
    descripcion: "Discurso, estudio y asignaciones.",
    icono: "◷",
  },
  {
    id: "apoyo",
    titulo: "Audio · Video · Acomodadores",
    descripcion: "Audio, video y acomodadores.",
    icono: "♫",
  },
  {
    id: "territorios",
    titulo: "Territorios",
    descripcion: "Mapa y códigos de los territorios.",
    icono: "◇",
  },
  {
    id: "limpieza",
    titulo: "Limpieza",
    descripcion: "Grupos y semanas asignadas.",
    icono: "✧",
  },
  {
    id: "grupos",
    titulo: "Grupos",
    descripcion: "Integrantes y responsables.",
    icono: "◎",
  },
  {
    id: "agasajo",
    titulo: "Agasajo de oradores",
    descripcion: "Grupos asignados para recibir al orador después de la reunión.",
    icono: "✧",
  },
  {
    id: "precursores",
    titulo: "Precursores",
    descripcion: "Lista y fecha de referencia.",
    icono: "☆",
  },
  {
    id: "responsabilidades",
    titulo: "Responsabilidades",
    descripcion: "Funciones y personas asignadas.",
    icono: "☑",
  },
  {
    id: "conductores",
    titulo: "Borrador para conductores",
    descripcion: "Consulta reservada a los editores.",
    icono: "✎",
  },
  {
    id: "exhibidores",
    titulo: "Arreglos de exhibidores",
    descripcion: "Puntos, horarios y participantes.",
    icono: "▧",
  },
  {
    id: "mi-ficha",
    titulo: "Mi ficha",
    descripcion: "Tus datos, grupos y asignaciones.",
    icono: "◉",
  },
];

export interface Asignacion {
  rol: string;
  persona: string;
}
export interface Parte {
  hora_prevista?: string | null;
  duracion_minutos?: number | null;
  tipo_actividad?: string;
  id: number;
  orden: number;
  seccion: string;
  titulo: string;
  texto: string;
  asignaciones: Asignacion[];
}
export interface Apoyo {
  funcion: string;
  persona: string;
}
export interface Geometria {
  type: "Polygon" | "MultiPolygon";
  coordinates: number[][][] | number[][][][];
}
export interface Participacion {
  tipo: "asignacion" | "apoyo" | "salida" | "exhibidor";
  id: number;
  estado: "pendiente" | "confirmado" | "rechazado";
  version: string;
  puede_responder: boolean;
  rol: string;
}
export interface Registro {
  participacion?: Participacion;
  retiro_con_avisos?: boolean;
  zoom_publico?: { enlace: string; id_reunion: string; contrasena: string } | null;
  fin_previsto?: string | null;
  telefonos_disponibles?: boolean;
  puede_informar?: boolean;
  trabajo_registrado?: boolean;
  campanias?: string[];
  id: number;
  fecha?: string;
  hora?: string;
  inicio?: string;
  fin?: string;
  modalidad?: string;
  lugar?: string | null;
  lugar_id?: number;
  especial?: string;
  cupo?: number;
  lluvia?: boolean;
  direccion?: string;
  conductor?: string;
  auxiliar?: string | null;
  territorios?: string[];
  notas?: string;
  estado?: string;
  participantes?: string[];
  tipo?: string;
  titulo?: string;
  contenido?: string;
  documento?: string;
  archivo_pdf?: string;
  partes?: Parte[];
  apoyos?: Apoyo[];
  usa_imagenes?: boolean;
  nombre?: string;
  superintendente?: string | null;
  integrantes?: string[];
  grupo?: string;
  persona?: string;
  fecha_referencia?: string;
  codigo?: string;
  color?: string;
  geometria?: Geometria | Record<string, never>;
  manzanas?: {
    etiqueta: string;
    longitud: number | null;
    latitud: number | null;
  }[];
}
export interface Pagina {
  total: number;
  pagina: number;
  hay_mas: boolean;
  resultados: Registro[];
}
export interface Permisos {
  participaciones?: Record<string, boolean>;
  clave_recuperacion?: string;
  clave_recuperacion_salidas?: string;
  administracion?: boolean;
  accesos?: boolean;
  avisos_reuniones?: boolean;
  avisos_salidas?: boolean;
  publicacion?: Record<string, boolean>;
  retiro?: Record<string, boolean>;
  traslados?: boolean;
  edicion?: Record<string, boolean>;
  creacion?: Record<string, boolean>;
  mapa_actividad?: boolean;
  predicacion_privada: boolean;
  reuniones_privadas: boolean;
  borradores: boolean;
}
export interface Ficha {
  preferencias_avisos?: import("./preferenciasAvisos").PreferenciasAvisosFicha;
  nombre: string;
  telefono: string;
  email: string;
  cuenta_vinculada?: boolean;
  puede_vincular_cuenta?: boolean;
  gestiona_accesos?: boolean;
  grupos: Registro[];
  salidas: Registro[];
  exhibidores: Registro[];
  responsabilidades: Registro[];
  asignaciones: {
    participacion?: Participacion;
    fecha: string;
    hora: string;
    reunion: string;
    parte: string;
    rol: string;
    estado: "publicado" | "cancelado";
  }[];
  apoyos: {
    participacion?: Participacion;
    fecha: string;
    hora: string;
    reunion: string;
    rol: string;
    estado: "publicado" | "cancelado";
  }[];
}
export interface InformacionPrivada {
  direccion?: string;
  enlace?: string;
  telefono_conductor?: string;
  telefono_auxiliar?: string;
  acceso_virtual?: string;
  notas?: string;
  enlace_telefonos?: string;
  enlace_casa?: string;
  restricciones?: { direccion: string; notas: string }[];
  trabajos?: {
    campania?: string | null;
    fecha: string;
    terminado: boolean;
    manzanas: string[];
    notas: string;
  }[];
}
export async function obtener<T>(
  url: string,
  signal?: AbortSignal,
): Promise<T> {
  if (esDemostracionPages) {
    const { consultarDemostracionPages } = await import("../data/demostracionPages");
    signal?.throwIfAborted();
    return consultarDemostracionPages(url) as T;
  }
  let r: Response;
  try {
    r = await fetch(url, { credentials: "same-origin", signal });
  } catch (error) {
    if (
      signal?.aborted ||
      (error instanceof Error && error.name === "AbortError")
    )
      throw error;
    throw new Error(
      "No se pudo conectar con el servidor. Comprueba la conexión e intenta nuevamente.",
    );
  }
  if (!r.ok) {
    if (r.status === 403)
      throw new Error(
        "Inicia sesión con una cuenta que tenga permiso para consultar esta sección.",
      );
    if (r.status === 404)
      throw new Error(
        "No se encontró la información. Para tu ficha, el administrador debe vincular tu cuenta a una persona activa.",
      );
    if (r.status === 400)
      throw new Error(
        "Revisa las fechas: el periodo debe ser ordenado y no superar 366 días.",
      );
    throw new Error("No se pudo obtener la información. Intenta nuevamente.");
  }
  if (!r.headers.get("content-type")?.includes("application/json"))
    throw new Error("El servidor no devolvió la información esperada.");
  try {
    return (await r.json()) as T;
  } catch (error) {
    if (
      signal?.aborted ||
      (error instanceof Error && error.name === "AbortError")
    )
      throw error;
    throw new Error(
      "El servidor no devolvió la información esperada. Intenta nuevamente.",
    );
  }
}

export function obtenerTerritorios(signal?: AbortSignal) {
  return obtenerPaginas("/api/territorios/", signal);
}

export async function obtenerPaginas(url: string, signal?: AbortSignal): Promise<Pagina> {
  const first = await obtener<Pagina>(url, signal);
  const [ruta, parametros] = url.split("?");
  const siguiente = new URLSearchParams(parametros);
  const resultados = [...first.resultados];
  let current = first;
  while (current.hay_mas) {
    siguiente.set("pagina", String(current.pagina + 1));
    current = await obtener<Pagina>(`${ruta}?${siguiente}`, signal);
    resultados.push(...current.resultados);
  }
  return { ...first, resultados, hay_mas: false };
}
export function fechaLocal(date = new Date()): string {
  const partes = new Intl.DateTimeFormat("en", {
    timeZone: perfil.zona,
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
  }).formatToParts(date);
  const valor = (tipo: string) => partes.find((p) => p.type === tipo)!.value;
  return `${valor("year")}-${valor("month")}-${valor("day")}`;
}
export function sumarDias(fecha: string, dias: number): string {
  // Las fechas del calendario no son instantes en la zona del dispositivo.
  const d = new Date(`${fecha}T12:00:00Z`);
  d.setUTCDate(d.getUTCDate() + dias);
  return d.toISOString().slice(0, 10);
}
export function periodoMes(
  fecha: string,
  offset = 0,
): {
  desde: string;
  hasta: string;
} {
  const d = new Date(`${fecha}T12:00:00Z`);
  const start = new Date(
    Date.UTC(d.getUTCFullYear(), d.getUTCMonth() + offset, 1),
  );
  const end = new Date(
    Date.UTC(start.getUTCFullYear(), start.getUTCMonth() + 1, 0),
  );
  return {
    desde: start.toISOString().slice(0, 10),
    hasta: end.toISOString().slice(0, 10),
  };
}
const formatoFechaLegible = new Intl.DateTimeFormat("es-UY", {
  timeZone: "UTC",
  weekday: "long",
  day: "numeric",
  month: "long",
  year: "numeric",
});

export function fechaLegible(fecha?: string): string {
  return fecha ? formatoFechaLegible.format(new Date(`${fecha}T12:00:00Z`)) : "";
}

export function coincideBusquedaPrograma(programa: { titulo: string; fecha: string }, busqueda: string): boolean {
  const normalizar = (texto: string) => texto.normalize("NFD").replace(/[\u0300-\u036f]/g, "").toLocaleLowerCase("es");
  const consulta = normalizar(busqueda.trim());
  if (!consulta || normalizar(programa.titulo).includes(consulta)) return true;
  const [anio, mes, dia] = programa.fecha.split("-");
  const formatos = [programa.fecha, `${dia}/${mes}/${anio}`, `${Number(dia)}/${Number(mes)}/${anio}`, fechaLegible(programa.fecha)];
  return formatos.some(valor => normalizar(valor).includes(consulta));
}

export const endpoints: Partial<Record<Seccion, string>> = {
  predicacion: "salidas",
  "entre-semana": "reuniones",
  "reunion-publica": "reuniones",
  apoyo: "reuniones",
  territorios: "territorios",
  limpieza: "limpieza",
  agasajo: "agasajo",
  anuncios: "anuncios",
  grupos: "grupos",
  precursores: "precursores",
  responsabilidades: "responsabilidades",
  conductores: "borradores",
  exhibidores: "exhibidores",
};
