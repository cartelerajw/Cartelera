import { useId, useRef, useState } from "react";
import { fechaLegible, type Registro } from "../lib/cartelera";

export function AnuncioCartelera({ registro }: { registro: Registro }) {
  const modal = useRef<HTMLDialogElement>(null);
  const titulo = useId();
  const [mostrarPdf, setMostrarPdf] = useState(false);
  const pdf = registro.archivo_pdf;
  const enlace = registro.documento?.toLowerCase().startsWith("https://") ? registro.documento : undefined;

  return <article className="programa anuncio-cartelera">
    <h2>{registro.titulo}</h2>
    {registro.fecha && <time dateTime={registro.fecha}>{fechaLegible(registro.fecha)}</time>}
    {registro.contenido && <p className="anuncio-contenido">{registro.contenido}</p>}
    {(pdf || enlace) && <button className="boton secundario no-imprimir" type="button"
      onClick={() => {
        modal.current?.showModal();
        setMostrarPdf(true);
      }} aria-label={`Ver PDF: ${registro.titulo}`}>Ver PDF</button>}
    {(pdf || enlace) && <dialog ref={modal} className="historial-asignaciones anuncio-visor" aria-labelledby={titulo}
      onClose={() => setMostrarPdf(false)}>
      <form method="dialog">
        <button className="enlace-boton" autoFocus>Cerrar</button>
      </form>
      <h2 id={titulo}>{registro.titulo}</h2>
      {pdf ? <a className="enlace-boton" href={pdf} download>Descargar PDF adjunto</a> :
        <a className="enlace-boton" href={enlace} target="_blank" rel="noopener noreferrer">Abrir PDF en otra pestaña</a>}
      {mostrarPdf && <iframe
        className="anuncio-pdf"
        title={`PDF de ${registro.titulo}`}
        src={pdf ? `${pdf}?vista=1` : enlace}
        sandbox={pdf ? undefined : "allow-scripts"}
        referrerPolicy="no-referrer"
      />}
    </dialog>}
  </article>;
}
