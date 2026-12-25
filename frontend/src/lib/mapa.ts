export type VistaMapa =
  "territorios" | "asignaciones" | "ultimo_trabajo" | "campania";
export interface ActividadTerritorio {
  id: number;
  salidas_publicadas: number;
  ultimo_trabajo: string | null;
  dias_sin_registro: number | null;
  avance?: "parcial" | "completo";
}
export const leyendas = {
  campania: [
    ["#64748b", "Sin registro"],
    ["#b45309", "Trabajo parcial"],
    ["#0f766e", "Territorio terminado"],
  ],
  asignaciones: [
    ["#64748b", "Ninguna salida publicada"],
    ["#2563eb", "1 salida publicada"],
    ["#7c3aed", "2 o más salidas publicadas"],
  ],
  ultimo_trabajo: [
    ["#64748b", "Sin registro conocido"],
    ["#0f766e", "Hasta 30 días"],
    ["#b45309", "31 a 90 días"],
    ["#be123c", "Más de 90 días"],
  ],
};
export function colorTerritorio(
  vista: VistaMapa,
  color: string | undefined,
  dato?: ActividadTerritorio,
): string {
  if (vista === "territorios") return color || "#163f5c";
  if (!dato) return "#64748b";
  if (vista === "campania") return dato.avance === "completo" ? "#0f766e" : dato.avance === "parcial" ? "#b45309" : "#64748b";
  if (vista === "asignaciones")
    return dato.salidas_publicadas === 0
      ? "#64748b"
      : dato.salidas_publicadas === 1
        ? "#2563eb"
        : "#7c3aed";
  const dias = dato.dias_sin_registro;
  return dias === null
    ? "#64748b"
    : dias <= 30
      ? "#0f766e"
      : dias <= 90
        ? "#b45309"
        : "#be123c";
}
