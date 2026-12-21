import { useEffect, useRef, useState } from "react";
import * as L from "leaflet";
import "leaflet/dist/leaflet.css";
import type { Feature, Geometry } from "geojson";
import { leerTokenCsrf, mensajeErrorEdicion } from "../lib/api";
import { obtener } from "../lib/cartelera";

interface Documento {
  territorios: {
    id: number; codigo: string; color: string; geometria: Geometry | null; delimitado_por_ejes: boolean;
  }[];
  manzanas: { id: number; codigo: string; territorio: number; etiquetas: string[]; geometria: Geometry }[];
  renombradas?: { anterior: string; nueva: string }[];
}

export function TrasladoManzanas({ onGuardado }: { onGuardado?: () => void }) {
  const [abierto, setAbierto] = useState(false);
  const [datos, setDatos] = useState<Documento | null>(null);
  const [manzanaId, setManzanaId] = useState<number | null>(null);
  const [destino, setDestino] = useState("");
  const [mensaje, setMensaje] = useState("");
  const [error, setError] = useState("");
  const [guardando, setGuardando] = useState(false);
  const contenedor = useRef<HTMLDivElement | null>(null);
  const mapa = useRef<L.Map | null>(null);
  const encuadrado = useRef(false);
  const manzana = datos?.manzanas.find(m => m.id === manzanaId);
  const origen = datos?.territorios.find(t => t.id === manzana?.territorio);
  const ruta = "/api/editores/manzanas/";
  const mostrarMapa = abierto && Boolean(datos?.manzanas.length);

  useEffect(() => {
    if (!abierto) return;
    const peticion = new AbortController();
    void obtener<Documento>(ruta, peticion.signal)
      .then(setDatos)
      .catch(e => { if (!peticion.signal.aborted) setError(e.message); });
    return () => peticion.abort();
  }, [abierto]);

  useEffect(() => {
    if (!mostrarMapa || !contenedor.current) return;
    const instancia = L.map(contenedor.current, { maxZoom: 21 });
    mapa.current = instancia;
    encuadrado.current = false;
    return () => { instancia.remove(); mapa.current = null; };
  }, [mostrarMapa]);

  useEffect(() => {
    const instancia = mapa.current;
    if (!abierto || !instancia || !datos?.manzanas.length) return;
    const limites = L.geoJSON(undefined, { interactive: false });
    for (const t of datos.territorios) {
      if (!t.geometria) continue;
      limites.addLayer(L.geoJSON(t.geometria, {
        interactive: false, style: { color: t.color, fillOpacity: .25 },
      }));
    }
    limites.addTo(instancia);
    const capa = L.geoJSON(undefined, { style: f => ({
      color: f?.properties.id === manzanaId ? "#8c3903" : "#164d62",
      fillOpacity: f?.properties.id === manzanaId ? .8 : .3,
    }) });
    for (const m of datos.manzanas) {
      const etiqueta = document.createElement("span");
      etiqueta.textContent = m.etiquetas.join(", ");
      const feature: Feature = { type: "Feature", geometry: m.geometria, properties: { id: m.id } };
      const objeto = L.geoJSON(feature, {
        style: capa.options.style,
      });
      objeto.bindTooltip(etiqueta).on("click", () => { setManzanaId(m.id); setDestino(""); });
      capa.addLayer(objeto);
    }
    capa.addTo(instancia);
    if (!encuadrado.current) {
      instancia.fitBounds(capa.getBounds(), { padding: [12, 12] });
      encuadrado.current = true;
    }
    return () => { capa.remove(); limites.remove(); };
  }, [abierto, datos, manzanaId]);

  async function aplicar() {
    const nuevo = datos?.territorios.find(t => String(t.id) === destino);
    if (!manzana || !origen || !nuevo || guardando) return;
    if (!window.confirm(`¿Trasladar esta manzana de ${origen.codigo} a ${nuevo.codigo}? Si una etiqueta se repite, se distinguirá con el territorio de origen.`)) return;
    setGuardando(true);
    setError("");
    setMensaje("");
    try {
      const respuesta = await fetch(ruta, {
        method: "POST",
        headers: { "Content-Type": "application/json", "X-CSRFToken": leerTokenCsrf() },
        body: JSON.stringify({ contorno: manzana.id, origen: origen.id, destino: nuevo.id }),
      });
      if (!respuesta.ok) {
        const cuerpo = await respuesta.json();
        if (respuesta.status === 409) setDatos(await obtener<Documento>(ruta));
        throw Error(cuerpo.detail || "No se pudo trasladar la manzana.");
      }
      const actualizado = await respuesta.json() as Documento;
      setDatos(actualizado);
      setDestino("");
      const etiquetas = actualizado.renombradas?.map(cambio => `${cambio.anterior} → ${cambio.nueva}`).join(", ");
      setMensaje(`Manzana trasladada al territorio ${nuevo.codigo}. Se actualizaron los límites.${etiquetas ? ` Etiquetas ajustadas: ${etiquetas}.` : ""}`);
      onGuardado?.();
    } catch (e) {
      setError(mensajeErrorEdicion(e));
    } finally {
      setGuardando(false);
    }
  }

  return <details onToggle={evento => setAbierto(evento.currentTarget.open)}>
    <summary>Trasladar una manzana</summary>
    {abierto && <>
      {!datos && !error && <p role="status">Cargando manzanas…</p>}
      {datos && !datos.manzanas.length && <p>Todavía no hay manzanas con contornos vinculados.</p>}
      {datos && datos.manzanas.length > 0 && (
        <>
          <div ref={contenedor} className="mapa-territorios-canvas" style={{ height: 320 }}
            aria-label="Mapa de manzanas trasladables" />
          <label>Manzana
            <select aria-label="Manzana" value={manzanaId ?? ""} disabled={guardando} onChange={evento => {
              setManzanaId(Number(evento.target.value) || null);
              setDestino("");
            }}>
              <option value="">Seleccioná una manzana…</option>
              {datos.manzanas.map(m => <option key={m.id} value={m.id}>
                {datos.territorios.find(t => t.id === m.territorio)?.codigo} — {m.etiquetas.join(", ")}
              </option>)}
            </select>
          </label>
          <label>Territorio de destino
            <select aria-label="Territorio de destino" value={destino} disabled={!manzana || guardando} onChange={evento => setDestino(evento.target.value)}>
              <option value="">Seleccioná un territorio…</option>
              {datos.territorios.filter(t =>
                t.id !== origen?.id && t.delimitado_por_ejes === origen?.delimitado_por_ejes
              ).map(t => (
                <option key={t.id} value={t.id}>{t.codigo}</option>
              ))}
            </select>
          </label>
          <button type="button" onClick={() => void aplicar()} disabled={!manzana || !destino || guardando}>
            {guardando ? "Trasladando…" : "Confirmar traslado"}
          </button>
        </>
      )}
      {mensaje && <p role="status">{mensaje}</p>}
      {error && <p role="alert">{error}</p>}
    </>}
  </details>;
}
