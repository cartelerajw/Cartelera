import { comprobarRespuestaEdicion, leerTokenCsrf, mensajeErrorEdicion } from "./api.ts";

export type PersonaAcceso = { id: number; nombre: string; activo: boolean };
export type UsuarioAcceso = {
  id: number;
  usuario: string;
  activo: boolean;
  personal: boolean;
  superusuario: boolean;
  persona: number | null;
  roles: number[];
  directos: string[];
  version: string;
};
export type RolAcceso = {
  id: number;
  nombre: string;
  version: string;
  permisos: string[];
  adicionales: string[];
  usuarios: number;
};
export type FilaAcceso = {
  area: string;
  nombre: string;
  acciones: Partial<Record<"ver" | "crear" | "editar" | "publicar" | "eliminar", string>>;
};
export type PermisoEspecial = { codigo: string; nombre: string; area: string };
export type ProgramaAcceso = {
  id: string;
  nombre: string;
  crear: string[];
  editar: string[];
  publicar: string;
  retirar?: string;
};
export type DatosAcceso = {
  actual: number;
  usuarios: UsuarioAcceso[];
  personas: PersonaAcceso[];
  roles: RolAcceso[];
  matriz: FilaAcceso[];
  especiales: PermisoEspecial[];
  programas: ProgramaAcceso[];
};
export type CambioRol = Pick<RolAcceso, "nombre" | "permisos" | "version"> & { id: number | null };
export const MAX_NOMBRE_ROL = 150;

export function nombreCopiaRol(nombre: string, roles: Pick<RolAcceso, "nombre">[]) {
  const existentes = new Set(roles.map(rol => rol.nombre.trim().toLowerCase()));
  for (let numero = 1; ; numero++) {
    const sufijo = numero === 1 ? "" : ` (${numero})`;
    const base = `Copia de ${nombre}`.slice(0, MAX_NOMBRE_ROL - sufijo.length)
      .replace(/[\uD800-\uDBFF]$/, "").trimEnd();
    const propuesta = base + sufijo;
    if (!existentes.has(propuesta.toLowerCase())) return propuesta;
  }
}

export type CambioUsuario = Omit<UsuarioAcceso, "id" | "superusuario" | "directos"> & {
  id: number | null;
  clave: string;
  versiones: Record<string, string>;
};

export async function leerAccesos(signal: AbortSignal): Promise<DatosAcceso> {
  const respuesta = await fetch("/api/accesos/", { signal, cache: "no-store" });
  if (!respuesta.ok) throw new Error("No se pudieron cargar los accesos. Revisá tu sesión y tus permisos.");
  return respuesta.json();
}

export async function guardarAcceso(cambio: CambioRol | CambioUsuario): Promise<{id: number; datos: DatosAcceso}> {
  try {
    const respuesta = await fetch("/api/accesos/", {
      method: "POST",
      headers: { "Content-Type": "application/json", "X-CSRFToken": leerTokenCsrf() },
      body: JSON.stringify({ tipo: "usuario" in cambio ? "usuario" : "rol", ...cambio }),
    });
    comprobarRespuestaEdicion(respuesta);
    const resultado = await respuesta.json();
    if (!respuesta.ok) throw new Error(respuesta.status === 403
      ? "Tu sesión o tus permisos no permiten guardar los cambios."
      : resultado.detail || "No se pudo guardar. Revisá los datos.");
    if (!resultado.id || !resultado.datos?.usuarios) throw new TypeError();
    return resultado;
  } catch (error) {
    throw new Error(mensajeErrorEdicion(error));
  }
}
