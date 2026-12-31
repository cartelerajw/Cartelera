import { lazy, Suspense, useState } from "react";
import type { SeccionRespuestas } from "../lib/respuestasPrograma";

const Respuestas = lazy(() => import("./RespuestasPrograma"));

export function BotonRespuestas({ id, seccion, alCerrar }: {
  id: number; seccion: SeccionRespuestas; alCerrar?: () => void;
}) {
  const [abierto, abrir] = useState(false);
  return <>
    <button type="button" className="boton secundario no-imprimir" aria-haspopup="dialog" onClick={() => abrir(true)}>
      Ver respuestas
    </button>
    {abierto && <Suspense fallback={<span role="status">Cargando respuestas…</span>}>
      <Respuestas id={id} seccion={seccion} cerrar={() => { abrir(false); alCerrar?.(); }} />
    </Suspense>}
  </>;
}
