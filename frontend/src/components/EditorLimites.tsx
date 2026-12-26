import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import * as L from "leaflet";
import type { MultiPolygon, Position } from "geojson";
import { obtener } from "../lib/cartelera";
import { comprobarRespuestaEdicion, leerTokenCsrf, mensajeErrorEdicion } from "../lib/api";
import { ajustar, aplicarPaso, igual, impedimento, lados, medio, perimetro, redEdicion, sugerirUnion } from "../lib/limites";
import type { Lado, Paso, Pieza } from "../lib/limites";
import { HerramientasMapa, herramientas, iniciar, marcar, porTerritorio, trazando, esEtiquetado, trazar, deshacerTrazo } from "./HerramientasMapa";
import type { OperacionMapa, TareaMapa } from "./HerramientasMapa";
import "../styles/editor-limites.css";

const ruta = "/api/editores/limites/";
type Plano = { revision: string; piezas: Pieza[]; alta_manzana:boolean; alta_territorio:boolean };
type Borrador = { pasos: (Paso | OperacionMapa)[]; piezas: Pieza[] };
type Eleccion = { punto: Position; lado?: Lado };
type Conflicto = { piezas: string[]; zona: MultiPolygon; recorte?: Position[]; acercar?: boolean };
type Herramienta = TareaMapa["accion"];
const grupos: Record<string, Herramienta[]> = {
  Manzanas: ["dibujar","renombrar_manzana","intercambiar_etiquetas","renumerar_manzanas","trasladar","dividir","fusionar_manzanas"],
  Territorios: ["crear_territorio","editar_territorio","fusionar_territorios"],
  Bajas: ["baja_manzana","baja_territorio"],
};
const atajos: Partial<Record<Herramienta,string>> = {
  renombrar_manzana:"Renombrar", trasladar:"Trasladar", dividir:"Dividir",
  editar_territorio:"Número y color", renumerar_manzanas:"Renumerar",
};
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
  const pie = useRef<HTMLElement>(null);
  const [base, setBase] = useState<Plano>();
  const [historial, setHistorial] = useState<Borrador[]>([]);
  const [indice, setIndice] = useState(0);
  const [revision, setRevision] = useState<Pieza[]>();
  const [tarea, setTarea] = useState<TareaMapa>();
  const tareaInicial = useRef<TareaMapa | undefined>(undefined);
  const [avisos, avisar] = useState<string[]>([]);
  const [borrando, borrar] = useState(false);
  const [quitado, indicarBorrado] = useState(false);
  const [id, elegir] = useState("");
  const [punto, seleccionar] = useState<Eleccion>();
  const [accion, confirmar] = useState<"guardar" | "salir">();
  const [esperando, esperar] = useState(false);
  const [error, mensaje] = useState("");
  const [conflicto, marcarConflicto] = useState<Conflicto>();
  const setError = useCallback((texto:string, zona?:Conflicto) => {
    mensaje(texto);
    marcarConflicto(zona);
  }, []);
  const tareaActual = useCallback((t?:TareaMapa) => {
    setTarea(t);
    setError("");
  }, [setError]);
  const [iman, activar] = useState(true);
  const [calles, mostrar] = useState(true);
  useEffect(() => {
    if (pie.current && (accion || error)) pie.current.scrollTop = 0;
  }, [accion, error]);
  const actual = historial[indice-1];
  const piezas = useMemo(() => revision ?? actual?.piezas ?? base?.piezas ?? [], [revision, actual, base]);
  const territorios = useMemo(() => [...new Map(piezas.map(p => [p.territorio,p])).values()], [piezas]);
  const completo = id.startsWith("p");
  const pieza = piezas.find(p => completo ? "p" + p.territorio === id : p.id === id);
  const manzana = !completo && !!pieza?.letras.length;
  const malla = useMemo(() => redEdicion(piezas), [piezas]);
  const {red} = malla;
  const sugerencia = useMemo(() => punto?.lado && sugerirUnion(punto.lado, red), [punto, red]);
  const motivo = punto && !punto.lado && impedimento(punto.punto, malla);
  const modificados = useMemo(() => {
    if (!base || !actual) return [];
    const original = new Map(base.piezas.map(p => [p.id,p]));
    const cambios = new Set<string>();
    for (const p of piezas) {
      const antes = original.get(p.id);
      if (p !== antes && JSON.stringify(p) !== JSON.stringify(antes)) {
        if (antes) cambios.add(antes.codigo);
        cambios.add(p.codigo);
      }
      original.delete(p.id);
    }
    for (const p of original.values()) cambios.add(p.codigo);
    return [...cambios];
  }, [base, actual, piezas]);

  useEffect(() => {
    const ventana = dialogo.current!;
    ventana.showModal();
    const controlador = new AbortController();
    obtener<Plano>(ruta, controlador.signal).then(plano => {
      if (controlador.signal.aborted) return;
      setBase({...plano, piezas: plano.piezas.slice().sort((a,b) => nombre(a).localeCompare(nombre(b), "es", {numeric:true}))});
      elegir(plano.piezas.some(p => p.territorio === territorio) ? "p" + territorio : "");
    }).catch(e => { if (!controlador.signal.aborted) setError(mensajeErrorEdicion(e)); });
    return () => { controlador.abort(); ventana.close(); };
  }, [territorio]);

  const tareaModificada = !!tarea && tarea !== tareaInicial.current;
  useEffect(() => {
    if (!modificados.length && !tareaModificada) return;
    const avisar = (e: BeforeUnloadEvent) => { e.preventDefault(); e.returnValue = true; };
    window.addEventListener("beforeunload", avisar);
    return () => window.removeEventListener("beforeunload", avisar);
  }, [modificados,tareaModificada]);

  const cambiar = useCallback((destino: string) => {
    elegir(destino);
    seleccionar(undefined);
    borrar(false);
    indicarBorrado(false);
    setError("");
  }, [setError]);

  const disponibles = (tipo:Herramienta) => {
    if (tipo === "dibujar" || tipo === "dividir") return base?.alta_manzana;
    if (tipo === "crear_territorio") return base?.alta_territorio;
    return true;
  };
  function empezar(tipo:Herramienta) {
    cambiar(id);
    const usarSeleccion = pieza?.editable && (!completo || porTerritorio(tipo) || tipo === "dibujar");
    tareaInicial.current = iniciar(tipo, usarSeleccion ? pieza : undefined);
    tareaActual(tareaInicial.current);
  }
  const rapidas:Herramienta[] = !pieza ? ["dibujar", "crear_territorio"] :
    !pieza.editable ? [] : manzana ? ["renombrar_manzana","trasladar","dividir"] :
    pieza.letras.length ? ["dibujar","renumerar_manzanas","editar_territorio"] : ["editar_territorio"];
  const sinAcciones = !base || esperando || (actual?.pasos.length ?? 0) >= 60;

  const proponer = useCallback((...nuevos: Paso[]) => {
    const pasos = [...(modificados.length ? actual.pasos : []), ...nuevos];
    if (pasos.length > 60) {
      setError("Llegaste al máximo de 60 ajustes. Guardá los cambios para continuar.");
      return false;
    }
    try {
      const editadas = nuevos.reduce((prev, paso, i) => aplicarPaso(prev, paso, i ? undefined : malla), piezas);
      setHistorial(prev => [...prev.slice(0, indice), {pasos, piezas:editadas}]);
      setIndice(indice+1);
      indicarBorrado(nuevos.at(-1)?.accion === "quitar");
      seleccionar(undefined);
      setError("");
      return true;
    } catch (e) {
      setError(mensajeErrorEdicion(e));
      return false;
    }
  }, [actual, indice, malla, modificados, piezas]);

  function recorrer(n: number) {
    if (n < 0 || n > historial.length || esperando || accion) return;
    setIndice(n);
    indicarBorrado(false);
    seleccionar(undefined);
    setError("");
  }
  function continuar() {
    setRevision(undefined);
    confirmar(undefined);
  }
  function verCruce() {
    if (!conflicto) return;
    if (!tarea) {
      const afectada = conflicto.piezas.find(k => piezas.some(p => p.id === k && p.editable));
      if (afectada) elegir(afectada.replace(/^t/, "p"));
      seleccionar(undefined);
      borrar(false);
    }
    marcarConflicto({...conflicto, acercar:true});
  }

  function salir() {
    if (esperando) return;
    if (accion) continuar();
    else if (modificados.length || tareaModificada) confirmar("salir");
    else cerrar(false);
  }
  function volver() {
    if (esperando) return;
    if (accion) continuar();
    else if (tarea && !tareaModificada) tareaActual(undefined);
    else if (punto) seleccionar(undefined);
    else if (borrando) borrar(false);
    else salir();
  }
  async function enviar(guardar = false, operacion?: OperacionMapa) {
    if (!base || esperando) return;
    const pasos = operacion ? [...(actual?.pasos ?? []), operacion] : actual.pasos;
    if (pasos.length > 60) return setError("Guardá los 60 ajustes antes de continuar.");
    esperar(true);
    setError("");
    seleccionar(undefined);
    try {
      const r = await fetch(ruta, {
        method: "POST",
        headers: { "Content-Type": "application/json", "X-CSRFToken": leerTokenCsrf() },
        body: JSON.stringify({ revision: base.revision, pasos, confirmar: guardar }),
      });
      comprobarRespuestaEdicion(r);
      const respuesta = await r.json();
      if (r.status === 400 && respuesta.conflicto) {
        continuar();
        setError(respuesta.detail, respuesta.conflicto);
        return;
      }
      if (!r.ok) throw Error(respuesta.detail || "Revisá la selección, las letras y los puntos del dibujo.");
      if (guardar) cerrar(true);
      else if (operacion) {
        setHistorial(prev => [...prev.slice(0, indice), {pasos, piezas:respuesta.piezas}]);
        setIndice(indice+1);
        tareaActual(undefined);
        avisar(respuesta.avisos ?? []);
        if (operacion.accion === "dibujar" || operacion.accion === "dividir") cambiar("n" + pasos.length);
        else if (operacion.accion === "renombrar_manzana") {
          const renombrada = respuesta.piezas.find((p:Pieza) => p.puntos?.includes(operacion.puntos![0]));
          cambiar(renombrada?.id ?? "");
        }
        else if (esEtiquetado(operacion.accion)) cambiar("p" + operacion.territorio);
        else if (!respuesta.piezas.some((p:Pieza) => p.id === id || "p"+p.territorio === id)) cambiar("");
      }
      else {
        setRevision(respuesta.piezas);
        avisar(respuesta.avisos ?? []);
        confirmar("guardar");
      }
    } catch (e) {
      continuar();
      setError(mensajeErrorEdicion(e));
    } finally {
      esperar(false);
    }
  }
  // Leaflet retira del DOM el marcador que tenía el foco al reconstruir la capa.
  useEffect(() => {
    function atajo(e: KeyboardEvent) {
      if (!dialogo.current?.open || esperando || accion || e.defaultPrevented ||
          e.target instanceof HTMLSelectElement || e.target instanceof HTMLInputElement) return;
      if (tarea) {
        if ((e.ctrlKey || e.metaKey) && !e.shiftKey && e.key.toLowerCase() === "z" && tarea.anteriores?.length) {
          e.preventDefault();
          tareaActual(deshacerTrazo(tarea));
        }
        return;
      }
      if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === "z") {
        e.preventDefault();
        recorrer(indice + (e.shiftKey ? 1 : -1));
      } else if (e.key === "Delete" && !e.repeat && punto && !punto.lado) {
        e.preventDefault();
        proponer({accion:"quitar", punto:punto.punto});
      }
    }
    window.addEventListener("keydown", atajo);
    return () => window.removeEventListener("keydown", atajo);
  });
  return <dialog className="editor-limites" ref={dialogo} aria-label="Editar límites"
    onCancel={e => {e.preventDefault(); volver();}}>
    <div className="limites-interior">
      <header>
        <strong>{accion === "guardar" ? "Revisar cambios" : tarea ? herramientas[tarea.accion] : "Editar límites"}</strong>
        {!tarea && !accion && <select aria-label="Territorio o manzana" value={pieza ? id : ""} disabled={esperando}
          onChange={e => cambiar(e.target.value)}>
          <option value="">Ver todo el mapa</option>
          {territorios.map(t => <optgroup key={t.territorio} label={"Territorio " + t.codigo}>
            <option value={"p" + t.territorio}>Territorio {t.codigo} · Perímetro</option>
            {piezas.filter(p => p.territorio === t.territorio && p.letras.length)
              .map(p => <option key={p.id} value={p.id}>Territorio {p.codigo} · Manzana {p.letras.join(", ")}</option>)}
          </optgroup>)}
        </select>}
        {pieza && !tarea && !accion && <button type="button" disabled={esperando} onClick={() => cambiar("")}>Ver todo</button>}
        <div className="opciones-limites">
          <label><input type="checkbox" checked={calles} onChange={e => mostrar(e.target.checked)} /> Calles</label>
          {!accion && (!tarea || trazando(tarea)) &&
            <label><input type="checkbox" checked={iman} onChange={e => activar(e.target.checked)} /> Ajustar a bordes</label>}
        </div>
        {!accion && <button type="button" onClick={salir} disabled={esperando}>Cerrar</button>}
        {!tarea && !accion && <div className="acciones-mapa" data-manzana={manzana && pieza?.editable && !borrando}>
          {!borrando && <>
            {rapidas.filter(disponibles).map(tipo => <button key={tipo} type="button" disabled={sinAcciones}
              onClick={() => empezar(tipo)}>{atajos[tipo]
                ? <><span className="accion-larga">{herramientas[tipo]}</span><span className="accion-corta">{atajos[tipo]}</span></>
                : herramientas[tipo]}</button>)}
            {manzana && pieza && <button type="button" disabled={esperando} onClick={() => cambiar("p"+pieza.territorio)}>Ver perímetro</button>}
          </>}
          {pieza?.editable && <button type="button" className="modo-borrar" aria-pressed={borrando} disabled={esperando}
            onClick={() => {borrar(!borrando); seleccionar(undefined); indicarBorrado(false); setError("");}}>
            {borrando ? "Terminar de borrar" : "Borrar puntos"}
          </button>}
          {!borrando && <select aria-label="Herramientas del mapa" disabled={sinAcciones}
            value="" onChange={e => empezar(e.target.value as Herramienta)}>
            <option disabled value="">Más acciones…</option>
            {Object.entries(grupos).map(([grupo,tipos]) =>
              <optgroup key={grupo} label={grupo}>{tipos.filter(disponibles).map(tipo =>
                <option value={tipo} key={tipo}>{herramientas[tipo]}</option>)}</optgroup>)}
          </select>}
        </div>}
      </header>
      <Lienzo {...{piezas, pieza, completo, malla, punto, calles, iman, seleccionar, sugerencia, borrando, cambiar, proponer, tarea, tareaActual, conflicto}}
        bloqueado={esperando || !!accion} />
      <footer ref={pie}>
        {error && !accion && <div className="error-limites" data-cruce-dibujo={!!conflicto && tarea?.accion === "dibujar"}>
          <div role="alert">{error}
            {conflicto && <span>{tarea?.accion === "dibujar"
              ? conflicto.recorte ? "Podés quitar la zona roja del dibujo nuevo o mover los puntos a mano." :
                "Arrastrá los puntos del dibujo para dejar libre la zona marcada."
              : tarea ? "Revisá la zona marcada antes de aplicar el cambio."
              : "Corregí el borde marcado o usá Deshacer. Tus cambios siguen en el editor."}</span>}
          </div>
          {conflicto && <button type="button" onClick={verCruce}>Ver cruce</button>}
          {conflicto?.recorte && tarea?.accion === "dibujar" &&
            <button type="button" className="principal" onClick={() => tareaActual(trazar(tarea, conflicto.recorte!, true))}>
              Recortar zona roja
            </button>}
        </div>}
        {accion === "guardar" && avisos.length > 0 && <ul className="avisos-mapa">
          {avisos.map((aviso,i) => <li key={i}>{aviso}</li>)}
        </ul>}
        {accion ? <>
          <strong>{accion === "salir" ? "¿Descartar los cambios sin guardar?" :
            "¿Actualizar el mapa público de estos territorios? " + modificados.join(", ")}</strong>
          <button type="button" disabled={esperando} onClick={continuar}>Seguir editando</button>
          <button type="button" className="principal" disabled={esperando} onClick={() => accion === "salir" ? cerrar(false) : void enviar(true)}>
            {esperando ? "Guardando…" : accion === "salir" ? "Descartar" : "Confirmar cambios"}
          </button>
        </> : tarea ? (esperando ? <div role="status">Comprobando el cambio…</div> :
          <HerramientasMapa t={tarea} piezas={piezas} territorios={territorios} alta={!!base?.alta_territorio}
            cambiar={tareaActual} cancelar={() => tareaActual(undefined)}
            aplicar={op => void enviar(false, op)} />) : <>
          <div role="status">
            {esperando ? "Comprobando límites…" : !base ? (error ? "" : "Cargando mapa…") :
             !piezas.length ? "Todavía no hay límites dibujados." :
             conflicto ? "" :
             !pieza ? "Tocá una manzana en el mapa o elegila en la lista de arriba." :
             !pieza.editable ? "Límite calculado sin bordes viales completos. Solo consulta." :
             quitado && !punto && !error ? "Punto quitado. Si ves un número, acercá para separar los puntos." :
             borrando ? (error ? "" : "Tocá los puntos rojos para quitarlos. Los cuadrados se conservan.") :
             motivo ? motivo :
             sugerencia ? "La línea verde muestra el borde al que podés unir este tramo." :
             punto?.lado ? "Arrastrá el + o insertá el punto aquí." :
             punto ? "Arrastrá para mover o pulsá Supr para quitar. Los bordes compartidos se mueven juntos." :
             "Arrastrá los puntos para mover el borde. Usá + para agregar uno."}
            {modificados.length > 0 && <strong> Sin guardar · {actual.pasos.length}/60 · {modificados.join(", ")}</strong>}
          </div>
          {punto && !esperando && (punto.lado ? <>
            <button type="button" onClick={() => proponer({accion:"insertar", punto:punto.punto, destino:punto.punto})}>Insertar punto</button>
            {sugerencia && <button type="button" onClick={() => proponer(...sugerencia.pasos)}>
              Unir con {nombre(sugerencia.vecino)} (hasta {Math.ceil(sugerencia.distancia)} m)
            </button>}
          </> : <button type="button" disabled={!!motivo} onClick={() => proponer({accion:"quitar", punto:punto.punto})}>Quitar punto</button>)}
          <button type="button" disabled={!actual || esperando} onClick={() => recorrer(indice-1)}>Deshacer</button>
          <button type="button" disabled={indice === historial.length || esperando} onClick={() => recorrer(indice+1)}>Rehacer</button>
          <button className="principal" type="button" disabled={!modificados.length || esperando}
            onClick={() => void enviar()}>Guardar límites</button>
        </>}
      </footer>
    </div>
  </dialog>;
}

function Lienzo({ piezas, pieza, completo, malla, punto, calles, iman, bloqueado, borrando, cambiar, proponer, seleccionar, sugerencia, tarea, tareaActual, conflicto }: {
  conflicto?: Conflicto;
  tarea?: TareaMapa; tareaActual:(t:TareaMapa)=>void;
  sugerencia?: ReturnType<typeof sugerirUnion>;
  completo: boolean;
  piezas: Pieza[]; pieza?: Pieza; malla: ReturnType<typeof redEdicion>; punto?: Eleccion; calles: boolean; iman: boolean;
  bloqueado: boolean; borrando: boolean; cambiar: (id: string) => void; proponer: (p: Paso) => boolean;
  seleccionar: (p?: Eleccion) => void;
}) {
  const ref = useRef<HTMLDivElement>(null);
  const {red} = malla;
  const mapa = useRef<L.Map | null>(null);
  const anterior = useRef<string | undefined>(undefined);
  const [escala, redibujar] = useState(0);
  const [ancho, encuadrar] = useState(0);
  const [fallo, aviso] = useState(false);
  const tramos = useMemo(() => !pieza ? [] : completo ? perimetro(red, pieza.territorio) : lados(pieza),
    [pieza, completo, red]);
  useEffect(() => {
    const m = L.map(ref.current!, {maxZoom:22, zoomSnap:.25, zoomAnimation:false, center:[0,0], zoom:2});
    mapa.current = m;
    const avisos = m.createPane("cruces");
    avisos.style.zIndex = "460";
    avisos.style.pointerEvents = "none";
    const resize = new ResizeObserver(([entrada]) => {
      m.invalidateSize({animate:false});
      encuadrar(Math.round(entrada.contentRect.width));
    });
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
      const representante = tarea?.accion === "fusionar_territorios" ? piezas.find(q => q.territorio === p.territorio)! : p;
      const etiquetando = tarea && esEtiquetado(tarea.accion);
      const activo = tarea ? tarea.ids.includes(representante.id) ||
        (etiquetando && p.puntos?.some(pk => tarea.puntos?.includes(pk))) ||
        (porTerritorio(tarea.accion) && tarea.territorio === p.territorio)
        : completo ? p.territorio === pieza?.territorio : p === pieza;
      const interno = !tarea && activo && completo && p.letras.length > 0;
      const estilo = {fillColor:p.color, fillOpacity:activo ? .42 : .2, weight:activo && !interno ? 3 : 1.5,
        color:activo ? "#9a3702" : "#174562", smoothFactor:0, dashArray:interno ? "4 6" : undefined};
      const pol = L.geoJSON(p.geometria, {
        interactive:!bloqueado && !borrando && !(tarea && trazando(tarea)), bubblingMouseEvents:false,
        style:estilo,
      }).addTo(capa);
      const texto = document.createElement("span");
      texto.textContent = interno ? p.letras.join(", ") : nombre(p);
      pol.bindTooltip(texto, (activo || (etiquetando && p.territorio === tarea.territorio)) && p.letras.length
        ? {permanent:true, direction:"center", className:"limite-letra"}
        : {sticky:true});
      pol.on("click", () => {
        if (tarea) tareaActual(marcar(tarea, representante));
        else cambiar(p.letras.length ? p.id : "p" + p.territorio);
      });
      if (activo) seleccion.extend(pol.getBounds());
    }
    if (!tarea && completo) L.polyline(tramos.map(l => [latlng(l.a),latlng(l.b)]), {
      color:"#9a3702",weight:4,interactive:false,
    }).addTo(capa);
    const id = ancho + "/" + (completo ? "p" + pieza?.territorio : pieza?.id ?? "");
    if (!tarea && anterior.current !== id) {
      anterior.current = id;
      // Dejar libres los vértices de la izquierda junto a los botones de zoom.
      m.fitBounds(seleccion.isValid() ? seleccion : capa.getBounds(), {
        paddingTopLeft:[62,36], paddingBottomRight:[32,36], maxZoom:19, animate:false,
      });
    }
    return () => {capa.remove();};
  }, [piezas, pieza, completo, tramos, bloqueado, borrando, cambiar, tarea, tareaActual, ancho]);

  useEffect(() => {
    const m = mapa.current;
    if (!m || !conflicto) return;
    const zonas = conflicto.zona.coordinates.map(pol => pol.map(aro => aro.map(latlng)));
    const capa = L.polygon(zonas, {
      pane:"cruces", interactive:false, smoothFactor:0, color:"#b40028",
      weight:4, fillColor:"#ff234c", fillOpacity:.5, dashArray:"7 4", className:"limites-cruce",
    }).addTo(m);
    if (conflicto.acercar && capa.getBounds().isValid()) {
      m.fitBounds(capa.getBounds(), {padding:[48,48], maxZoom:20, animate:false});
    }
    return () => {capa.remove();};
  }, [conflicto]);

  useEffect(() => {
    const m = mapa.current;
    if (!m || !tarea || !trazando(tarea) || bloqueado) return;
    const capa = L.layerGroup().addTo(m);
    const dibujo = tarea.accion === "dibujar";
    const estilo = {color:"#aa3700", weight:3, interactive:false};
    const puntos = tarea.trazo.map(latlng);
    const dibujoActual = (dibujo && puntos.length >= 3 ? L.polygon(puntos, estilo) : L.polyline(puntos, estilo)).addTo(capa);
    const posicion = (ll:L.LatLng) => {
      const radio = Math.min(12, m.distance(ll, m.layerPointToLatLng(m.latLngToLayerPoint(ll).add([14,0]))));
      const pos = [ll.lng,ll.lat];
      return iman ? ajustar(pos, [], red, radio) : pos;
    };
    puntos.forEach((centro, i) => {
      const icon = L.divIcon({className:"limite-punto trazo", iconSize:[28,28], html:"<span></span>"});
      const pin = L.marker(centro,{icon, title:"Mover punto "+(i+1), draggable:true, autoPan:true}).addTo(capa);
      const actualizar = (ll:L.LatLng) => dibujoActual.setLatLngs(puntos.map((q,j) => j === i ? ll : q));
      pin.on("drag", () => actualizar(latlng(posicion(pin.getLatLng()))));
      pin.on("dragend", () => {
        const p = posicion(pin.getLatLng());
        if (tarea.trazo.some(q => igual(p,q))) {
          pin.setLatLng(centro);
          actualizar(centro);
          return;
        }
        tareaActual(trazar(tarea, tarea.trazo.map((q,j) => i === j ? p : q)));
      });
    });
    function agregar(e:L.LeafletMouseEvent) {
      if (!dibujo && puntos.length >= 2) return;
      const p = posicion(e.latlng);
      if (!tarea!.trazo.some(q => igual(p,q))) tareaActual(trazar(tarea!, [...tarea!.trazo,p]));
    }
    m.doubleClickZoom.disable();
    m.on("click", agregar);
    return () => {m.off("click", agregar); m.doubleClickZoom.enable(); capa.remove();};
  }, [tarea, tareaActual, iman, red, bloqueado]);

  useEffect(() => {
    const m = mapa.current;
    if (!m || !pieza?.editable || bloqueado || tarea) return;
    const grupo = L.layerGroup().addTo(m);
    const ocupados: {pixel: L.Point; pin: L.Marker; cantidad: number}[] = [];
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
      const cercano = ocupados.find(otro => otro.pixel.distanceTo(pixel) < 23);
      if (!activo && cercano) {
        // Eliminar un vértice puede dejar visible otro que antes quedaba detrás.
        const el = cercano.pin.getElement();
        if (!lado && el) {
          cercano.cantidad++;
          el.dataset.cantidad = String(cercano.cantidad);
          el.title = cercano.pin.options.title + " · " + cercano.cantidad + " puntos cercanos. Acercá para separarlos.";
          el.setAttribute("aria-label", el.title);
        }
        return;
      }
      const protegido = borrando && impedimento(pos, malla);
      const titulo = lado ? "Agregar vértice" : protegido || (borrando ? "Quitar vértice" : "Mover o quitar vértice");
      const clase = lado ? " intermedio" : protegido ? " protegido" : borrando ? " borrar" : "";
      const icon = L.divIcon({ className:"limite-punto" + clase + (activo ? " elegido" : ""),
        iconSize:[28,28], html:lado ? "<span>+</span>" : borrando && !protegido ? "<span>−</span>" : "<span></span>" });
      const pin = L.marker(centro,{icon,title:titulo,draggable:!borrando,autoPan:true,riseOnHover:true}).addTo(grupo);
      ocupados.push({pixel, pin, cantidad:1});
      if (activo) pin.getElement()?.focus({preventScroll:true});
      const elegir = () => {
        if (borrando) proponer({accion:"quitar", punto:pos});
        else seleccionar({punto:pos, lado});
      };
      pin.getElement()?.setAttribute("aria-label", titulo);
      pin.on("click", elegir);
      pin.on("keydown", e => {
        const evento = (e as L.LeafletKeyboardEvent).originalEvent;
        if (evento.key === "Delete" && !lado) {
          L.DomEvent.stop(evento);
          if (!evento.repeat) proponer({accion:"quitar", punto:pos});
        } else if (evento.key === "Enter" || evento.key === " ") {
          L.DomEvent.stop(evento);
          elegir();
        }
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
        if (igual(pos,d) || !proponer({accion:lado ? "insertar" : "mover", punto:pos, destino:d})) {
          pin.setLatLng(centro);
          pin.getElement()?.classList.remove("imantado");
        }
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
    if (!borrando) for (const lado of tramos) marcador(medio(lado.a,lado.b), lado.a,lado.b,lado);
    return () => {grupo.remove();};
  }, [pieza, completo, tramos, red, malla, escala, punto, iman, bloqueado, borrando, proponer, seleccionar, sugerencia, tarea]);
  return <div className="limites-mapa">
    <div ref={ref} aria-label="Mapa de edición de límites" />
    {fallo && calles && <small>Fondo de calles no disponible</small>}
  </div>;
}
