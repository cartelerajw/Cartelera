export type VistaMapa =
  "territorios" | "asignaciones" | "ultimo_trabajo" | "campania";
export interface ActividadTerritorio {
  id: number;
  salidas_publicadas: number;
  ultimo_trabajo: string | null;
  dias_sin_registro: number | null;
  en_campania?: boolean;
}
export const leyendas = {
  campania: [
    ["#64748b", "No incluido"],
    ["#7c3aed", "Incluido en campaña"],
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
  if (vista === "campania") return dato.en_campania ? "#7c3aed" : "#64748b";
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
