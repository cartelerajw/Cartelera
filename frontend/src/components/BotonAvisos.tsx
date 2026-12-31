import { lazy, Suspense, useState } from "react";

const Avisos = lazy(() => import("./AvisosAsignaciones"));

export type ProgramaAvisos = { id: number; seccion: "reuniones" | "predicacion" };

export function BotonAvisos({ id, seccion = "reuniones", alCerrar }: {
  id: number; seccion?: ProgramaAvisos["seccion"]; alCerrar?: () => void;
}) {
  const [abierto, abrir] = useState(false);
  return <>
    <button type="button" className="boton secundario" aria-haspopup="dialog" onClick={() => abrir(true)}>
      Revisar avisos
    </button>
    {abierto && <Suspense fallback={<span role="status">Cargando avisos…</span>}>
      <Avisos id={id} seccion={seccion} cerrar={() => { abrir(false); alCerrar?.(); }} />
    </Suspense>}
  </>;
}
