import { fechaLegible } from "../lib/cartelera";
import { borrarCopia, leerCopias, type CopiaPredicacion } from "../lib/copiasPredicacion";
import type { Catalogos } from "./EditorPredicacion";
import { formatoCopia, ListaCopias } from "./RecuperacionReunion";

export function RecuperacionPredicacion({ clave, abrir }: {
  clave: string;
  abrir: (copia: CopiaPredicacion) => void;
}) {
  return <ListaCopias clave={clave} permiso="clave_recuperacion_salidas" leer={leerCopias}
    abrir={abrir} borrar={c => borrarCopia(c.id, c.instante)}
    descripcion={({ doc, instante }) => <>
      <strong>Semana del {fechaLegible(doc.desde)}</strong>
      <div className="ayuda">{doc.filas.length === 1 ? "1 salida" : doc.filas.length + " salidas"} · {formatoCopia.format(instante)}</div>
    </>} />;
}

export function SemanaAnterior({ copia, catalogos }: {
  copia: CopiaPredicacion;
  catalogos: Catalogos;
}) {
  const nombre = (id: number | null) => id === null ? "Sin asignar" :
    catalogos.personas.find(p => p.id === id)?.nombre || "Persona no disponible";
  return (
    <aside className="aviso recuperacion-reunion no-imprimir">
      <p role="alert">La semana cambió. Conservamos tu copia sin aplicar los cambios al programa actual.</p>
      <details>
        <summary>Consultar la copia del {formatoCopia.format(copia.instante)}</summary>
        {copia.doc.filas.map((f, i) => (
          <div key={i}>
            <strong>{f.fecha ? fechaLegible(f.fecha) : "Fecha pendiente"} · {f.hora.slice(0, 5) || "Hora pendiente"}</strong>
            <div>{f.modalidad === "telefonica" ? "Telefónica" : f.lugar
              ? catalogos.lugares.find(l => l.id === f.lugar)?.nombre || "Lugar no disponible"
              : f.encuentro || "Encuentro pendiente"}</div>
            <div>Conductor · {nombre(f.conductor)}</div>
            <div>Auxiliar · {nombre(f.auxiliar)}</div>
            {f.territorios.length > 0 && <div>Territorios · {f.territorios.map(id =>
              catalogos.territorios.find(t => t.id === id)?.codigo || "No disponible").join(", ")}</div>}
            {f.notas && <p>{f.notas}</p>}
          </div>
        ))}
        {copia.eliminar.length > 0 && <p>Borradores que habías quitado · {copia.eliminar.length}</p>}
      </details>
    </aside>
  );
}
