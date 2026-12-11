import type { Registro } from "../lib/cartelera";
import { filasApoyo, filasPublica } from "../lib/programaPublica";

function Fecha({ fecha }: { fecha?: string }) {
  return <time dateTime={fecha}>{fecha ? new Date(`${fecha}T12:00:00Z`).toLocaleDateString("es-UY", { day: "numeric", month: "long", timeZone: "UTC" }) : "Fecha pendiente"}</time>;
}

export function ProgramaPublica({ registro: r }: { registro: Registro }) {
  return <article className={`programa programa-reunion-publica publica-resumen ${r.estado === "cancelado" ? "cancelado" : ""}`}>
    <header className="publica-fecha"><h2><Fecha fecha={r.fecha} /></h2>
      {r.estado !== "publicado" && r.estado && <span className="insignia">{r.estado === "cancelado" ? "Cancelado" : "Borrador"}</span>}
    </header>
    <dl className="publica-filas">
      <div><dt>Zoom</dt><dd>{r.zoom_publico ? <a href={r.zoom_publico.enlace} target="_blank" rel="noopener noreferrer">
        ID de reunión: {r.zoom_publico.id_reunion.replace(/^(\d{3})(\d{4})(\d+)$/, "$1 $2 $3")}
        {r.zoom_publico.contrasena && ` · Contraseña: ${r.zoom_publico.contrasena}`}
      </a> : "No informado"}</dd></div>
      {filasPublica(r).map(fila => <div key={fila.etiqueta}><dt>{fila.etiqueta}</dt><dd>{fila.valor || "Pendiente"}</dd></div>)}
    </dl>
  </article>;
}

export function ProgramaApoyo({ registro: r, siguiente }: { registro: Registro; siguiente: boolean }) {
  return <article className={`programa programa-apoyo apoyo-resumen ${r.estado === "cancelado" ? "cancelado" : ""}`}>
    <header>
      <p className="apoyo-etiqueta">{siguiente ? "Siguiente reunión" : "Reunión"}</p>
      <h2>{r.fecha && new Date(`${r.fecha}T12:00:00Z`).toLocaleDateString("es-UY", { weekday: "long", timeZone: "UTC" })} <Fecha fecha={r.fecha} /></h2>
      <span className="insignia">{r.tipo === "publica" ? "Fin de semana" : r.tipo === "entre_semana" ? "Entre semana" : "Especial"}</span>
      {r.estado && r.estado !== "publicado" && <span className="insignia">{r.estado === "cancelado" ? "Cancelado" : "Borrador"}</span>}
    </header>
    <dl className="apoyo-cuadricula">{filasApoyo(r).map(fila => <div key={fila.etiqueta}><dt>{fila.etiqueta}</dt><dd>{fila.persona || "Pendiente"}</dd></div>)}</dl>
  </article>;
}
