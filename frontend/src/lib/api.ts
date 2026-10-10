export interface EstadoServidor {
  aplicacion: string;
  mensaje: string;
  base_de_datos: {
    motor: string;
    disponible: boolean;
  };
}

export interface Sesion {
  autenticado: boolean;
  usuario: { nombre: string; es_personal: boolean } | null;
}

export interface Comprobacion {
  mensaje: string;
  ultima_comprobacion: string | null;
}

async function leerRespuesta<T>(respuesta: Response): Promise<T> {
  if (!respuesta.headers.get("content-type")?.includes("application/json")) {
    throw new Error("La API no devolvió JSON. Comprueba que Django esté ejecutándose.");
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
  if (respuesta.status === 503 &&
      respuesta.headers.get("content-type")?.includes("application/json")) {
    return respuesta.json() as Promise<EstadoServidor>;
  }
  return leerRespuesta<EstadoServidor>(respuesta);
}

export async function consultarSesion(): Promise<Sesion> {
  const respuesta = await fetch("/api/sesion/", { credentials: "same-origin" });
  return leerRespuesta<Sesion>(respuesta);
}

export function leerTokenCsrf(): string {
  const cookie = document.cookie
    .split("; ")
    .find((value) => value.startsWith("csrftoken="));
  return cookie ? decodeURIComponent(cookie.slice("csrftoken=".length)) : "";
}

export async function comprobarAcceso(escritura: boolean): Promise<Comprobacion> {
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

