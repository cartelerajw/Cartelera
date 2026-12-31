type CampoComparable = { nombre: string; tipo: string };

const ordenarClaves = (datos: Record<string, unknown>) =>
  Object.fromEntries(
    Object.entries(datos).sort(([a], [b]) => (a < b ? -1 : a > b ? 1 : 0)),
  );

/** Equivalencia del control de hora: no descarta segundos ni fracciones distintos de cero. */
export function horaComparable(hora: string): string {
  return hora.replace(/^(\d{2}:\d{2}):00(?:\.0+)?$/, "$1");
}

/** Solo se usa para avisos locales. No normaliza ni modifica el payload enviado a Django. */
export function firmaFormulario(
  datos: Record<string, unknown>,
  campos: readonly CampoComparable[],
): string {
  const tipos = new Map(campos.map((c) => [c.nombre, c.tipo]));
  const nombres = [...new Set([...Object.keys(datos), ...tipos.keys()])].sort();
  return JSON.stringify(
    nombres.map((nombre) => {
      const valor = datos[nombre],
        tipo = tipos.get(nombre);
      if (tipo === "checkbox") return [nombre, Boolean(valor)];
      if (tipo === "multiple")
        return [nombre, Array.isArray(valor) ? valor.map(String).sort() : []];
      if (tipo === "time") return [nombre, horaComparable(String(valor ?? ""))];
      if (tipo) return [nombre, String(valor ?? "")];
      return [nombre, typeof valor, valor];
    }),
  );
}

export function firmaSalidas<T extends { hora: string; territorios: number[] }>(
  filas: readonly T[],
): string {
  return JSON.stringify(
    filas.map((f) =>
      ordenarClaves({
        ...f,
        hora: horaComparable(f.hora),
        territorios: [...f.territorios].sort((a, b) => a - b),
      }),
    ),
  );
}

export function firmaReunion<T extends { hora: string }>(doc: T): string {
  // Al recuperar una copia, las claves de las partes y puestos pueden venir en
  // otro orden. Importa el orden de las listas, pero no el de las propiedades.
  return JSON.stringify({ ...doc, hora: horaComparable(doc.hora) }, (_, valor) =>
    valor && typeof valor === "object" && !Array.isArray(valor) ? ordenarClaves(valor) : valor,
  );
}
