import { useRef, useState } from "react";
import { createPortal } from "react-dom";
import { comprobarRespuestaEdicion, errorFormulario, leerTokenCsrf, mensajeErrorEdicion } from "../lib/api";
import "./ImportarPlanilla.css";

const guias = {
  "entre-semana": {
    nombre: "Vida y Ministerio",
    ayuda: "Una fila por actividad. Repetí la fecha y hora inicial de la reunión. Se conserva el orden de las filas.",
    ejemplo: "Elegí el tipo en la lista de Excel o dejalo pendiente. Si hay un segundo puesto, completá Rol 2 y Persona 2.",
  },
  "reunion-publica": {
    nombre: "Reunión Pública",
    ayuda: "Una fila por reunión. Para un orador local usá Orador. Para un visitante completá Orador invitado y Congregación.",
    ejemplo: "Escribí el número del cántico. Podés completar los participantes pendientes desde el borrador.",
  },
  predicacion: {
    nombre: "Predicación",
    ayuda: "Una fila por salida. En modalidad escribí presencial o telefónica. Para las presenciales elegí un lugar de Predicación o compartido, o escribí la esquina en encuentro.",
    ejemplo: "Usá horas en punto o y media. Separá los códigos de territorios con |, por ejemplo 1 | 2.",
  },
  exhibidores: {
    nombre: "Exhibidores",
    ayuda: "Una fila por fecha, horario y lugar de Exhibidores o compartido. Para añadir otro punto simultáneo repetí la fecha y las horas en una fila nueva.",
    ejemplo: "Separá participantes con | o dejalos pendientes. El cupo predeterminado es 2. Evento y lluvia (sí o no) son opcionales.",
  },
};

type Revision = { cantidad: number; columnas: string[]; filas: [number, ...string[]][]; revision: string };

export function ImportarPlanilla({ seccion, actualizar }: {
  seccion: keyof typeof guias; actualizar: () => void;
}) {
  const ventana = useRef<HTMLDialogElement>(null);
  const campo = useRef<HTMLInputElement>(null);
  const [revision, revisar] = useState<Revision>();
  const [errores, informar] = useState<string[]>([]);
  const [ocupado, bloquear] = useState(false);
  const [creados, indicar] = useState(0);
  const guia = guias[seccion];
  const ruta = "/api/planillas/" + seccion + "/";
  const cantidad = (n: number) => n === 1 ? "1 borrador" : n + " borradores";

  function abrir() {
    revisar(undefined);
    informar([]);
    indicar(0);
    campo.current!.value = "";
    ventana.current!.showModal();
  }

  async function enviar(archivo: File, previa?: Revision) {
    const datos = new FormData();
    datos.set("archivo", archivo);
    datos.set("accion", previa ? "crear" : "revisar");
    if (previa) datos.set("revision", previa.revision);
    bloquear(true);
    informar([]);
    revisar(undefined);
    try {
      const r = await fetch(ruta, {
        method: "POST", body: datos, headers: { "X-CSRFToken": leerTokenCsrf() },
      });
      comprobarRespuestaEdicion(r);
      const respuesta = await r.json();
      if (!r.ok) {
        informar(Array.isArray(respuesta.errores) ? respuesta.errores : [errorFormulario(respuesta)]);
      } else if (previa) {
        indicar(respuesta.creados);
      } else {
        revisar(respuesta);
      }
    } catch (error) {
      informar([mensajeErrorEdicion(error)]);
    } finally {
      bloquear(false);
    }
  }

  return <>
    <button type="button" className="boton secundario" onClick={abrir}>Importar planilla</button>
    {createPortal(<dialog ref={ventana} className="historial-asignaciones importar-csv no-imprimir"
      aria-labelledby="titulo-importar-csv" onCancel={e => { if (ocupado) e.preventDefault(); }}
      onClose={() => { if (creados) actualizar(); }}>
      <h2 id="titulo-importar-csv">Importar planilla · {guia.nombre}</h2>
      <div hidden={!!creados}>
        <a href={ruta} download>Descargar plantilla de Excel (.xlsx)</a>
        <p>{guia.ayuda}</p>
        <p>{guia.ejemplo}</p>
        <details>
          <summary>Cómo usar tu propio diseño de Excel</summary>
          <p>Conservá la hoja <strong>Datos</strong> y todos los encabezados de la plantilla en una
            de las primeras 20 filas. Podés reordenar las columnas, cambiar el formato y agregar hojas.
            Solo se leen las filas debajo de esos encabezados, incluso las ocultas. Pegá valores sin fórmulas.</p>
          <p>También podés usar la <a href={ruta + "?formato=csv"} download>plantilla CSV</a> en UTF-8 con coma o punto y coma.</p>
        </details>
        <p>Usá nombres del catálogo y evitá datos privados. Hasta 200 filas y 512 KB.</p>
        <label>Elegí la planilla para revisarla
          <input ref={campo} disabled={ocupado} type="file" accept=".xlsx,.csv,text/csv,application/vnd.openxmlformats-officedocument.spreadsheetml.sheet"
            onChange={e => {
              const archivo = e.target.files?.[0];
              if (archivo) void enviar(archivo);
              else { revisar(undefined); informar([]); }
            }} />
        </label>
      </div>
      {ocupado && <p role="status">Procesando la planilla…</p>}
      {errores.length > 0 && <div className="aviso error" role="alert">
        <ul>{errores.map((e, i) => <li key={i}>{e}</li>)}</ul>
        <button type="button" className="boton secundario" onClick={() => {
          if (!campo.current) return;
          campo.current.value = "";
          campo.current.click();
        }}>Elegir archivo corregido</button>
      </div>}
      {revision && <>
        <p role="status">Revisá {cantidad(revision.cantidad)} antes de guardar. No se publicará nada.</p>
        <div className="tabla-csv" tabIndex={0} role="region" aria-label="Vista previa de la planilla">
          <table>
            <thead><tr><th scope="col">Fila</th>{revision.columnas.map(c => <th scope="col" key={c}>{c}</th>)}</tr></thead>
            <tbody>{revision.filas.map(([n, ...valores]) => <tr key={n}>
              <th scope="row">{n}</th>{valores.map((v, i) => <td key={i}>{v || "—"}</td>)}
            </tr>)}</tbody>
          </table>
        </div>
      </>}
      {creados > 0 && <p role="status">Se {creados === 1 ? "creó" : "crearon"} {cantidad(creados)}.
        Podés {creados === 1 ? "editarlo" : "editarlos"} en «Ver borradores». No se publicó nada.</p>}
      <div className="acciones">
        <button type="button" className="boton secundario" disabled={ocupado}
          onClick={() => ventana.current?.close()}>{creados ? "Listo" : "Cancelar"}</button>
        {revision && <button type="button" className="boton" onClick={() => {
          const archivo = campo.current?.files?.[0];
          if (archivo) void enviar(archivo, revision);
        }}>Crear {cantidad(revision.cantidad)}</button>}
      </div>
    </dialog>, document.body)}
  </>;
}
