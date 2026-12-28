import { useEffect } from "react";
import { devolverFocoEdicion } from "../lib/focoEdicion";

export type Revision = {
  bloqueos: { mensaje: string; actividad?: number; puesto?: number; salida?: number }[];
  avisos: { mensaje: string; actividad?: number }[];
};

export function RevisionPublicacion({ revision, corregir, publicar, volver, ir }: {
  revision: Revision | null; corregir: boolean; publicar?: () => void;
  volver: () => void; ir: (actividad: number, puesto?: number) => void;
}) {
  useEffect(() => {
    devolverFocoEdicion("#revision-publicacion-editor");
  }, []);
  const cantidad = revision?.bloqueos.length ?? 0;
  return <section className="revision-publicacion no-imprimir" aria-label="Revisión antes de publicar" tabIndex={-1}>
    <h2 id="revision-publicacion-editor" tabIndex={-1}>{publicar ? "Revisar para publicar" : "Revisión del borrador"}</h2>
    {!revision ? <p role="alert">No se recibió la revisión. Volvé a editar y reintentá.</p> : <>
      <h3>{cantidad
        ? `${cantidad} ${cantidad === 1 ? "pendiente que impide publicar" : "pendientes que impiden publicar"}`
        : "Sin bloqueos en esta revisión"}</h3>
      {cantidad > 0 && <ul className="bloqueos-publicacion">
        {revision.bloqueos.map((b, i) => {
          const destino = b.actividad ?? b.salida;
          return <li key={i}>
            <div>{b.mensaje}</div>
            {destino != null && <button type="button" onClick={() => ir(destino, b.puesto)}>Corregir este pendiente</button>}
          </li>;
        })}
      </ul>}
      {revision.avisos.length > 0 && <details><summary>Recomendaciones · no impiden publicar</summary><ul>{revision.avisos.map((a, i) => <li key={i}>{a.mensaje}</li>)}</ul></details>}
      {!publicar ? <p>Podés guardar borradores. La publicación requiere otro permiso.</p>
        : cantidad > 0 ? <p>Completá los pendientes y volvé a revisar.</p> :
        <p>{corregir ? "La versión publicada sigue visible. Confirmar sustituirá su contenido por esta corrección." : "Confirmar hará visible este programa en la cartelera."} El servidor volverá a validar permisos, datos y conflictos antes de guardar.</p>}
    </>}
    <div className="acciones">
      <button type="button" onClick={volver}>Seguir editando</button>
      {publicar && <button type="button" className="boton" disabled={!revision || cantidad > 0} onClick={publicar}>{corregir ? "Confirmar publicación de la corrección" : "Confirmar publicación"}</button>}
    </div>
  </section>;
}

