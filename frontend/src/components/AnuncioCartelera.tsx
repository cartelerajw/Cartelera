import { useId, useRef, useState } from "react";
import { fechaLegible, type Registro } from "../lib/cartelera";

export function AnuncioCartelera({ registro }: { registro: Registro }) {
  const modal = useRef<HTMLDialogElement>(null);
  const titulo = useId();
  const [mostrarPdf, setMostrarPdf] = useState(false);
  const pdf = registro.archivo_pdf;
  const enlace = registro.documento?.toLowerCase().startsWith("https://") ? registro.documento : undefined;
  const vistaPdf = pdf ? `${pdf}?vista=1` : enlace;

  return <article className="programa anuncio-cartelera">
    <h2>{registro.titulo}</h2>
    {registro.fecha && <time dateTime={registro.fecha}>{fechaLegible(registro.fecha)}</time>}
    {registro.contenido && <p className="anuncio-contenido">{registro.contenido}</p>}
    {vistaPdf && <iframe
      className="anuncio-pdf anuncio-pdf-en-tarjeta no-imprimir"
      title={`Vista previa de ${registro.titulo}`}
      src={vistaPdf}
      loading="lazy"
      sandbox={pdf ? undefined : "allow-scripts"}
      referrerPolicy="no-referrer"
    />}
    {vistaPdf && <div className="acciones anuncio-acciones no-imprimir">
      <button className="boton secundario" type="button"
      onClick={() => {
        modal.current?.showModal();
        setMostrarPdf(true);
      }} aria-label={`Ampliar PDF: ${registro.titulo}`}>Ampliar PDF</button>
      {pdf ? <a className="enlace-boton" href={pdf} download>Descargar PDF</a> :
        <a className="enlace-boton" href={enlace} target="_blank" rel="noopener noreferrer">Abrir en otra pestaña</a>}
    </div>}
    {vistaPdf && <dialog ref={modal} className="historial-asignaciones anuncio-visor" aria-labelledby={titulo}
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
        src={vistaPdf}
        sandbox={pdf ? undefined : "allow-scripts"}
        referrerPolicy="no-referrer"
      />}
    </dialog>}
  </article>;
}
