import { useEffect, useRef, useState } from "react";
import { errorFormulario, leerTokenCsrf } from "../lib/api";
import { fechaLegible, fechaLocal, sumarDias } from "../lib/cartelera";
import type { Documento } from "./EditorReunion";

type Semana = {
  inicio: string; fin: string; referencia: string; paginas: number[];
  partes: Documento["partes"]; advertencias: string[];
  existentes: { id: number; fecha: string; titulo: string; estado: string }[];
};
type Resultado = { semanas: Semana[]; advertencias: string[] };

export function ImportadorGuia({ onPreparado }: { onPreparado: (doc: Documento) => void }) {
  const [archivo, setArchivo] = useState<File | null>(null);
  const [anio, setAnio] = useState(fechaLocal().slice(0, 4));
  const [resultado, setResultado] = useState<Resultado | null>(null);
  const [indice, setIndice] = useState(0);
  const [fecha, setFecha] = useState("");
  const [hora, setHora] = useState("19:30");
  const [error, setError] = useState("");
  const [ocupado, setOcupado] = useState(false);
  const solicitud = useRef<AbortController | null>(null);
  useEffect(() => () => solicitud.current?.abort(), []);
  const semana = resultado?.semanas[indice];
  function elegir(s: Semana, posicion: number) {
    setIndice(posicion);
    setFecha(s.existentes.length === 1 ? s.existentes[0].fecha : sumarDias(s.inicio, 4));
  }
  async function analizar() {
    if (!archivo) return;
    const controller = new AbortController();
    solicitud.current?.abort(); solicitud.current = controller;
    setOcupado(true); setError(""); setResultado(null);
    const formulario = new FormData(); formulario.set("archivo", archivo); formulario.set("anio", anio);
    try {
      const respuesta = await fetch("/api/editores/reuniones/guia/", {
        method: "POST", credentials: "same-origin", signal: controller.signal,
        headers: { "X-CSRFToken": leerTokenCsrf() }, body: formulario,
      });
      if (!respuesta.headers.get("content-type")?.includes("application/json"))
        throw new Error("No se pudo analizar la Guía. Comprueba la conexión y el tamaño del PDF.");
      const datos: Resultado = await respuesta.json();
      if (!respuesta.ok) throw new Error(errorFormulario(datos));
      if (!datos.semanas.length) throw new Error("No se reconocieron semanas.");
      setResultado(datos); elegir(datos.semanas[0], 0);
    } catch (e) {
      if (!controller.signal.aborted) setError((e as Error).message);
    } finally {
      if (!controller.signal.aborted) setOcupado(false);
    }
  }
  function preparar() {
    if (!semana || !fecha || !hora || fecha < semana.inicio || fecha > semana.fin) return;
    if (semana.existentes.length && !window.confirm(
      "Ya existe un programa de esa semana. Se preparará otro programa independiente; el existente no se sustituirá. ¿Continuar?",
    )) return;
    onPreparado({
      estado: "borrador", tipo: "entre_semana", fecha, hora,
      titulo: "Vida y Ministerio Cristianos", notas: "", acceso_virtual: "",
      usa_imagenes: false, apoyos: [], partes: semana.partes,
    });
  }
  return (
    <details className="importador-guia programa">
      <summary>Precargar desde la Guía (PDF)</summary>
      <p>Sube la Guía en español, revisa las semanas y elige una para preparar.
        Nadie se asignará automáticamente. El programa se guarda después desde el editor.</p>
      <fieldset disabled={ocupado}>
        <label>Guía en PDF (hasta 10 MB)
          <input type="file" accept="application/pdf,.pdf" onChange={(e) => {
            setArchivo(e.target.files?.[0] || null); setResultado(null); setError("");
          }} />
        </label>
        <label>Año de las semanas de la Guía
          <input type="number" min="2000" max="2100" value={anio} onChange={(e) => {
            setAnio(e.target.value); setResultado(null);
          }} />
        </label>
        <button type="button" disabled={!archivo} onClick={() => void analizar()}>Analizar Guía</button>
        {resultado && semana && (
          <>
            <p role="status">{resultado.semanas.length} semanas reconocidas. Aún no se guardó ningún programa.</p>
            <label>Semana de la Guía
              <select value={indice} onChange={(e) => elegir(resultado.semanas[Number(e.target.value)], Number(e.target.value))}>
                {resultado.semanas.map((s, i) => (
                  <option key={s.inicio} value={i}>{s.inicio} a {s.fin} · {s.referencia}</option>
                ))}
              </select>
            </label>
            <p>{semana.partes.length} actividades · páginas {semana.paginas.join(", ")} del PDF.</p>
            {semana.existentes.length > 0 && (
              <p className="aviso">Ya hay {semana.existentes.length} programa(s) de esta semana.
                Para corregir uno, ábrelo desde la lista de programas. Esta opción prepara otro independiente.</p>
            )}
            <div className="editor-cabecera">
              <label>Fecha de esta reunión
                <input type="date" min={semana.inicio} max={semana.fin} value={fecha} onChange={(e) => setFecha(e.target.value)} />
              </label>
              <label>Hora de esta reunión
                <input type="time" value={hora} onChange={(e) => setHora(e.target.value)} />
              </label>
            </div>
            <ul>{semana.advertencias.map((aviso) => <li key={aviso}>{aviso}</li>)}</ul>
            <details><summary>Contenido detectado</summary>
              <ol>{semana.partes.map((p, i) => <li key={i}>
                {p.seccion} · {p.titulo}{p.duracion_minutos !== null && ` · ${p.duracion_minutos} min`}
                {p.asignaciones.length > 0 && ` · ${p.asignaciones.map((a) => a.rol).join(", ")} pendientes`}
              </li>)}</ol>
            </details>
            <details><summary>Páginas complementarias</summary>
              <ul>{resultado.advertencias.map((aviso) => <li key={aviso}>{aviso}</li>)}</ul>
            </details>
            <button className="boton" type="button" disabled={!fecha || !hora || fecha < semana.inicio || fecha > semana.fin} onClick={preparar}>
              Preparar esta semana en el editor
            </button>
            {fecha && <p className="ayuda">Fecha elegida: {fechaLegible(fecha)}. Puedes cambiar el viernes habitual por una reunión excepcional.</p>}
          </>
        )}
      </fieldset>
      {ocupado && <p role="status">Leyendo el PDF…</p>}
      {error && <p role="alert" className="aviso error">{error}</p>}
    </details>
  );
}
