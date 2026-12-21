import { useId, useRef } from "react";
import { fechaLegible, type Registro } from "../lib/cartelera";

export function AnuncioCartelera({ registro }: { registro: Registro }) {
  const modal = useRef<HTMLDialogElement>(null);
  const titulo = useId();
  const pdf = registro.archivo_pdf;
  const enlace = registro.documento?.toLowerCase().startsWith("https://") ? registro.documento : undefined;

  return <article className="programa anuncio-cartelera">
    <h2>{registro.titulo}</h2>
    {registro.fecha && <time dateTime={registro.fecha}>{fechaLegible(registro.fecha)}</time>}
    <button className="boton secundario no-imprimir" type="button"
      onClick={() => modal.current?.showModal()} aria-label={`Abrir anuncio: ${registro.titulo}`}>Ver anuncio</button>
    <dialog ref={modal} className="historial-asignaciones" aria-labelledby={titulo}>
      <form method="dialog">
        <button className="enlace-boton" autoFocus>Cerrar</button>
      </form>
      <h2 id={titulo}>{registro.titulo}</h2>
      {registro.contenido && <p className="anuncio-contenido">{registro.contenido}</p>}
      {pdf ? <a className="boton" href={pdf} download>Descargar PDF adjunto</a> :
        enlace && <a className="boton" href={enlace} target="_blank" rel="noopener noreferrer">Abrir PDF en otra pestaña</a>}
    </dialog>
  </article>;
}
