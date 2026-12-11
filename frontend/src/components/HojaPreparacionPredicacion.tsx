import { useMemo, useState } from "react";
import type { Documento, Catalogos, Fila } from "./EditorPredicacion";
import { prepararPersonas, SelectorPersonaIntegrado } from "./SelectorPersonaIntegrado";
import { SelectorTerritorios } from "./SelectorTerritorios";
import { devolverFocoEdicion } from "../lib/focoEdicion";

export function HojaPreparacionPredicacion({ doc, catalogos, cambiar, usarSemanaAnterior, quitarSalidaNueva }: {
  doc: Documento; catalogos: Catalogos; cambiar: (filas: Fila[]) => void;
  usarSemanaAnterior: () => void;
  quitarSalidaNueva: (indice: number) => void;
}) {
  const indice = useMemo(() => prepararPersonas(catalogos.personas), [catalogos.personas]);
  const [revisionFilasNuevas, setRevisionFilasNuevas] = useState(0);
  function fila(i: number, cambios: Partial<Fila>) {
    cambiar(doc.filas.map((f, n) => n === i ? { ...f, ...cambios } : f));
  }
  function quitar(indiceSalida: number) {
    const salida = doc.filas[indiceSalida];
    if (!salida || salida.id != null) return;
    const textos = [salida.notas, salida.notas_privadas, salida.telefono_conductor, salida.telefono_auxiliar, salida.acceso_virtual];
    const tieneDatos = salida.fecha !== doc.desde || salida.hora || salida.modalidad !== "presencial" ||
      salida.lugar != null || salida.conductor != null || salida.auxiliar != null ||
      salida.territorios.length > 0 || textos.some(texto => texto?.trim());
    if (tieneDatos && !window.confirm("¿Quitar esta salida nueva y descartar sus datos?")) return;
    setRevisionFilasNuevas(n => n + 1);
    quitarSalidaNueva(indiceSalida);
    devolverFocoEdicion(`#salida-editor-${indiceSalida} input[type="time"]`, "#agregar-salida-editor");
  }
  return <div className="hoja-preparacion hoja-tabla-contenedor">
    <table className="hoja-tabla hoja-tabla-predicacion"><caption>Salidas de la semana · edición directa</caption>
      <thead><tr><th scope="col">Fecha / hora</th><th scope="col">Modalidad</th><th scope="col">Encuentro</th><th scope="col">Responsables</th><th scope="col">Territorios</th></tr></thead>
      <tbody>{doc.filas.map((f, i) => <tr key={f.id ?? `nueva-${revisionFilasNuevas}-${i}`} id={`salida-editor-${i}`} tabIndex={-1}>
        <td><label>Fecha<input type="date" value={f.fecha} min={doc.desde} max={doc.hasta} onChange={e => fila(i, { fecha: e.target.value })} /></label><label>Hora<input type="time" value={f.hora.slice(0, 5)} onChange={e => fila(i, { hora: e.target.value })} /></label><small>{f.estado}</small>
          {f.id == null && <button type="button" className="enlace-boton quitar-fila-nueva" aria-label={`Quitar salida nueva ${i + 1}`} onClick={() => quitar(i)}>
            Quitar salida nueva
          </button>}
        </td>
        <td><select aria-label={`Modalidad de salida ${i + 1}`} value={f.modalidad} onChange={e => fila(i, { modalidad: e.target.value })}><option value="presencial">Presencial</option><option value="telefonica">Telefónica / virtual</option></select></td>
        <td>{f.modalidad === "presencial" ? <select aria-label={`Encuentro de salida ${i + 1}`} value={f.lugar ?? ""} onChange={e => fila(i, { lugar: e.target.value ? Number(e.target.value) : null })}><option value="">Elegir lugar…</option>{catalogos.lugares.map(l => <option key={l.id} value={l.id}>{l.nombre}</option>)}</select> : <span>Telefónica</span>}</td>
        <td>{(["conductor", "auxiliar"] as const).map(campo => <SelectorPersonaIntegrado key={campo} etiqueta={campo === "conductor" ? "Conductor" : "Auxiliar"} contexto={`Salida ${i + 1}`} personas={catalogos.personas} indice={indice} valor={f[campo]} fechaReferencia={f.fecha} onChange={persona => fila(i, { [campo]: persona })} />)}</td>
        <td><SelectorTerritorios territorios={catalogos.territorios} seleccionados={f.territorios} onChange={territorios => fila(i, { territorios })} /></td>
      </tr>)}</tbody>
    </table>
    {!doc.filas.length && (
      <div>
        <p>Agregá una salida o usá los horarios y lugares de la semana anterior para completar una nueva.</p>
        <button type="button" onClick={usarSemanaAnterior}>Usar semana anterior como base</button>
      </div>
    )}
  </div>;
}
