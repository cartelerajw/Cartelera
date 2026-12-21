import type { Registro } from "../lib/cartelera";

const ordenRoles = ["Titular", "Auxiliar", "Supervisor", "Asignación"];

export function ResponsabilidadesResumen({ registros, editar }: {
  registros: Registro[];
  editar?: (registro: Registro) => void;
}) {
  const cargos = new Map<string, { titulo: string; puestos: { rol: string; registro: Registro }[] }>();
  for (const registro of registros) {
    const titulo = registro.titulo?.trim() || "Responsabilidad";
    const sufijo = titulo.match(/\s*·\s*(Titular|Auxiliar|Supervisor)$/i);
    const base = sufijo ? titulo.slice(0, sufijo.index).trim() : titulo;
    const rol = ordenRoles.find(valor => valor.toLowerCase() === sufijo?.[1].toLowerCase()) ?? "Asignación";
    const clave = base.toLocaleLowerCase("es");
    const cargo = cargos.get(clave) ?? { titulo: base, puestos: [] };
    cargo.puestos.push({ rol, registro });
    cargos.set(clave, cargo);
  }

  return <div className="responsabilidades-cuadricula">
    {Array.from(cargos, ([clave, cargo]) => (
      <article className="programa responsabilidad-tarjeta" key={clave}>
        <h2>{cargo.titulo}</h2>
        <dl>
          {[...cargo.puestos].sort((a, b) =>
            ordenRoles.indexOf(a.rol) - ordenRoles.indexOf(b.rol),
          ).map(({ rol, registro }) => (
            <div key={registro.id}>
              <dt>{rol}</dt>
              <dd>
                {registro.persona || "Por asignar"}
                {registro.notas && <p>{registro.notas}</p>}
                {editar && <button type="button" className="enlace-boton no-imprimir"
                  aria-label={`Editar ${cargo.titulo} · ${rol}`} onClick={() => editar(registro)}>Editar</button>}
              </dd>
            </div>
          ))}
        </dl>
      </article>
    ))}
  </div>;
}
