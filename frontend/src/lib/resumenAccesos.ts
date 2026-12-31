import type { DatosAcceso, RolAcceso, UsuarioAcceso } from "./accesos";

export type CuentaResumen = Pick<UsuarioAcceso, "roles" | "directos" | "activo" | "superusuario">;
export type AccionPrograma = "crear" | "editar" | "publicar" | "retirar";

export function etiquetaPermiso(datos: DatosAcceso, codigo: string) {
  const lugar = /^predicacion\.(view|add|change|delete)_lugar$/.exec(codigo);
  if (lugar) {
    const acciones: Record<string, string> = { view: "Ver", add: "Crear", change: "Editar", delete: "Eliminar" };
    return acciones[lugar[1]] + " · Lugares de Predicación y Exhibidores";
  }
  for (const fila of datos.matriz) {
    for (const [accion, permiso] of Object.entries(fila.acciones)) {
      if (permiso === codigo) return accion[0].toUpperCase() + accion.slice(1) + " · " + fila.nombre;
    }
  }
  return datos.especiales.find(p => p.codigo === codigo)?.nombre ?? codigo;
}

// Se preservan los permisos configurados incluso si la cuenta está inactiva.
// Los permisos generales de lugares también pueden venir de asignaciones individuales.
export function origenesPermisos(datos: DatosAcceso, cuenta: CuentaResumen) {
  const origenes = new Map<string, string[]>();
  function agregar(codigo: string, origen: string) {
    if (/^predicacion\.(view|add|change|delete)_lugar$/.test(codigo)) {
      agregar(codigo + "_predicacion", origen);
      agregar(codigo + "_exhibidores", origen);
      return;
    }
    const vias = origenes.get(codigo) ?? [];
    if (!vias.includes(origen)) vias.push(origen);
    origenes.set(codigo, vias);
  }
  for (const rol of datos.roles) {
    if (!cuenta.roles.includes(rol.id)) continue;
    const nombre = rol.nombre === "Individual" ? "Rol «Individual»" : rol.nombre;
    for (const codigo of [...rol.permisos, ...rol.adicionales]) agregar(codigo, nombre);
  }
  for (const codigo of cuenta.directos) agregar(codigo, "Individual");
  return origenes;
}

// Los requisitos llegan de la sede junto con la matriz. El servidor sigue
// autorizando cada operación de forma independiente de esta vista previa.
export function resumenProgramas(datos: DatosAcceso, cuenta: CuentaResumen, origenes = origenesPermisos(datos, cuenta)) {
  const tiene = (codigo: string) => cuenta.activo && (cuenta.superusuario || origenes.has(codigo));
  return datos.programas.map(p => {
    const crear = p.crear.every(tiene);
    const editar = p.editar.every(tiene);
    const publicar = tiene(p.publicar) && (crear || editar);
    const retirar = !!p.retirar && editar && tiene(p.retirar);
    const faltantes = new Set<string>();
    for (const requisitos of [p.crear, p.editar]) {
      if (tiene(requisitos[0])) {
        for (const codigo of requisitos) if (!tiene(codigo)) faltantes.add(codigo);
      }
    }
    return {
      id: p.id, nombre: p.nombre, crear, editar, publicar, retirar, faltantes: [...faltantes],
      soloPublicar: tiene(p.publicar) && !publicar,
      soloRetirar: !!p.retirar && tiene(p.retirar) && !retirar,
    };
  });
}

export type ResumenPrograma = ReturnType<typeof resumenProgramas>[number];

export function accionesPrograma(p: ResumenPrograma) {
  const acciones = [];
  if (p.crear) acciones.push("Crear");
  if (p.editar) acciones.push("Editar");
  if (p.publicar) acciones.push(p.crear && p.editar ? "Publicar" : p.crear ? "Publicar nuevos" : "Publicar existentes");
  if (p.retirar) acciones.push("Retirar");
  return acciones;
}

function accionesCuenta(datos: DatosAcceso, cuenta: CuentaResumen) {
  const acciones = new Set<string>();
  for (const p of resumenProgramas(datos, cuenta)) {
    if (p.crear) acciones.add(p.nombre + " · Crear");
    if (p.editar) acciones.add(p.nombre + " · Editar");
    if (p.publicar && p.crear) acciones.add(p.nombre + " · Publicar nuevos");
    if (p.publicar && p.editar) acciones.add(p.nombre + " · Publicar existentes");
    if (p.retirar) acciones.add(p.nombre + " · Retirar");
  }
  return acciones;
}

export function impactoRol(datos: DatosAcceso, rol: RolAcceso, permisos: Set<string>) {
  const modificados = {
    ...datos,
    roles: datos.roles.map(r => r.id === rol.id ? { ...r, permisos: [...permisos] } : r),
  };
  return datos.usuarios.filter(u => u.roles.includes(rol.id)).map(usuario => {
    const antes = accionesCuenta(datos, usuario);
    const despues = accionesCuenta(modificados, usuario);
    return {
      usuario,
      gana: [...despues].filter(accion => !antes.has(accion)),
      pierde: [...antes].filter(accion => !despues.has(accion)),
    };
  });
}

export function filtrarPermisos(datos: DatosAcceso, filtro: string, marcados: Set<string> | null) {
  const normalizar = (texto: string) => texto.toLowerCase().normalize("NFD").replace(/[\u0300-\u036f]/g, "");
  const palabras = normalizar(filtro.trim()).split(/\s+/);
  const coincide = (texto: string) => {
    const etiqueta = normalizar(texto);
    return palabras.every(p => etiqueta.includes(p));
  };
  return {
    matriz: datos.matriz.filter(fila =>
      (!marcados || Object.values(fila.acciones).some(c => marcados.has(c))) &&
      coincide([fila.area, fila.nombre, ...Object.keys(fila.acciones)].join(" "))),
    especiales: datos.especiales.filter(p =>
      (!marcados || marcados.has(p.codigo)) && coincide(p.area + " " + p.nombre)),
  };
}
