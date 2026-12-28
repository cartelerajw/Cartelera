import { useEffect, useRef, useState } from "react";
import { anioGuia, enviarGuia } from "../lib/guia";
import { fechaLegible, fechaLocal, perfil, sumarDias } from "../lib/cartelera";
import type { Documento } from "./EditorReunion";

export type Semana = {
  inicio: string; fin: string; referencia: string; paginas: number[];
  partes: Documento["partes"]; advertencias: string[];
  existentes: { id: number; fecha: string; titulo: string; estado: string }[];
};
type Resultado = { semanas: Semana[]; advertencias: string[]; revision: string };

export function useGuia() {
  const [archivo, setArchivo] = useState<File | null>(null);
  const [anio, setAnio] = useState(fechaLocal().slice(0, 4));
  const [resultado, setResultado] = useState<Resultado | null>(null);
  const [error, setError] = useState("");
  const [ocupado, setOcupado] = useState(false);
  const solicitud = useRef<AbortController | null>(null);
  useEffect(() => () => solicitud.current?.abort(), []);
  const puedeAnalizar = !!archivo && /^\d{4}$/.test(anio) && Number(anio) >= 2000 && Number(anio) <= 2100;
  function reiniciar() {
    setResultado(null);
    setError("");
  }
  async function analizar() {
    if (!archivo || !puedeAnalizar) return;
    const controller = new AbortController();
    solicitud.current?.abort(); solicitud.current = controller;
    setOcupado(true); reiniciar();
    try {
      const datos = await enviarGuia<Resultado>(archivo, anio, controller.signal);
      if (controller.signal.aborted) return;
      if (!datos.semanas.length) throw new Error("No se reconocieron semanas.");
      setResultado(datos);
      return datos.semanas[0];
    } catch (e) {
      if (!controller.signal.aborted) setError(e instanceof Error && !(e instanceof TypeError)
        ? e.message : "No se pudo analizar la Guía. Revisá tu conexión y volvé a intentarlo.");
    } finally {
      if (!controller.signal.aborted) setOcupado(false);
    }
  }
  const campos = <>
    <label>Guía en PDF (hasta 10 MB)
      <input type="file" accept="application/pdf,.pdf" onChange={(e) => {
        const nuevo = e.target.files?.[0] ?? null;
        setArchivo(nuevo);
        const detectado = nuevo && anioGuia(nuevo.name);
        if (detectado) setAnio(detectado);
        reiniciar();
      }} />
    </label>
    <label>Año de la Guía
      <input type="number" min="2000" max="2100" value={anio} onChange={(e) => {
        setAnio(e.target.value); reiniciar();
      }} />
    </label>
  </>;
  return { archivo, anio, resultado, ocupado, error, campos, analizar, puedeAnalizar, reiniciar };
}

export function ImportadorGuia({ onPreparado }: { onPreparado: (doc: Documento) => void }) {
  const { resultado, ocupado, error, campos, analizar, puedeAnalizar } = useGuia();
  const [indice, setIndice] = useState(0);
  const [fecha, setFecha] = useState("");
  const [hora, setHora] = useState(perfil.entre_semana);
  const semana = resultado?.semanas[indice];
  function elegir(s: Semana, posicion: number) {
    setIndice(posicion);
    setFecha(s.existentes.length === 1 ? s.existentes[0].fecha : sumarDias(s.inicio, 4));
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
        {campos}
        <button type="button" disabled={!puedeAnalizar} onClick={async () => {
          const primera = await analizar();
          if (primera) elegir(primera, 0);
        }}>Analizar Guía</button>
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
