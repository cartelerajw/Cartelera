const guardadoSinConfirmar =
  "No se pudo confirmar el guardado. Tus cambios siguen en esta pantalla. Comprueba la conexión y revisa si se guardaron antes de volver a intentarlo.";

/** Una respuesta HTML no confirma una escritura; nunca mostrar su contenido como error. */
export function comprobarRespuestaEdicion(respuesta: Response): void {
  if (respuesta.headers.get("content-type")?.includes("application/json"))
    return;
  if (respuesta.status === 401 || respuesta.status === 403)
    throw new Error(
      "Tu sesión o tus permisos no permiten completar la operación. Tus cambios siguen en esta pantalla. Comprueba tu acceso antes de reintentar.",
    );
  throw new Error(guardadoSinConfirmar);
}

export function mensajeErrorEdicion(error: unknown): string {
  if (
    error instanceof Error &&
    !(error instanceof TypeError) &&
    !(error instanceof SyntaxError) &&
    error.message.trim()
  )
    return error.message;
  return guardadoSinConfirmar;
}

export function errorFormulario(valor: unknown): string {
  const etiquetas: Record<string, string> = {
    partes: "Actividad",
    asignaciones: "Puesto",
    apoyos: "Apoyo",
    duracion_minutos: "Duración",
    tipo_actividad: "Tipo de actividad",
    non_field_errors: "Programa",
    detail: "",
    fecha: "Fecha",
    hora: "Hora",
    inicio: "Inicio",
    fin: "Fin",
    participantes: "Participantes",
    persona: "Participante",
    rol: "Rol",
    requerido: "Necesario para publicar",
    conductor: "Conductor",
    lugar: "Lugar",
    filas: "Salida",
    territorios: "Territorios",
    auxiliar: "Auxiliar",
    titulo: "Tema o título",
    texto: "Referencia o detalle",
    desde: "Inicio del periodo",
    hasta: "Fin del periodo",
  };
  const colecciones = new Set(["partes", "asignaciones", "apoyos", "filas"]);
  function mensajes(dato: unknown, ruta: string[] = []): string[] {
    if (typeof dato === "string")
      return dato.trim()
        ? [`${ruta.length ? `${ruta.join(" · ")}: ` : ""}${dato}`]
        : [];
    if (Array.isArray(dato))
      return dato.flatMap((item) => mensajes(item, ruta));
    if (dato && typeof dato === "object")
      return Object.entries(dato).flatMap(([campo, contenido]) => {
        const etiqueta = etiquetas[campo] ?? campo;
        if (colecciones.has(campo) && Array.isArray(contenido))
          return contenido.flatMap((item, indice) =>
            mensajes(item, [...ruta, `${etiqueta} ${indice + 1}`]),
          );
        return mensajes(
          contenido,
          campo === "detail" || campo === "non_field_errors"
            ? ruta
            : [...ruta, etiqueta],
        );
      });
    return [];
  }
  return (
    mensajes(valor).join("\n") || "No se pudo guardar. Revisa el formulario."
  );
}

export interface EstadoServidor {
  aplicacion: string;
  mensaje: string;
  base_de_datos: {
    motor: string;
    disponible: boolean;
  };
}

export interface Sesion {
  cartelera: import("./cartelera").PerfilCartelera;
  autenticado: boolean;
  usuario: { nombre: string; es_personal: boolean } | null;
}

export interface Comprobacion {
  mensaje: string;
  ultima_comprobacion: string | null;
}

async function leerRespuesta<T>(respuesta: Response): Promise<T> {
  if (!respuesta.headers.get("content-type")?.includes("application/json")) {
    throw new Error(
      "La API no devolvió JSON. Comprueba que Django esté ejecutándose.",
    );
  }
  const datos = await respuesta.json();
  if (!respuesta.ok) {
    throw new Error(
      respuesta.status === 403
        ? "Acceso rechazado (403). Comprueba tu sesión, permisos y token CSRF."
        : datos.detail || "No fue posible completar la solicitud.",
    );
  }
  return datos as T;
}

export async function consultarEstado(): Promise<EstadoServidor> {
  const respuesta = await fetch("/api/estado/", { credentials: "same-origin" });
  // Un 503 con JSON significa que Django responde pero PostgreSQL no está disponible.
  if (
    respuesta.status === 503 &&
    respuesta.headers.get("content-type")?.includes("application/json")
  ) {
    return respuesta.json() as Promise<EstadoServidor>;
  }
  return leerRespuesta<EstadoServidor>(respuesta);
}

export async function consultarSesion(): Promise<Sesion> {
  const respuesta = await fetch("/api/sesion/?perfil=1", { credentials: "same-origin" });
  return leerRespuesta<Sesion>(respuesta);
}

export function leerTokenCsrf(): string {
  const cookies = document.cookie.split("; ");
  for (const nombre of ["__Host-csrftoken=", "csrftoken="]) {
    const cookie = cookies.find((valor) => valor.startsWith(nombre));
    if (cookie) return decodeURIComponent(cookie.slice(nombre.length));
  }
  return "";
}

export async function comprobarAcceso(
  escritura: boolean,
): Promise<Comprobacion> {
  const respuesta = await fetch("/api/comprobacion/", {
    method: escritura ? "POST" : "GET",
    credentials: "same-origin",
    headers: escritura
      ? { "Content-Type": "application/json", "X-CSRFToken": leerTokenCsrf() }
      : undefined,
    body: escritura ? JSON.stringify({}) : undefined,
  });
  return leerRespuesta<Comprobacion>(respuesta);
}
