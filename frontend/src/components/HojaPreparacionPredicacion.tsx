import { useState, type ReactNode } from "react";
import type { Documento, Catalogos, Fila } from "./EditorPredicacion";
import { SelectorPersonaIntegrado } from "./SelectorPersonaIntegrado";
import { personasParaSalida } from "../lib/predicacion";
import { SelectorHoraSalida } from "./SelectorHoraSalida";
import { SelectorTerritorios } from "./SelectorTerritorios";
import { CampoEncuentro } from "./CampoEncuentro";
import { AvisoHorarioSalida } from "./AvisosHorarioSalidas";
import { devolverFocoEdicion } from "../lib/focoEdicion";

export function HojaPreparacionPredicacion({ doc, catalogos, cambiar, usarSemanaAnterior, quitarSalidaNueva, guardarSalida, puedePublicar, botonAvisos }: {
  puedePublicar: boolean;
  botonAvisos: (salida: Fila) => ReactNode;
  doc: Documento; catalogos: Catalogos; cambiar: (filas: Fila[]) => void;
  usarSemanaAnterior: () => void;
  quitarSalidaNueva: (indice: number) => void;
  guardarSalida: (indice: number) => void;
}) {
  const [revisionFilasNuevas, setRevisionFilasNuevas] = useState(0);
  function fila(i: number, cambios: Partial<Fila>) {
    cambiar(doc.filas.map((f, n) => n === i ? { ...f, ...cambios } : f));
  }
  function quitar(indiceSalida: number) {
    const salida = doc.filas[indiceSalida];
    if (!salida || salida.id != null) return;
    const textos = [salida.encuentro, salida.notas, salida.notas_privadas, salida.telefono_conductor, salida.telefono_auxiliar, salida.acceso_virtual];
    const tieneDatos = salida.fecha !== doc.desde || salida.hora || salida.modalidad !== "presencial" ||
      salida.lugar != null || salida.conductor != null || salida.auxiliar != null ||
      salida.territorios.length > 0 || textos.some(texto => texto?.trim());
    if (tieneDatos && !window.confirm("¿Quitar esta salida nueva y descartar sus datos?")) return;
    setRevisionFilasNuevas(n => n + 1);
    quitarSalidaNueva(indiceSalida);
    devolverFocoEdicion(`#salida-editor-${indiceSalida} [data-hora-salida]`, "#agregar-salida-editor");
  }
  return <div className="hoja-preparacion hoja-tabla-contenedor">
    <table className="hoja-tabla hoja-tabla-predicacion"><caption>Salidas de la semana · edición directa</caption>
      <thead><tr><th scope="col">Fecha / hora</th><th scope="col">Modalidad</th><th scope="col">Encuentro</th><th scope="col">Responsables</th><th scope="col">Territorios</th><th scope="col">Acciones</th></tr></thead>
      <tbody>{doc.filas.map((f, i) => !puedePublicar && f.estado !== "borrador"
        ? <tr key={f.id} id={`salida-editor-${i}`} tabIndex={-1}>
          <td>{f.fecha} · {f.hora.slice(0, 5)}<small>{f.estado}</small></td>
          <td>{f.modalidad === "presencial" ? "Presencial" : "Telefónica / virtual"}</td>
          <td>{f.lugar ? catalogos.lugares.find(l => l.id === f.lugar)?.nombre || "Lugar anterior" : f.encuentro}</td>
          <td>{(["conductor", "auxiliar"] as const).map(campo => f[campo] && <div key={campo}>
            {catalogos.personas.find(p => p.id === f[campo])?.nombre}
            <AvisoHorarioSalida fila={i} persona={f[campo]} campo={campo} />
          </div>)}</td>
          <td>{f.territorios.map(id => catalogos.territorios.find(t => t.id === id)?.codigo).join(", ")}</td>
          <td>{botonAvisos(f) ?? "Solo lectura"}</td>
        </tr>
        : <tr key={f.id ?? `nueva-${revisionFilasNuevas}-${i}`} id={`salida-editor-${i}`} tabIndex={-1}>
        <td><label>Fecha<input type="date" value={f.fecha} min={doc.desde} max={doc.hasta} onChange={e => fila(i, { fecha: e.target.value })} /></label><SelectorHoraSalida hora={f.hora} cambiar={hora => fila(i, { hora })} /><small>{f.estado}</small>
          {f.id == null && <button type="button" className="enlace-boton quitar-fila-nueva" aria-label={`Quitar salida nueva ${i + 1}`} onClick={() => quitar(i)}>
            Quitar salida nueva
          </button>}
        </td>
        <td><select aria-label={`Modalidad de salida ${i + 1}`} value={f.modalidad} onChange={e => fila(i, { modalidad: e.target.value })}><option value="presencial">Presencial</option><option value="telefonica">Telefónica / virtual</option></select></td>
        <td>{f.modalidad === "presencial" ? <CampoEncuentro salida={f} lugares={catalogos.lugares}
          numero={i + 1} cambiar={valores => fila(i, valores)} /> : <span>Telefónica</span>}</td>
        <td>{(["conductor", "auxiliar"] as const).map(campo => <div key={campo}>
          <SelectorPersonaIntegrado etiqueta={campo === "conductor" ? "Conductor" : "Auxiliar"}
            contexto={`Salida ${i + 1}`} personas={personasParaSalida(catalogos, campo, f[campo])}
            valor={f[campo]} fechaReferencia={f.fecha} descripcion={`horario-salida-${i}-${campo}`}
            onChange={persona => fila(i, { [campo]: persona })} />
          <AvisoHorarioSalida fila={i} persona={f[campo]} campo={campo} />
        </div>)}</td>
        <td><SelectorTerritorios territorios={catalogos.territorios} seleccionados={f.territorios}
          encuentro={f.modalidad === "presencial" ? f.encuentro : ""}
          onChange={territorios => fila(i, { territorios })} /></td>
        <td>
          {f.estado === "borrador" && <button type="button" data-guardar-salida
            aria-label={`Guardar salida ${i + 1}`} onClick={() => guardarSalida(i)}>Guardar salida</button>}
          {botonAvisos(f)}
        </td>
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
