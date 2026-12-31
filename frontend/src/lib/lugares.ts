export const actividadesLugar = [
  ["predicacion", "Predicación"],
  ["exhibidores", "Exhibidores"],
] as const;
export type ActividadLugar = typeof actividadesLugar[number][0];
type Acciones = { crear: boolean; editar: boolean };
export type PermisosLugar = Partial<Record<ActividadLugar, Acciones>>;

export function accesosLugar(tarea: Acciones & { usos?: PermisosLugar }) {
  // Las versiones anteriores del panel enviaban una sola autorización para ambos usos.
  const usos = tarea.usos ?? { predicacion: tarea, exhibidores: tarea };
  const visibles = actividadesLugar.filter(([uso]) => usos[uso]);
  const filtros: [string, string][] = visibles.map(([uso, nombre]) => [uso, nombre]);
  if (visibles.length) filtros.push(["ambos", "Compartidos"]);
  if (visibles.length === 2) filtros.push(["pendiente", "Por clasificar"], ["", "Todos"]);

  function opciones(accion: keyof Acciones) {
    const permitidos: string[] = visibles.filter(([uso]) => usos[uso]?.[accion]).map(([uso]) => uso);
    if (permitidos.length === 2) permitidos.push("ambos");
    return permitidos;
  }
  const crear = opciones("crear");
  const editar = opciones("editar");
  return {
    usos, visibles, filtros,
    usoFijoCrear: crear.length === 1 ? crear[0] : undefined,
    usoFijoEditar: editar.length === 1 ? editar[0] : undefined,
    puedeCrear: (filtro: string) => !filtro || filtro === "pendiente" ? crear.length > 0 : crear.includes(filtro),
    puedeEditar: (uso: unknown) => typeof uso === "string" && editar.includes(uso === "pendiente" ? "ambos" : uso),
  };
}
