import type { Catalogos } from "../components/EditorPredicacion";

export function personasParaSalida(catalogos: Catalogos, rol: "conductor" | "auxiliar", actual: number | null) {
  const lista = catalogos.habilitados?.[rol];
  return lista === undefined ? catalogos.personas :
    catalogos.personas.filter(persona => persona.id === actual || lista.includes(persona.id));
}
