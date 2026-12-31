import { useEffect, useId, useLayoutEffect, useRef, useState } from "react";
import { createPortal } from "react-dom";
import { leerTokenCsrf } from "../lib/api";
import { fechaLegible } from "../lib/cartelera";
import type { ProgramaAvisos } from "./BotonAvisos";
import "./AvisosAsignaciones.css";

type Props = ProgramaAvisos & { cerrar: () => void };
type Canal = "whatsapp" | "correo";
type Aviso = {
  persona: number;
  nombre: string;
  canal: Canal | "";
  motivo: string;
  evento: string;
  mensaje: string;
  avisado: boolean;
  version: string;
};
type Resumen = {
  fecha: string;
  hora: string;
  tipo: string;
  estado: string;
  avisos: Aviso[];
  sin_ficha: number;
};
type Destino = { destino: string; canal: Canal; mensaje: string };
type Preparado = Destino & { vence: number };
type Accion = "abrir" | "marcar" | "deshacer";

const canales = { whatsapp: "WhatsApp", correo: "Correo" };
const bloqueado = (aviso: Aviso) => Boolean(aviso.motivo || !aviso.canal);

function enlace({ destino, canal, mensaje }: Destino) {
  if (canal === "whatsapp" && /^[1-9]\d{8,14}$/.test(destino)) {
    return "https://wa.me/" + destino + "?text=" + encodeURIComponent(mensaje);
  }
  if (canal === "correo" && /^[^@\s,;:%?#<>]+@[^@\s,;:%?#<>]+$/.test(destino)) {
    const correo = encodeURIComponent(destino).replace("%40", "@");
    return "mailto:" + correo + "?subject=" + encodeURIComponent("Aviso de asignaciones") +
      "&body=" + encodeURIComponent(mensaje.replace(/\r?\n/g, "\r\n"));
  }
  return "";
}

export default function AvisosAsignaciones(props: Props) {
  // El diálogo no hereda estilos ni controles deshabilitados del formulario de edición.
  return createPortal(<Dialogo {...props} />, document.body, props.seccion + props.id);
}

function Dialogo({ id, seccion, cerrar }: Props) {
  const url = `/api/editores/${seccion}/${id}/avisos/`;
  const titulo = useId();
  const ventana = useRef<HTMLDialogElement>(null);
  const operacion = useRef<AbortController | null>(null);
  const [revision, actualizar] = useState(0);
  const [datos, mostrar] = useState<Resumen>();
  const [error, fallar] = useState("");
  const [conflicto, advertir] = useState("");
  const [accion, procesar] = useState<Accion>();
  const [seleccion, seleccionar] = useState<number>();
  const [preparado, preparar] = useState<Preparado>();
  const abrir = useRef<HTMLAnchorElement>(null);

  useLayoutEffect(() => {
    const dialogo = ventana.current!;
    dialogo.showModal();
    return () => {
      operacion.current?.abort();
      dialogo.close();
    };
  }, []);

  useEffect(() => {
    const controller = new AbortController();
    async function cargar() {
      try {
        const r = await fetch(url, { signal: controller.signal, credentials: "same-origin", cache: "no-store" });
        if (r.status === 403) {
          fallar("Tu sesión o tus permisos no permiten consultar los avisos.");
          return;
        }
        if (!r.ok) throw new Error();
        const resumen: Resumen = await r.json();
        if (!controller.signal.aborted) mostrar(resumen);
      } catch {
        if (!controller.signal.aborted) fallar("No se pudieron consultar los avisos. Revisá la conexión.");
      }
    }
    void cargar();
    return () => controller.abort();
  }, [url, revision]);

  useEffect(() => {
    if (!preparado) return;
    abrir.current?.focus();
    // Ocultar el contacto al cambiar de pestaña y exigir una nueva consulta si caduca.
    const olvidar = () => preparar(undefined);
    const espera = window.setTimeout(olvidar, preparado.vence - Date.now());
    document.addEventListener("visibilitychange", olvidar);
    window.addEventListener("pagehide", olvidar);
    return () => {
      window.clearTimeout(espera);
      document.removeEventListener("visibilitychange", olvidar);
      window.removeEventListener("pagehide", olvidar);
    };
  }, [preparado]);

  function reconsultar() {
    mostrar(undefined);
    preparar(undefined);
    fallar("");
    actualizar(n => n + 1);
  }

  async function realizar(aviso: Aviso, tarea: Accion) {
    if (operacion.current || bloqueado(aviso)) return;
    const controller = new AbortController();
    operacion.current = controller;
    procesar(tarea);
    preparar(undefined);
    advertir("");
    try {
      const r = await fetch(url, {
        method: "POST", credentials: "same-origin", signal: controller.signal,
        headers: { "Content-Type": "application/json", "X-CSRFToken": leerTokenCsrf() },
        body: JSON.stringify({ persona: aviso.persona, version: aviso.version, accion: tarea }),
      });
      if (r.status === 409) {
        advertir("Los datos cambiaron. Revisá la lista actualizada antes de continuar.");
        reconsultar();
        return;
      }
      if (!r.ok) throw new Error();
      if (tarea === "abrir") {
        // El contacto se pide para un único aviso. Abrir el canal requiere otro clic.
        const destino: Destino = await r.json();
        if (destino.canal !== aviso.canal || !destino.destino || !destino.mensaje || !enlace(destino)) {
          throw new Error();
        }
        if (!document.hidden) preparar({ ...destino, vence: Date.now() + 60_000 });
      } else {
        const resumen: Resumen = await r.json();
        seleccionar(aviso.persona);
        mostrar(resumen);
      }
    } catch {
      if (!controller.signal.aborted) {
        advertir(tarea === "abrir" ? "No se pudo preparar el aviso. Revisá el contacto y volvé a intentar."
          : "No se pudo confirmar la marca. Revisá su estado antes de volver a intentar.");
        reconsultar();
      }
    } finally {
      operacion.current = null;
      procesar(undefined);
    }
  }

  const avisos = datos?.avisos ?? [];
  const pendientes = avisos.filter(a => !a.avisado && !bloqueado(a));
  const porRevisar = avisos.filter(a => !a.avisado && bloqueado(a)).length + (datos?.sin_ficha ?? 0);
  const actual = avisos.find(a => a.persona === seleccion) ?? pendientes[0] ?? avisos[0];
  // La ficha distingue a dos participantes con el mismo nombre sin mostrar su contacto.
  const nombres = new Map<string, number>();
  for (const a of avisos) nombres.set(a.nombre, (nombres.get(a.nombre) ?? 0) + 1);
  const etiqueta = (a: Aviso) => nombres.get(a.nombre) === 1 ? a.nombre : `${a.nombre} · #${a.persona}`;
  const estado = (a: Aviso) => a.avisado ? "Ya avisé" : bloqueado(a) ? "Por revisar" : "Pendiente";
  function elegir(persona: number) {
    seleccionar(persona);
    preparar(undefined);
    advertir("");
  }

  return <dialog className="historial-asignaciones avisos-reunion no-imprimir" ref={ventana}
    aria-labelledby={titulo} onCancel={e => { e.preventDefault(); cerrar(); }}>
    <div className="avisos-cabecera">
      <h2 id={titulo}>Avisos de asignaciones</h2>
      <button type="button" className="boton secundario" onClick={cerrar}>Cerrar</button>
    </div>
    <div className="avisos-contenido">
      {conflicto && <p role="alert" className="aviso error">{conflicto}</p>}
      {error ? <p className="aviso error" role="alert">{error}{" "}
        <button type="button" className="enlace-boton" onClick={reconsultar}>Reintentar</button>
      </p> : !datos ? <p role="status">Consultando avisos…</p> : <>
        <p className="avisos-fecha"><strong>{datos.tipo}</strong> · {fechaLegible(datos.fecha)} · {datos.hora.slice(0, 5)}
          {datos.estado === "cancelado" && " · Cancelada"}
          {datos.estado === "borrador" && " · Retirada"}
        </p>
        <p role="status" className="avisos-progreso">
          {pendientes.length} por avisar · {avisos.filter(a => a.avisado).length} con marca · {porRevisar} por revisar
        </p>
        {datos.sin_ficha > 0 && <p className="ayuda">
          {datos.sin_ficha === 1 ? "Hay una asignación sin ficha." : `Hay ${datos.sin_ficha} asignaciones sin ficha.`}
          {" "}Coordiná esos avisos por separado.
        </p>}
        {!actual ? <p>No hay avisos disponibles para esta {seccion === "predicacion" ? "salida" : "reunión"}.</p> :
          <div className="avisos-detalle">
            <label className="avisos-selector">Persona asignada
              <select value={actual.persona} onChange={e => elegir(Number(e.target.value))} disabled={!!accion}>
                {avisos.map(a => <option key={a.persona} value={a.persona}>{etiqueta(a)} · {estado(a)}</option>)}
              </select>
            </label>
            <div role="group" aria-label="Personas asignadas" className="avisos-personas">
              {avisos.map(a => <button type="button" key={a.persona} disabled={!!accion}
                aria-pressed={a.persona === actual.persona}
                onClick={() => elegir(a.persona)}>
                <strong>{etiqueta(a)}</strong>
                <small>{a.canal && canales[a.canal] + " · "}
                  {estado(a)}</small>
              </button>)}
            </div>
            <div className="avisos-ficha">
              <div aria-live="polite">
                <h3>{etiqueta(actual)}</h3>
                <strong>{actual.evento}{actual.canal && " · " + canales[actual.canal]}</strong>
                {bloqueado(actual) ? <p>{actual.motivo || "Falta un medio de contacto autorizado."}</p> :
                  actual.avisado ? <p>Este aviso ya está marcado.</p> :
                    <p className="avisos-mensaje">{preparado?.mensaje ?? actual.mensaje}</p>}
                {preparado && <p>Para <strong>{preparado.destino}</strong> · {canales[preparado.canal]}</p>}
              </div>
              {!bloqueado(actual) && <>
                <div className="acciones">
                  {!actual.avisado && (preparado ?
                    <a ref={abrir} className="boton" href={enlace(preparado)} target="_blank" rel="noopener noreferrer"
                      onClick={e => {
                        if (Date.now() >= preparado.vence || document.hidden) {
                          e.preventDefault();
                          void realizar(actual, "abrir");
                        }
                      }}>
                      {preparado.canal === "whatsapp" ? "Abrir WhatsApp" : "Abrir correo"}
                    </a> :
                    <button type="button" className="boton" disabled={!!accion}
                      onClick={() => void realizar(actual, "abrir")}>
                      {accion === "abrir" ? "Preparando…" : "Preparar aviso"}
                    </button>)}
                  <button type="button" className="boton secundario" disabled={!!accion}
                    onClick={() => void realizar(actual, actual.avisado ? "deshacer" : "marcar")}>
                    {accion === "marcar" || accion === "deshacer" ? "Guardando…" : actual.avisado ? "Deshacer marca" : "Ya avisé"}
                  </button>
                </div>
                <p className="ayuda">{actual.avisado
                  ? "La marca es manual. No confirma la recepción ni la asistencia."
                  : "Revisá el destinatario y enviá el mensaje desde la aplicación elegida antes de marcar «Ya avisé»."}</p>
              </>}
            </div>
          </div>}
      </>}
    </div>
  </dialog>;
}
