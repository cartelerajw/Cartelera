export type PersonaReunion = {
  id: number;
  nombre: string;
  activo: boolean;
  local?: boolean;
  habilitaciones?: Record<string, boolean>;
  habilitaciones_apoyo?: Record<string, boolean>;
};

export function candidatosPuesto<T extends PersonaReunion>(personas: T[], rol: string, actual: number | null) {
  const clave = rol.trim().toLowerCase();
  const normalizada = clave.normalize("NFD").replace(/[\u0300-\u036f]/g, "").replace(/\s+/g, " ");
  return personas.filter(persona => persona.id === actual ||
    (persona.habilitaciones?.[clave] ?? persona.habilitaciones?.[normalizada]) !== false);
}

export function candidatosApoyo<T extends PersonaReunion>(personas: T[], funcion: string, actual: number | null) {
  return personas.filter(persona => persona.id === actual || persona.habilitaciones_apoyo?.[funcion] !== false);
}
