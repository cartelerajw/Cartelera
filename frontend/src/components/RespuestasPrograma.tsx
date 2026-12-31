import { useEffect, useId, useLayoutEffect, useRef, useState } from "react";
import { createPortal } from "react-dom";
import { fechaLegible } from "../lib/cartelera";
import { agruparRespuestas, consultarRespuestas, type SeccionRespuestas } from "../lib/respuestasPrograma";
import "./RespuestasPrograma.css";

type Programa = Awaited<ReturnType<typeof consultarRespuestas>>;

export default function RespuestasPrograma({ id, seccion, cerrar }: {
  id: number;
  seccion: SeccionRespuestas;
  cerrar: () => void;
}) {
  const dialogo = useRef<HTMLDialogElement>(null);
  const titulo = useId();
  const [revision, recargar] = useState(0);
  const [datos, mostrar] = useState<Programa>();
  const [error, fallar] = useState("");
  useLayoutEffect(() => {
    const ventana = dialogo.current!;
    ventana.showModal();
    return () => ventana.close();
  }, []);

  useEffect(() => {
    const controlador = new AbortController();
    const signal = AbortSignal.any([controlador.signal, AbortSignal.timeout(15_000)]);
    consultarRespuestas(seccion, id, signal)
      .then(programa => { if (!controlador.signal.aborted) mostrar(programa); })
      .catch(e => {
        if (!controlador.signal.aborted) {
          fallar(e instanceof TypeError || e instanceof SyntaxError || signal.aborted
            ? "No se pudieron cargar las respuestas. Revisá tu conexión." : e.message);
        }
      });
    return () => controlador.abort();
  }, [seccion, id, revision]);

  function actualizar() {
    mostrar(undefined);
    fallar("");
    recargar(n => n + 1);
  }

  const grupos = datos && agruparRespuestas(datos.respuestas);
  return createPortal(
    <dialog ref={dialogo} aria-labelledby={titulo} className="historial-asignaciones respuestas-programa no-imprimir"
      onCancel={e => { e.preventDefault(); cerrar(); }}>
      <div className="respuestas-cabecera">
        <h2 id={titulo}>Respuestas de participación</h2>
        <button type="button" className="boton secundario" onClick={cerrar}>Cerrar</button>
      </div>
      <div className="respuestas-contenido">
        {error ? <p role="alert" className="aviso error">{error}{" "}
          <button type="button" className="enlace-boton" onClick={actualizar}>Reintentar</button>
        </p> : !datos ? <p role="status">Consultando respuestas…</p> : <>
          <strong>{datos.titulo}</strong>
          <div>{fechaLegible(datos.fecha)} · {datos.hora.slice(0, 5)}</div>
          <div className="respuestas-resumen">
            <p role="status">{!datos.respuestas.length ? "No hay personas asignadas." :
              `Confirmadas · ${datos.respuestas.filter(r => r.estado === "confirmado").length} de ${datos.respuestas.length}`}</p>
            <button type="button" className="enlace-boton" onClick={actualizar}>Actualizar</button>
          </div>
          {grupos?.map(({ estado, titulo, filas }) => (
            <section key={estado} className={`respuestas-grupo respuestas-${estado}`}>
              <h3>{titulo} · {filas.length}</h3>
              {estado === "rechazado" && <p className="ayuda">Estas personas no pueden participar. El programa sigue igual hasta que lo corrijas.</p>}
              {estado === "sin_cuenta" && <p className="ayuda">Coordiná estas asignaciones directamente con cada persona.</p>}
              <ul>{filas.map((fila, i) => <li key={i}>
                <strong>{fila.nombre}</strong>
                <span>{fila.rol}</span>
              </li>)}</ul>
            </section>
          ))}
        </>}
      </div>
    </dialog>, document.body,
  );
}
