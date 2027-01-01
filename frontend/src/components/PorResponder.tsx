import type { ReactNode, Ref } from "react";
import { fechaLegible } from "../lib/cartelera";
import type { PendienteFicha } from "../lib/pendientesFicha";
import "./PorResponder.css";

function actividad(tarea: PendienteFicha) {
  switch (tarea.fuente) {
    case "asignaciones": return tarea.registro.reunion || "Reunión";
    case "apoyos": return ["Apoyo", tarea.registro.reunion].filter(Boolean).join(" · ");
    case "salidas": {
      const { modalidad, lugar, direccion } = tarea.registro;
      if (modalidad === "telefonica") return "Predicación telefónica";
      if (modalidad === "virtual") return "Predicación virtual";
      return ["Predicación", lugar, direccion].filter(Boolean).join(" · ");
    }
    case "exhibidores": {
      const { lugar, direccion } = tarea.registro;
      return ["Exhibidores", lugar, direccion].filter(Boolean).join(" · ");
    }
  }
}

export function PorResponder({ contenedor, tareas, abierto, ocupado, mensaje, alternar, respuesta }: {
  contenedor: Ref<HTMLElement>;
  tareas: PendienteFicha[];
  abierto: boolean;
  ocupado: boolean;
  mensaje: string;
  alternar: () => void;
  respuesta: (registro: PendienteFicha["registro"]) => ReactNode;
}) {
  const cantidad = tareas.length;
  return <section className="por-responder no-imprimir" ref={contenedor} aria-labelledby="titulo-por-responder">
    <div className="por-responder-cabecera">
      <div>
        <h2 id="titulo-por-responder">{cantidad === 0 ? "Sin respuestas pendientes" :
          cantidad === 1 ? "1 asignación por responder" : cantidad + " asignaciones por responder"}</h2>
        <p role="status">{mensaje || (abierto ? "Respondé cada tarea por separado." :
          "Próxima · " + fechaLegible(tareas[0].fecha) + " · " + tareas[0].hora.slice(0, 5))}</p>
      </div>
      <button className="boton secundario" type="button" aria-expanded={abierto} aria-controls="tareas-por-responder"
        disabled={ocupado} onClick={alternar}>
        {abierto ? "Ver ficha completa" : "Ver pendientes"}
      </button>
    </div>
    <div hidden={!abierto} id="tareas-por-responder">
      {abierto && cantidad > 0 && <ol>
        {tareas.map(t => <li key={t.participacion.tipo + "-" + t.participacion.id}>
          <div>
            <time dateTime={t.fecha + "T" + t.hora}>
              {fechaLegible(t.fecha)} · <span>{t.hora.slice(0, 5)}
                {t.fuente === "exhibidores" && t.registro.fin && "–" + t.registro.fin.slice(0, 5)}</span>
            </time>
            <h3 tabIndex={-1}>{t.participacion.rol}</h3>
            <p>{actividad(t)}</p>
          </div>
          {respuesta(t.registro)}
        </li>)}
      </ol>}
    </div>
  </section>;
}
