import { colorSeccion, tramosDeSeccion } from "../lib/presentacionReunion";
import type { Registro } from "../lib/cartelera";

export function PartesReunion({ partes }: { partes: NonNullable<Registro["partes"]> }) {
  return tramosDeSeccion(partes).map((tramo, indice) => (
    <section className={`seccion-programa seccion-${colorSeccion(tramo.nombre)}`} key={`${indice}-${tramo.partes[0].id}`}>
      <h3 className="titulo-tramo">{tramo.nombre}</h3>
      {tramo.partes.map((p) => (
        <section className={`actividad-programa ${p.asignaciones.length ? "con-asignaciones" : ""} ${p.asignaciones.some(a => (a.persona?.length || 0) > 48 || a.rol.length > 40) ? "asignaciones-extendidas" : ""}`} key={p.id}>
          <div className="contenido-actividad">
            {p.titulo && <h4>{p.titulo}</h4>}
            {(p.hora_prevista || p.duracion_minutos != null) && (
              <p className="metadatos-actividad">
                {p.hora_prevista && <span>{p.hora_prevista.slice(11, 16)}</span>}
                {p.duracion_minutos != null && <span>{p.duracion_minutos} min</span>}
              </p>
            )}
            {p.texto && <p className="texto-multilinea">{p.texto}</p>}
          </div>
          {p.asignaciones.length > 0 && (
            <dl className="asignaciones-actividad">
              {p.asignaciones.map((a, i) => (
                <div key={i}><dt>{a.rol}</dt><dd>{a.persona || "Pendiente"}</dd></div>
              ))}
            </dl>
          )}
        </section>
      ))}
    </section>
  ));
}
