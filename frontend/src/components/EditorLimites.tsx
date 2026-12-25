import { useEffect, useMemo, useRef, useState } from "react";
import * as L from "leaflet";
import type { Position } from "geojson";
import { obtener } from "../lib/cartelera";
import { comprobarRespuestaEdicion, leerTokenCsrf, mensajeErrorEdicion } from "../lib/api";
import { ajustar, igual, lados, medio, perimetro, sugerirUnion } from "../lib/limites";
import type { Lado, Paso, Pieza } from "../lib/limites";
import "../styles/editor-limites.css";

const ruta = "/api/editores/limites/";
type Plano = { revision: string; piezas: Pieza[] };
type Borrador = { pasos: Paso[]; cambios: Pieza[] };
type Eleccion = { punto: Position; lado?: Lado };
const latlng = (p: Position) => L.latLng(p[1], p[0]);
const nombre = (p: Pieza) => p.codigo + (p.letras.length ? " · " + p.letras.join(", ") : "");

export function EditorLimites({ territorio, onGuardado }: { territorio?: number; onGuardado?: () => void }) {
  const [abierto, abrir] = useState(false);
  return <>
    <button type="button" className="boton secundario abrir-limites" onClick={() => abrir(true)}>Editar límites</button>
    {abierto && <Ventana territorio={territorio} cerrar={guardado => {
      abrir(false);
      if (guardado) onGuardado?.();
    }} />}
  </>;
}

function Ventana({ territorio, cerrar }: { territorio?: number; cerrar: (guardado: boolean) => void }) {
  const dialogo = useRef<HTMLDialogElement>(null);
  const [base, setBase] = useState<Plano>();
  const [historial, setHistorial] = useState<Borrador[]>([]);
  const [id, elegir] = useState("");
  const [punto, seleccionar] = useState<Eleccion>();
  const [accion, confirmar] = useState<"guardar" | "salir">();
  const [esperando, esperar] = useState(false);
  const [error, setError] = useState("");
  const [iman, activar] = useState(true);
  const [calles, mostrar] = useState(true);
  const actual = historial.at(-1);
  const piezas = useMemo(() => {
    const cambios = new Map(actual?.cambios.map(p => [p.id,p]));
    return (base?.piezas ?? []).map(p => cambios.get(p.id) ?? p)
      .sort((a,b) => nombre(a).localeCompare(nombre(b), "es", {numeric:true}));
  }, [base, actual]);
  const territorios = useMemo(() => [...new Map(piezas.map(p => [p.territorio,p])).values()], [piezas]);
  const completo = id.startsWith("p");
  const pieza = piezas.find(p => completo ? "p" + p.territorio === id : p.id === id);
  const red = useMemo(() => piezas.flatMap(lados), [piezas]);
  const sugerencia = useMemo(() => punto?.lado && sugerirUnion(punto.lado, red), [punto, red]);
  const modificados = [...new Set(actual?.cambios.map(p => p.codigo))];

  useEffect(() => {
    const ventana = dialogo.current!;
    ventana.showModal();
    const controlador = new AbortController();
    obtener<Plano>(ruta, controlador.signal).then(plano => {
      if (controlador.signal.aborted) return;
      setBase(plano);
      elegir(plano.piezas.some(p => p.territorio === territorio) ? "p" + territorio : "");
    }).catch(e => { if (!controlador.signal.aborted) setError(mensajeErrorEdicion(e)); });
    return () => { controlador.abort(); ventana.close(); };
  }, [territorio]);

  useEffect(() => {
    if (!actual) return;
    const avisar = (e: BeforeUnloadEvent) => { e.preventDefault(); e.returnValue = true; };
    window.addEventListener("beforeunload", avisar);
    return () => window.removeEventListener("beforeunload", avisar);
  }, [actual]);

  function salir() {
    if (esperando) return;
    if (accion) confirmar(undefined);
    else if (modificados.length) confirmar("salir");
    else cerrar(false);
  }
  async function enviar(nuevos: Paso[], guardar = false) {
    if (!base || esperando) return;
    const pasos = [...(actual?.pasos ?? []), ...nuevos];
    if (pasos.length > 60) {
      setError("Guardá esta tanda de cambios antes de hacer más ajustes.");
      return;
    }
    esperar(true);
    setError("");
    confirmar(undefined);
    seleccionar(undefined);
    try {
      const r = await fetch(ruta, {
        method: "POST",
        headers: { "Content-Type": "application/json", "X-CSRFToken": leerTokenCsrf() },
        body: JSON.stringify({ revision: base.revision, pasos, confirmar: guardar }),
      });
      comprobarRespuestaEdicion(r);
      const respuesta = await r.json();
      if (!r.ok) throw Error(respuesta.detail || "No se pudo validar el ajuste. Revisá el borde.");
      if (guardar) cerrar(true);
      else setHistorial(prev => [...prev, {pasos, cambios: respuesta.cambios}]);
    } catch (e) {
      setError(mensajeErrorEdicion(e));
    } finally {
      esperar(false);
    }
  }
  return <dialog className="editor-limites" ref={dialogo} aria-label="Editar límites"
    onCancel={e => {e.preventDefault(); salir();}}>
    <div className="limites-interior">
      <header>
        <strong>Editar límites</strong>
        <select aria-label="Territorio o manzana" value={id} disabled={esperando || !!accion}
          onChange={e => {elegir(e.target.value); seleccionar(undefined); setError("");}}>
          <option value="">Ver todo el mapa</option>
          {territorios.map(t => <optgroup key={t.territorio} label={"Territorio " + t.codigo}>
            <option value={"p" + t.territorio}>{t.codigo} · Perímetro</option>
            {piezas.filter(p => p.territorio === t.territorio && p.letras.length)
              .map(p => <option key={p.id} value={p.id}>{nombre(p)}</option>)}
          </optgroup>)}
        </select>
        <label><input type="checkbox" checked={calles} onChange={e => mostrar(e.target.checked)} /> Calles</label>
        <label><input type="checkbox" checked={iman} onChange={e => activar(e.target.checked)} /> Ajustar a bordes</label>
        <button type="button" onClick={salir} disabled={esperando}>Cerrar</button>
      </header>
      <Lienzo {...{piezas, pieza, completo, red, punto, calles, iman, seleccionar, sugerencia}} bloqueado={esperando || !!accion}
        cambiar={p => {elegir(p); seleccionar(undefined); setError("");}}
        proponer={paso => void enviar([paso])} />
      <footer>
        {error && <div role="alert">{error}</div>}
        {accion ? <>
          <strong>{accion === "salir" ? "¿Descartar los cambios sin guardar?" :
            "¿Actualizar el mapa público de estos territorios? " + modificados.join(", ")}</strong>
          <button type="button" onClick={() => confirmar(undefined)}>Seguir editando</button>
          <button type="button" className="principal" onClick={() => accion === "salir" ? cerrar(false) : void enviar([], true)}>
            {accion === "salir" ? "Descartar" : "Confirmar cambios"}
          </button>
        </> : <>
          <div role="status">
            {esperando ? "Comprobando límites…" : !base ? (error ? "" : "Cargando mapa…") :
             !piezas.length ? "Todavía no hay límites dibujados." :
             !pieza ? "Elegí un territorio o una manzana en el mapa." :
             !pieza.editable ? "Límite calculado sin bordes viales completos. Solo consulta." :
             sugerencia ? "La línea verde muestra el borde al que podés unir este tramo." :
             punto?.lado ? "Arrastrá el + o insertá el punto aquí." :
             punto ? "Vértice seleccionado. Los bordes compartidos se mueven juntos." :
             "Arrastrá un punto, tocá un vértice para quitarlo o usá + para agregar otro. Acercá para ver más."}
            {modificados.length > 0 && <strong> Sin guardar · {modificados.join(", ")}</strong>}
          </div>
          {punto && !esperando && (punto.lado ? <>
            <button type="button" onClick={() => void enviar([{accion:"insertar", punto:punto.punto, destino:punto.punto}])}>Insertar punto</button>
            {sugerencia && <button type="button" onClick={() => void enviar(sugerencia.pasos)}>
              Unir con {nombre(sugerencia.vecino)} (hasta {Math.ceil(sugerencia.distancia)} m)
            </button>}
          </> : <button type="button" onClick={() => void enviar([{accion:"quitar", punto:punto.punto}])}>Quitar punto</button>)}
          <button type="button" disabled={!actual || esperando} onClick={() => {
            setHistorial(historial.slice(0,-1)); seleccionar(undefined); setError("");
          }}>Deshacer</button>
          <button className="principal" type="button" disabled={!modificados.length || esperando}
            onClick={() => confirmar("guardar")}>Guardar límites</button>
        </>}
      </footer>
    </div>
  </dialog>;
}

function Lienzo({ piezas, pieza, completo, red, punto, calles, iman, bloqueado, cambiar, proponer, seleccionar, sugerencia }: {
  sugerencia?: ReturnType<typeof sugerirUnion>;
  completo: boolean;
  piezas: Pieza[]; pieza?: Pieza; red: Lado[]; punto?: Eleccion; calles: boolean; iman: boolean;
  bloqueado: boolean; cambiar: (id: string) => void; proponer: (p: Paso) => void;
  seleccionar: (p?: Eleccion) => void;
}) {
  const ref = useRef<HTMLDivElement>(null);
  const mapa = useRef<L.Map | null>(null);
  const anterior = useRef<string | undefined>(undefined);
  const [escala, redibujar] = useState(0);
  const [fallo, aviso] = useState(false);
  const tramos = useMemo(() => !pieza ? [] : completo ? perimetro(red, pieza.territorio) : lados(pieza),
    [pieza, completo, red]);
  useEffect(() => {
    const m = L.map(ref.current!, {maxZoom:22, zoomSnap:.25, zoomAnimation:false});
    mapa.current = m;
    const resize = new ResizeObserver(() => m.invalidateSize());
    resize.observe(ref.current!);
    m.on("zoomend", () => redibujar(n => n+1));
    m.on("click", () => seleccionar(undefined));
    return () => {resize.disconnect(); m.remove(); mapa.current = null; anterior.current = undefined;};
  }, [seleccionar]);
  useEffect(() => {
    if (!calles || !mapa.current) return;
    aviso(false);
    const fondo = L.tileLayer(import.meta.env.VITE_MAP_TILES_URL || "https://tile.openstreetmap.org/{z}/{x}/{y}.png", {
      maxNativeZoom:19, maxZoom:22, referrerPolicy:"origin",
      attribution:import.meta.env.VITE_MAP_ATTRIBUTION || '&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a>',
    }).addTo(mapa.current);
    fondo.on("tileerror", () => { fondo.remove(); aviso(true); });
    return () => {fondo.remove();};
  }, [calles]);
  useEffect(() => {
    const m = mapa.current;
    if (!m || !piezas.length) return;
    const capa = L.featureGroup().addTo(m);
    const seleccion = L.latLngBounds([]);
    for (const p of piezas) {
      const activo = completo ? p.territorio === pieza?.territorio : p === pieza;
      const interno = activo && completo && p.letras.length > 0;
      const estilo = {fillColor:p.color, fillOpacity:activo ? .42 : .2, weight:activo && !interno ? 3 : 1.5,
        color:activo ? "#9a3702" : "#174562", smoothFactor:0, dashArray:interno ? "4 6" : undefined};
      const pol = L.geoJSON(p.geometria, {
        interactive:!bloqueado, bubblingMouseEvents:false,
        style:estilo,
      }).addTo(capa);
      const texto = document.createElement("span");
      texto.textContent = interno ? p.letras.join(", ") : nombre(p);
      pol.bindTooltip(texto, activo && p.letras.length
        ? {permanent:true, direction:"center", className:"limite-letra"}
        : {sticky:true});
      pol.on("click", () => cambiar(p.letras.length && p.territorio === pieza?.territorio ? p.id : "p" + p.territorio));
      if (activo) seleccion.extend(pol.getBounds());
    }
    if (completo) L.polyline(tramos.map(l => [latlng(l.a),latlng(l.b)]), {
      color:"#9a3702",weight:4,interactive:false,
    }).addTo(capa);
    const id = completo ? "p" + pieza?.territorio : pieza?.id ?? "";
    if (anterior.current !== id) {
      anterior.current = id;
      m.fitBounds(seleccion.isValid() ? seleccion : capa.getBounds(), {padding:[36,36], maxZoom:19, animate:false});
    }
    return () => {capa.remove();};
  }, [piezas, pieza, completo, tramos, bloqueado, cambiar]);

  useEffect(() => {
    const m = mapa.current;
    if (!m || !pieza?.editable || bloqueado) return;
    const grupo = L.layerGroup().addTo(m);
    const ocupados: L.Point[] = [];
    const guias = L.polyline([], {color:"#9a3702",weight:4, dashArray:"7 5",interactive:false}).addTo(grupo);
    const otros = red.filter(l => completo ? l.pieza.territorio !== pieza.territorio : l.pieza !== pieza);
    if (sugerencia && punto?.lado) {
      const extremos = [punto.lado.a, punto.lado.b].map(p =>
        latlng(sugerencia.pasos.find(paso => igual(paso.punto, p))?.destino ?? p));
      L.polyline(extremos, {color:"#00633e", weight:6, dashArray:"9 4", interactive:false}).addTo(grupo);
    }
    function marcador(pos: Position, a: Position, b: Position, lado?: Lado) {
      if (!m) return;
      const centro = latlng(pos);
      const pixel = m.latLngToLayerPoint(centro);
      const activo = punto && igual(punto.punto,pos);
      if (!activo && ocupados.some(otro => otro.distanceTo(pixel) < 23)) return;
      ocupados.push(pixel);
      const titulo = lado ? "Agregar vértice" : "Mover o quitar vértice";
      const icon = L.divIcon({ className:"limite-punto" + (lado ? " intermedio" : "") + (activo ? " elegido" : ""),
        iconSize:[28,28], html:lado ? "<span>+</span>" : "<span></span>" });
      const pin = L.marker(centro,{icon,title:titulo,draggable:true,autoPan:true,riseOnHover:true}).addTo(grupo);
      const elegir = () => seleccionar({punto:pos, lado});
      pin.getElement()?.setAttribute("aria-label", titulo);
      pin.on("click", elegir);
      pin.on("keydown", e => {
        const key = (e as L.LeafletKeyboardEvent).originalEvent.key;
        if (key === "Enter" || key === " ") elegir();
      });
      function destino() {
        const ll = pin.getLatLng();
        const p = [ll.lng,ll.lat];
        const radio = Math.min(12, m!.distance(ll, m!.layerPointToLatLng(m!.latLngToLayerPoint(ll).add([14,0]))));
        return iman ? ajustar(p, pos, otros, radio) : p;
      }
      pin.on("drag", () => {
        const d = destino();
        guias.setLatLngs([latlng(a),latlng(d),latlng(b)]);
        pin.getElement()?.classList.toggle("imantado", !latlng(d).equals(pin.getLatLng()));
      });
      pin.on("dragend", () => {
        const d = destino();
        guias.setLatLngs([]);
        if (!igual(pos,d)) proponer({accion:lado ? "insertar" : "mover", punto:pos, destino:d});
      });
    }
    const vertices = new Map<string,Position[]>();
    for (const {a,b} of tramos) {
      for (const [p,q] of [[a,b],[b,a]]) {
        const clave = p.join(",");
        if (!vertices.has(clave)) vertices.set(clave, [p]);
        vertices.get(clave)!.push(q);
      }
    }
    for (const [p,a,b] of vertices.values()) marcador(p,a,b ?? p);
    for (const lado of tramos) marcador(medio(lado.a,lado.b), lado.a,lado.b,lado);
    return () => {grupo.remove();};
  }, [pieza, completo, tramos, red, escala, punto, iman, bloqueado, proponer, seleccionar, sugerencia]);
  return <div className="limites-mapa">
    <div ref={ref} aria-label="Mapa de edición de límites" />
    {fallo && calles && <small>Fondo de calles no disponible</small>}
  </div>;
}
