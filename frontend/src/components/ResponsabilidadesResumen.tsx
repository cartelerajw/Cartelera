import type { Registro } from "../lib/cartelera";

const ordenRoles = ["Titular", "Auxiliar", "Supervisor", "Asignación"];
const bloques = [
  { titulo: "Responsabilidades", cargos: [
    "Coordinador del Cuerpo de Ancianos", "Superintendente de Servicio", "Secretario",
    "Coordinador de Discursos Públicos", "Coordinador de Limpieza", "Comité de Mantenimiento",
    "Siervo de Cuentas", "Siervo de Publicaciones", "Siervo de Territorios", "Audio Video y Plataforma",
  ] },
  { titulo: "Tareas", cargos: [
    "Asignaciones de la Reunión Pública", "Conducción de la Atalaya",
    "Superintendente de Vida y Ministerio", "Predicación Pública", "Consejero Auxiliar", "Cuidado de Enfermos",
  ] },
];
const normalizar = (texto: string) => texto.normalize("NFD").replace(/[\u0300-\u036f]/g, "").toLowerCase();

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
    const clave = normalizar(base);
    const cargo = cargos.get(clave) ?? { titulo: base, puestos: [] };
    cargo.puestos.push({ rol, registro });
    cargos.set(clave, cargo);
  }

  return <div className="responsabilidades-bloques">
    {bloques.map(bloque => {
      const visibles = bloque.cargos.map(titulo => cargos.get(normalizar(titulo))).filter(cargo => cargo != null);
      return <section key={bloque.titulo}>
      <h2>{bloque.titulo}</h2>
      <div className="responsabilidades-cuadricula">{visibles.map(cargo => (
      <article className="programa responsabilidad-tarjeta" key={cargo.titulo}>
        <h3>{cargo.titulo}</h3>
        <dl>
          {ordenRoles.filter(rol => cargo.puestos.some(puesto => puesto.rol === rol)).map(rol => (
            <div key={rol}>
              <dt>{rol}</dt>
              {cargo.puestos.filter(puesto => puesto.rol === rol).map(({ registro }) => <dd key={registro.id}>
                {registro.persona || "Por asignar"}
                {registro.notas && <p>{registro.notas}</p>}
                {editar && <button type="button" className="enlace-boton no-imprimir"
                  aria-label={`Editar ${cargo.titulo} · ${rol} · ${registro.persona ?? "Por asignar"}`} onClick={() => editar(registro)}>Editar</button>}
              </dd>)}
            </div>
          ))}
        </dl>
      </article>
      ))}</div>
      </section>;
    })}
  </div>;
}
