import { Fragment, useMemo, useState } from "react";
import type { Documento } from "./EditorReunion";
import { prepararPersonas, SelectorPersonaIntegrado } from "./SelectorPersonaIntegrado";
import { asignarPersonaPublica, completarCongregacion, localizarCamposPublica, localizarPuestoPublica } from "../lib/preparacionPublica";
import { perfil } from "../lib/cartelera";
import { OradorPublica } from "./OradorPublica";
import type { RolPublica } from "../lib/programaPublica";
import { devolverFocoEdicion } from "../lib/focoEdicion";
import { destinoActividadVida, seccionesParaAgregarVida } from "../lib/presentacionReunion";

import { candidatosApoyo, candidatosPuesto, type PersonaReunion as Persona } from "../lib/habilitacionesReunion";
type Props = {
  doc: Documento; personas: Persona[]; funciones: [string, string][];
  cambiar: (doc: Documento) => void; puedePrivado: boolean; onError: (mensaje: string) => void;
  quitarActividadNueva: (indice: number) => void;
  moverActividad: (indice: number, paso: -1 | 1) => void;
};
type Parte = Documento["partes"][number];

/** Preparación cotidiana sobre el mismo documento; ajustes estructurales en Más opciones. */
export function HojaPreparacionReunion({ doc, personas, funciones, cambiar, puedePrivado, onError, quitarActividadNueva, moverActividad }: Props) {
  const indice = useMemo(() => prepararPersonas(personas), [personas]);
  const [revisionFilasNuevas, setRevisionFilasNuevas] = useState(0);
  const [seccionNueva, setSeccionNueva] = useState("Apertura");
  const [reordenando, setReordenando] = useState(false);
  const [avisoOrden, setAvisoOrden] = useState("");
  function parte(i: number, datos: Partial<Parte>) {
    cambiar({ ...doc, partes: doc.partes.map((p, n) => n === i ? { ...p, ...datos } : p) });
  }
  function selector(i: number, j: number) {
    const p = doc.partes[i], a = p.asignaciones[j];
    return <div id={`puesto-editor-${i}-${j}`} tabIndex={-1} key={a.id ?? j}>
      <SelectorPersonaIntegrado etiqueta={a.rol} contexto={`Actividad ${i + 1} · ${p.titulo || p.seccion}`} personas={personas} indice={candidatosPuesto(indice, a.rol, a.persona)} valor={a.persona} fechaReferencia={doc.fecha}
        onChange={persona => parte(i, { asignaciones: p.asignaciones.map((x, n) => n === j ? { ...x, persona } : x) })} />
    </div>;
  }
  function nuevo(datos: Partial<Parte>): Parte {
    return { seccion: "Apertura", titulo: "", texto: "", tipo_actividad: "otra", duracion_minutos: null, asignaciones: [], ...datos };
  }
  const referencia = doc.partes.findIndex(p => p.seccion === "Encabezado" && p.tipo_actividad === "informativa");
  function puedeMover(indice: number, paso: -1 | 1) {
    const destino = indice + paso;
    return indice !== referencia && destino !== referencia && Boolean(doc.partes[destino]) &&
      doc.partes[indice].seccion === doc.partes[destino].seccion;
  }
  const hayMovimientos = doc.tipo === "entre_semana" && doc.estado !== "cancelado" && doc.partes.some((_, i) => puedeMover(i, 1));
  function moverDentroDeSeccion(indice: number, paso: -1 | 1) {
    if (!hayMovimientos || !puedeMover(indice, paso)) return;
    const destino = indice + paso;
    if (doc.partes[indice].id == null || doc.partes[destino].id == null) {
      setRevisionFilasNuevas(n => n + 1);
    }
    moverActividad(indice, paso);
    setAvisoOrden(`Actividad movida a la posición ${destino + 1}.`);
    const direccion = paso < 0 ? "subir" : "bajar";
    devolverFocoEdicion(`#${direccion}-actividad-${destino}`, `#actividad-editor-${destino} textarea`);
  }
  function quitar(indiceActividad: number) {
    const actividad = doc.partes[indiceActividad];
    if (!actividad || actividad.id != null) return;
    const tieneDatos = actividad.titulo.trim() || actividad.texto.trim() || actividad.duracion_minutos !== null ||
      actividad.asignaciones.length > 0 || actividad.tipo_actividad !== "otra";
    if (tieneDatos && !window.confirm("¿Quitar esta actividad nueva y descartar sus datos?")) return;
    const siguiente = doc.partes.findIndex((_, i) => i > indiceActividad && i !== referencia);
    setRevisionFilasNuevas(n => n + 1);
    quitarActividadNueva(indiceActividad);
    devolverFocoEdicion(
      siguiente < 0 ? "#agregar-actividad-hoja" : `#actividad-editor-${siguiente - 1} textarea`,
      "#agregar-actividad-hoja",
    );
  }
  const seccionesNuevas = doc.tipo === "entre_semana" ? seccionesParaAgregarVida(doc.partes) : [];
  const seccionElegida = seccionesNuevas.includes(seccionNueva) ? seccionNueva : "Apertura";
  function agregarActividad() {
    const destino = doc.tipo === "entre_semana"
      ? destinoActividadVida(doc.partes, seccionElegida)
      : { indice: doc.partes.length, seccion: "Apertura" };
    const partes = [...doc.partes];
    partes.splice(destino.indice, 0, nuevo({ seccion: destino.seccion }));
    if (destino.indice < doc.partes.length) setRevisionFilasNuevas(n => n + 1);
    cambiar({ ...doc, partes });
    devolverFocoEdicion(`#actividad-editor-${destino.indice} textarea`);
  }
  const publica = doc.tipo === "publica";
  const camposPublica = publica ? localizarCamposPublica(doc.partes) : null;
  function personaPublica(rol: RolPublica) {
    const encontrado = localizarPuestoPublica(doc, rol);
    if (rol === "Orador") {
      const puesto = encontrado ? doc.partes[encontrado.actividad].asignaciones[encontrado.puesto] : undefined;
      return <div id={encontrado ? `puesto-editor-${encontrado.actividad}-${encontrado.puesto}` : undefined}>
        <OradorPublica personas={personas} puesto={puesto} fecha={doc.fecha} cambiar={(id, nombre) => {
          const actualizado = asignarPersonaPublica(doc, rol, id, nombre);
          if (personas.some(p => p.id === id && p.local)) {
            cambiar(completarCongregacion(actualizado, perfil.nombre));
          } else if (personas.some(p => p.id === puesto?.persona && p.local)) {
            // Al pasar a invitado no arrastrar la procedencia automática.
            const i = localizarCamposPublica(actualizado.partes).congregacion;
            cambiar({ ...actualizado, partes: actualizado.partes.map((p, j) =>
              j === i && p.texto === perfil.nombre ? { ...p, texto: "" } : p) });
          } else cambiar(actualizado);
        }} />
      </div>;
    }
    if (encontrado) return selector(encontrado.actividad, encontrado.puesto);
    return <SelectorPersonaIntegrado etiqueta={rol} personas={personas} indice={candidatosPuesto(indice, rol, null)} valor={null} fechaReferencia={doc.fecha} onChange={persona => {
      cambiar(asignarPersonaPublica(doc, rol, persona));
    }} />;
  }
  function textoPublica(etiqueta: string, i: number, campo: "titulo" | "texto", datos: Partial<Parte>) {
    const cantico = datos.tipo_actividad === "cancion";
    const valor = i >= 0 ? doc.partes[i][campo] : "";
    return <input aria-label={etiqueta} data-contenido-actividad={i >= 0 ? i : undefined}
      inputMode={cantico ? "numeric" : undefined} placeholder={cantico ? "Número" : undefined}
      value={cantico ? valor.replace(/^(?:canci[oó]n|c[aá]ntico)\s+(?=\d)/i, "") : valor} onChange={e => {
      if (i >= 0) parte(i, { [campo]: e.target.value });
      else cambiar({ ...doc, partes: [...doc.partes, nuevo({ ...datos, [campo]: e.target.value })] });
    }} />;
  }
  return <div className="hoja-preparacion">
    <div id="datos-programa-editor" tabIndex={-1} className="hoja-datos-breves">
      <label>Fecha<input type="date" value={doc.fecha} onChange={e => cambiar({ ...doc, fecha: e.target.value })} /></label>
      <label>Hora<input type="time" value={doc.hora.slice(0, 5)} onChange={e => cambiar({ ...doc, hora: e.target.value })} /></label>
      {!publica && <label>Referencia semanal<input data-contenido-actividad={referencia >= 0 ? referencia : undefined} value={referencia >= 0 ? doc.partes[referencia].texto : ""} onChange={e => referencia >= 0 ? parte(referencia, { texto: e.target.value }) : cambiar({ ...doc, partes: [nuevo({ seccion: "Encabezado", titulo: "Referencia semanal", texto: e.target.value, tipo_actividad: "informativa" }), ...doc.partes] })} /></label>}
    </div>
    <p className="ayuda">Editá directamente. Tab pasa al campo siguiente. Guardar cambios guarda todo el programa.</p>
    {camposPublica ? <dl className="hoja-publica-campos">
      {puedePrivado && <div><dt>Zoom</dt><dd><textarea aria-label="Zoom de Reunión Pública" value={doc.acceso_virtual ?? ""} onChange={e => cambiar({ ...doc, acceso_virtual: e.target.value })} /><small>El acceso Zoom se mostrará al publicar.</small></dd></div>}
      <div><dt>Presidente</dt><dd>{personaPublica("Presidente")}</dd></div>
      <div><dt>Cántico</dt><dd>{textoPublica("Número del cántico", camposPublica.cancion,
        /^(canci[oó]n|c[aá]ntico)$/i.test(doc.partes[camposPublica.cancion]?.titulo.trim() || "") ? "texto" : "titulo",
        { tipo_actividad: "cancion" })}</dd></div>
      <div><dt>Discurso</dt><dd>{textoPublica("Tema del discurso", camposPublica.discurso, "titulo", { seccion: "Discurso público", tipo_actividad: "expositiva" })}</dd></div>
      <div><dt>Orador</dt><dd>{personaPublica("Orador")}</dd></div>
      <div><dt>Congregación</dt><dd>{textoPublica("Congregación", camposPublica.congregacion, "texto", { titulo: "Congregación", seccion: "Datos", tipo_actividad: "informativa" })}</dd></div>
      <div><dt>Conductor</dt><dd>{personaPublica("Conductor")}</dd></div>
      <div><dt>Lector</dt><dd>{personaPublica("Lector")}</dd></div>
    </dl> : <>
      {hayMovimientos && (
        <div className="acciones ordenar-actividades-hoja">
          <button type="button" aria-pressed={reordenando} onClick={() => {
            setReordenando(valor => !valor);
            setAvisoOrden("");
          }}>Reordenar actividades</button>
          {reordenando && <p className="ayuda">Usá Subir y Bajar para mover una actividad dentro de su sección.</p>}
          <span className="solo-lectores" role="status">{avisoOrden}</span>
        </div>
      )}
      <div className="hoja-tabla-contenedor"><table className="hoja-tabla"><caption>Programa de Vida y Ministerio</caption><thead><tr><th scope="col">Actividad / tema</th><th scope="col">Min.</th><th scope="col">Participantes</th></tr></thead><tbody>
        {doc.partes.map((p, i) => i === referencia ? null : <Fragment key={p.id ?? `nueva-${revisionFilasNuevas}-${i}`}>
          {(i === 0 || doc.partes[i - 1].seccion !== p.seccion) && <tr className="hoja-tabla-seccion"><th colSpan={3} scope="colgroup">{p.seccion || "Actividades"}</th></tr>}
          <tr id={`actividad-editor-${i}`} tabIndex={-1}>
            <td><textarea aria-label={`Tema de actividad ${i + 1}`} data-contenido-actividad={i} placeholder="Actividad o tema" rows={Math.min(4, Math.max(1, Math.ceil(p.titulo.length / 65)))} value={p.titulo} onChange={e => parte(i, { titulo: e.target.value })} />
              <textarea aria-label={`Referencia de actividad ${i + 1}`} placeholder="Referencia o detalle (opcional)" value={p.texto} rows={p.texto ? 2 : 1} onChange={e => parte(i, { texto: e.target.value })} />
              {hayMovimientos && reordenando && (puedeMover(i, -1) || puedeMover(i, 1)) && (
                <div className="acciones mover-actividad-hoja" role="group" aria-label={`Mover actividad ${i + 1}`}>
                  <button type="button" id={`subir-actividad-${i}`} aria-label={`Subir actividad ${i + 1}`}
                    disabled={!puedeMover(i, -1)} onClick={() => moverDentroDeSeccion(i, -1)}>
                    ↑ Subir
                  </button>
                  <button type="button" id={`bajar-actividad-${i}`} aria-label={`Bajar actividad ${i + 1}`}
                    disabled={!puedeMover(i, 1)} onClick={() => moverDentroDeSeccion(i, 1)}>
                    ↓ Bajar
                  </button>
                </div>
              )}
              {p.id == null && <button type="button" className="enlace-boton quitar-fila-nueva" aria-label={`Quitar actividad nueva ${i + 1}`} onClick={() => quitar(i)}>
                Quitar actividad nueva
              </button>}
            </td>
            <td>{p.tipo_actividad === "informativa" ? "—" : <input aria-label={`Minutos de actividad ${i + 1}`} placeholder="Min." type="number" min={1} step={1} value={p.duracion_minutos ?? ""} onChange={e => parte(i, { duracion_minutos: e.target.value === "" ? null : Number(e.target.value) })} />}</td>
            <td>{p.asignaciones.map((_, j) => selector(i, j))}{!p.asignaciones.length && <button type="button" className="enlace-boton" onClick={() => {
              parte(i, { asignaciones: [{ rol: "Participante", persona: null, requerido: null }] });
              devolverFocoEdicion(`#puesto-editor-${i}-0 input[role="combobox"]`);
            }}>Agregar participante</button>}</td>
          </tr>
        </Fragment>)}
      </tbody></table></div>
      <div className="acciones agregar-actividad-hoja">
        {seccionesNuevas.length > 0 && (
          <div className="seccion-nueva-actividad">
            <label htmlFor="seccion-nueva-actividad">Sección para nueva actividad</label>
            <select id="seccion-nueva-actividad" value={seccionElegida} onChange={e => setSeccionNueva(e.target.value)}>
              {seccionesNuevas.map(seccion => <option key={seccion}>{seccion}</option>)}
            </select>
          </div>
        )}
        <button type="button" id="agregar-actividad-hoja" onClick={agregarActividad}>Agregar actividad</button>
      </div>
    </>}
    <details id="apoyo-programa-editor" className="hoja-apoyo-breve"><summary>Audio, video y otros apoyos · {doc.apoyos.length} asignados</summary>
      {funciones.map(([funcion, etiqueta]) => <SelectorPersonaIntegrado key={funcion} etiqueta={etiqueta} personas={personas} indice={candidatosApoyo(indice, funcion, doc.apoyos.find(a => a.funcion === funcion)?.persona ?? null)} valor={doc.apoyos.find(a => a.funcion === funcion)?.persona ?? null} fechaReferencia={doc.fecha} onChange={persona => {
        if (persona == null && doc.estado === "publicado") {
          onError("Para quitar apoyo publicado, retiralo explícitamente a borrador desde Más opciones.");
          return;
        }
        cambiar({ ...doc, apoyos: [...doc.apoyos.filter(a => a.funcion !== funcion), ...(persona == null ? [] : [{ funcion, persona }])] });
      }} />)}
    </details>
  </div>;
}
