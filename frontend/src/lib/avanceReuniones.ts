import { horaComparable } from "./cambiosEdicion.ts";

export type Avance = {
  total: number;
  asignados: number;
  necesarios_pendientes: number;
  opcionales_pendientes: number;
  sin_clasificar_pendientes: number;
};

export function resumenAvance(a: Avance) {
  const estado = !a.total ? "Sin puestos" : !a.asignados ? "Sin comenzar"
    : a.asignados === a.total ? "Completa" : "En preparación";
  const pendientes = [
    a.necesarios_pendientes && (a.necesarios_pendientes === 1 ? "1 necesario" : `${a.necesarios_pendientes} necesarios`),
    a.opcionales_pendientes && (a.opcionales_pendientes === 1 ? "1 opcional" : `${a.opcionales_pendientes} opcionales`),
    a.sin_clasificar_pendientes && `${a.sin_clasificar_pendientes} sin clasificar`,
  ].filter(Boolean).join(" · ");
  return { estado, pendientes };
}

export type Borrador = { id: number; fecha: string; hora: string };

function momento({ fecha, hora }: Borrador) {
  return fecha + "T" + horaComparable(hora);
}

// El catálogo viene en orden cronológico. La fecha y la hora en edición pueden haber cambiado.
export function siguienteBorrador(actual: Borrador, borradores: Borrador[], lote?: number[]) {
  if (!actual.fecha || !actual.hora) return;
  const desde = momento(actual);
  return borradores.find(b => {
    if (b.id === actual.id || (lote && !lote.includes(b.id))) return false;
    const inicio = momento(b);
    return inicio > desde || (inicio === desde && b.id > actual.id);
  });
}
