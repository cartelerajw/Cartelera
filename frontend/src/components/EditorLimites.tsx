import { useCallback, useEffect, useMemo, useRef, useState, type ReactNode } from "react";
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
type Plano = { revision: string; piezas: Pieza[]; alta_manzana:boolean; alta_territorio:boolean;
  tolerancia_metros?: number; pasos_normales?: number; max_pasos?: number };
type Operacion = OperacionMapa | { accion:"simplificar"; objetivo:string } | { accion:"simplificar_varias"; objetivos:string[] };
type Borrador = { pasos: (Paso | Operacion)[]; piezas: Pieza[]; puntosAntes?: number; resumen?: string };
type Eleccion = { punto: Position; lado?: Lado };
type Lote = { perimetros: boolean; ids: string[] };
type Conflicto = { piezas: string[]; zona: MultiPolygon; recorte?: Position[]; acercar?: boolean; ajuste_opcional_cm?: number };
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
const orden = new Intl.Collator("es", {numeric:true});
const ordenar = (piezas:Pieza[]) => piezas.slice().sort((a,b) => orden.compare(nombre(a), nombre(b)));
const claveLote = (lote:Lote, p:Pieza) => lote.perimetros ? "p"+p.territorio : p.id;

function contarPuntos(red:Lado[], pieza:Pieza, completo:boolean) {
  const tramos = completo ? perimetro(red, pieza.territorio) : lados(pieza);
  return new Set(tramos.flatMap(l => [l.a.join(","), l.b.join(",")])).size;
}

export function EditorLimites({ territorio, onGuardado, children }: { territorio?: number; onGuardado?: () => void; children?: ReactNode }) {
  const [abierto, abrir] = useState(false);
  return <>
    <button type="button" className={children ? "acceso-tarea" : "boton secundario abrir-limites"}
      onClick={() => abrir(true)}>{children ?? "Editar límites"}</button>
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
  const [revision, setRevision] = useState<{piezas:Pieza[]; ampliada:boolean}>();
  const [tarea, setTarea] = useState<TareaMapa>();
  const [serie, setSerie] = useState<number[]>([]);
  const tareaInicial = useRef<TareaMapa | undefined>(undefined);
  const [avisos, avisar] = useState<string[]>([]);
  const [borrando, borrar] = useState(false);
  const [quitado, indicarBorrado] = useState(false);
  const [id, elegir] = useState("");
  const [encuadre, centrar] = useState(0);
  const [lote, setLote] = useState<Lote>();
  const [guardado, setGuardado] = useState(false);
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
  const piezas = useMemo(() => revision?.piezas ?? actual?.piezas ?? base?.piezas ?? [], [revision, actual, base]);
  const ordenadas = useMemo(() => ordenar(piezas), [piezas]);
  const territorios = useMemo(() => [...new Map(ordenadas.map(p => [p.territorio,p])).values()], [ordenadas]);
  const completo = id.startsWith("p");
  const recorrido = useMemo(() => completo ? territorios.filter(p => p.editable).map(p => "p"+p.territorio)
    : ordenadas.filter(p => p.editable && p.letras.length).map(p => p.id), [completo, territorios, ordenadas]);
  const posicion = recorrido.indexOf(id);
  const pieza = piezas.find(p => completo ? "p" + p.territorio === id : p.id === id);
  const manzana = !completo && !!pieza?.letras.length;
  const malla = useMemo(() => redEdicion(piezas), [piezas]);
  const {red} = malla;
  const totalPuntos = useMemo(() => pieza ? contarPuntos(red, pieza, completo) : 0, [red, pieza, completo]);
  const ultimo = actual?.pasos.at(-1);
  const simplificado = ultimo?.accion === "simplificar" && ultimo.objetivo === id;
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
      setBase(plano);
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

  const cambiar = useCallback((destino: string, opciones: { mantenerVista?:boolean; seguirBorrando?:boolean } = {}) => {
    elegir(destino);
    if (!opciones.mantenerVista) centrar(n => n+1);
    seleccionar(undefined);
    if (!opciones.seguirBorrando) borrar(false);
    indicarBorrado(false);
    setError("");
  }, [setError]);

  const tocar = useCallback((p:Pieza) => {
    if (lote) {
      if (!p.editable || (!lote.perimetros && !p.letras.length)) {
        setError("Elegí un límite editable del tipo seleccionado.");
        return;
      }
      const clave = claveLote(lote,p);
      const ids = lote.ids.includes(clave) ? lote.ids.filter(k => k !== clave) : [...lote.ids,clave];
      if (ids.length > 500) return setError("Aplicá esta selección antes de agregar más zonas.");
      setLote({...lote, ids});
      setError("");
      return;
    }
    // Al recorrer perímetros, tocar otra zona elige el territorio entero.
    // Tocar dentro del territorio activo permite bajar al detalle de su manzana.
    const perimetro = !p.letras.length || (completo && p.territorio !== pieza?.territorio);
    cambiar(perimetro ? "p"+p.territorio : p.id, {mantenerVista:!!pieza, seguirBorrando:p.editable});
  }, [lote, completo, pieza, cambiar, setError]);

  function iniciarLote() {
    seleccionar(undefined);
    setError("");
    setLote({perimetros:completo || !recorrido.length, ids:pieza?.editable ? [id] : []});
  }
  function cancelarLote() {
    setLote(undefined);
    setError("");
  }

  const disponibles = (tipo:Herramienta) => {
    if (tipo === "dibujar" || tipo === "dividir") return base?.alta_manzana;
    if (tipo === "crear_territorio") return base?.alta_territorio;
    return true;
  };
  function empezar(tipo:Herramienta) {
    cambiar(id, {mantenerVista:true});
    // Conservar el orden de inicio aunque un cambio de nombre reordene la lista.
    setSerie(tipo === "renombrar_manzana" ? ordenadas.flatMap(p => p.editable ? p.puntos ?? [] : [])
      : tipo === "editar_territorio" ? territorios.filter(p => p.editable).map(p => p.territorio) : []);
    const usarSeleccion = pieza?.editable && (!completo || porTerritorio(tipo) || tipo === "dibujar");
    tareaInicial.current = iniciar(tipo, usarSeleccion ? pieza : undefined);
    tareaActual(tareaInicial.current);
  }
  const rapidas:Herramienta[] = !pieza ? ["dibujar", "crear_territorio"] :
    !pieza.editable ? [] : manzana ? ["renombrar_manzana","trasladar","dividir"] :
    pieza.letras.length ? ["dibujar","renumerar_manzanas","editar_territorio"] : ["editar_territorio"];
  const normales = base?.pasos_normales ?? 60;
  const maximo = base?.max_pasos ?? normales;
  const cantidad = modificados.length ? actual.pasos.length : 0;
  const sinAcciones = !base || esperando || cantidad >= normales;
  const actualSerie = tarea?.accion === "renombrar_manzana" ? tarea.puntos?.[0] : tarea?.territorio;
  const indiceSerie = actualSerie == null ? -1 : serie.indexOf(actualSerie);
  const siguiente = indiceSerie >= 0 && cantidad + 1 < normales ? serie[indiceSerie+1] : undefined;

  const proponer = useCallback((...nuevos: Paso[]) => {
    const pasos = [...(modificados.length ? actual.pasos : []), ...nuevos];
    if (pasos.length > maximo) {
      setError(`Llegaste a ${maximo} ajustes. Guardá o usá Deshacer para liberar espacio y corregir el borde.`, conflicto);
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
  }, [actual, indice, malla, modificados, piezas, maximo, conflicto, setError]);

  function recorrer(n: number) {
    if (n < 0 || n > historial.length || esperando || accion || lote) return;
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
    else cerrar(guardado);
  }
  function volver() {
    if (esperando) return;
    if (accion) continuar();
    else if (lote) cancelarLote();
    else if (tarea && !tareaModificada) tareaActual(undefined);
    else if (punto) seleccionar(undefined);
    else if (borrando) borrar(false);
    else salir();
  }
  async function enviar(accionEnvio: false | "probar" | "seguir" | "cerrar" = false, operacion?: Operacion, avanzar?: number) {
    if (!base || esperando) return;
    const guardar = accionEnvio === "seguir" || accionEnvio === "cerrar";
    const ampliada = accionEnvio === "probar" || (guardar && !!revision?.ampliada);
    const pasos = operacion ? [...(cantidad ? actual.pasos : []), operacion] : actual.pasos;
    if (operacion && pasos.length > normales) return setError("Guardá los ajustes antes de iniciar otra tarea.");
    esperar(true);
    setError("");
    seleccionar(undefined);
    try {
      const r = await fetch(ruta, {
        method: "POST",
        headers: { "Content-Type": "application/json", "X-CSRFToken": leerTokenCsrf() },
        // La alineación final se vuelve a calcular al confirmar. Las herramientas
        // intermedias deben poder reproducir sus pasos sobre el mismo borrador.
        body: JSON.stringify({ revision: base.revision, pasos, confirmar: guardar,
          ajustar_bordes: iman && !operacion, ampliar_ajuste: ampliada }),
      });
      comprobarRespuestaEdicion(r);
      const respuesta = await r.json();
      if (r.status === 400 && respuesta.conflicto) {
        continuar();
        setError(respuesta.detail, respuesta.conflicto);
        return;
      }
      if (!r.ok) throw Error(respuesta.detail || "Revisá la selección, las letras y los puntos del dibujo.");
      if (accionEnvio === "cerrar") cerrar(true);
      else if (guardar) {
        // Los identificadores temporales del borrador cambian al persistir.
        const nuevas:Pieza[] = respuesta.piezas;
        const vigente = nuevas.find(p => completo ? "p"+p.territorio === id : p.id === id);
        setBase({...base, revision:respuesta.revision, piezas:nuevas});
        setHistorial([]);
        setIndice(0);
        setGuardado(true);
        cambiar(vigente ? id : "", {mantenerVista:true, seguirBorrando:vigente?.editable});
        continuar();
      }
      else if (operacion) {
        setHistorial(prev => [...prev.slice(0, indice), {pasos, piezas:respuesta.piezas,
          resumen:operacion.accion === "simplificar_varias" ? respuesta.avisos?.at(-1) : undefined,
          puntosAntes:operacion.accion === "simplificar" ? totalPuntos : undefined}]);
        setIndice(indice+1);
        tareaActual(undefined);
        avisar(respuesta.avisos ?? []);
        if (avanzar !== undefined && (operacion.accion === "renombrar_manzana" || operacion.accion === "editar_territorio")) {
          const etiqueta = operacion.accion === "renombrar_manzana";
          const proxima:Pieza | undefined = respuesta.piezas.find((p:Pieza) => etiqueta
            ? p.puntos?.includes(avanzar) : p.territorio === avanzar);
          if (proxima) {
            cambiar(etiqueta ? proxima.id : "p"+proxima.territorio);
            const nueva = iniciar(operacion.accion, proxima);
            if (etiqueta) {
              nueva.puntos = [avanzar];
              nueva.letra = proxima.letras[proxima.puntos!.indexOf(avanzar)];
            }
            tareaInicial.current = nueva;
            tareaActual(nueva);
            return;
          }
        }
        if (operacion.accion === "simplificar_varias") cancelarLote();
        else if (operacion.accion === "simplificar") cambiar(operacion.objetivo, {mantenerVista:true});
        else if (operacion.accion === "dibujar" || operacion.accion === "dividir") cambiar("n" + pasos.length);
        else if (operacion.accion === "renombrar_manzana") {
          const renombrada = respuesta.piezas.find((p:Pieza) => p.puntos?.includes(operacion.puntos![0]));
          cambiar(renombrada?.id ?? "", {mantenerVista:true});
        }
        else if (esEtiquetado(operacion.accion)) cambiar("p" + operacion.territorio);
        else if (!respuesta.piezas.some((p:Pieza) => p.id === id || "p"+p.territorio === id)) cambiar("");
      }
      else {
        setRevision({piezas:respuesta.piezas, ampliada});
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
        <strong>{accion === "guardar" ? "Revisar cambios" : tarea ? herramientas[tarea.accion] : lote ? "Simplificar varias" : "Editar límites"}</strong>
        {lote && !accion && <select aria-label="Tipo de selección" value={lote.perimetros ? "p" : "m"}
          disabled={esperando} onChange={e => {setLote({perimetros:e.target.value === "p",ids:[]}); setError("");}}>
          <option value="m" disabled={!piezas.some(p => p.editable && p.letras.length)}>Manzanas</option>
          <option value="p">Perímetros de territorios</option>
        </select>}
        {!lote && !tarea && !accion && <select aria-label="Territorio o manzana" value={pieza ? id : ""} disabled={esperando}
          onChange={e => {
            const destino = e.target.value;
            const editable = piezas.some(p => p.editable && (p.id === destino || "p"+p.territorio === destino));
            cambiar(destino, {seguirBorrando:editable});
          }}>
          <option value="">Ver todo el mapa</option>
          {territorios.map(t => <optgroup key={t.territorio} label={"Territorio " + t.codigo}>
            <option value={"p" + t.territorio}>Territorio {t.codigo} · Perímetro</option>
            {ordenadas.filter(p => p.territorio === t.territorio && p.letras.length)
              .map(p => <option key={p.id} value={p.id}>Territorio {p.codigo} · Manzana {p.letras.join(", ")}</option>)}
          </optgroup>)}
        </select>}
        {pieza && !lote && !tarea && !accion && <>
          {posicion >= 0 && recorrido.length > 1 && <div className="recorrer-mapa">
            <button type="button" aria-label={completo ? "Territorio anterior" : "Manzana anterior"}
              disabled={esperando || !posicion} onClick={() => cambiar(recorrido[posicion-1], {seguirBorrando:true})}>‹</button>
            <button type="button" aria-label={completo ? "Territorio siguiente" : "Manzana siguiente"}
              disabled={esperando || posicion === recorrido.length-1} onClick={() => cambiar(recorrido[posicion+1], {seguirBorrando:true})}>›</button>
          </div>}
        </>}
        <div className="opciones-limites">
          <label><input type="checkbox" checked={calles} onChange={e => mostrar(e.target.checked)} /> Calles</label>
          {!accion && !lote && (!tarea || trazando(tarea)) &&
            <label><input type="checkbox" checked={iman} disabled={esperando} onChange={e => activar(e.target.checked)} /> Ajustar a bordes</label>}
          {!tarea && !accion && (pieza || lote) && <button type="button" disabled={esperando}
            onClick={() => lote ? centrar(n => n+1) : cambiar("")}>Ver todo</button>}
        </div>
        {!lote && !accion && <button type="button" onClick={salir} disabled={esperando}>Cerrar</button>}
        {!lote && !tarea && !accion && <div className="acciones-mapa" data-manzana={manzana && pieza?.editable && !borrando}>
          {!borrando && <>
            {rapidas.filter(disponibles).map(tipo => <button key={tipo} type="button" disabled={sinAcciones}
              onClick={() => empezar(tipo)}>{atajos[tipo]
                ? <><span className="accion-larga">{herramientas[tipo]}</span><span className="accion-corta">{atajos[tipo]}</span></>
                : herramientas[tipo]}</button>)}
            {manzana && pieza && <button type="button" disabled={esperando} onClick={() => cambiar("p"+pieza.territorio)}>Ver perímetro</button>}
            {!pieza && piezas.length > 0 && <button type="button" disabled={sinAcciones} onClick={iniciarLote}>Simplificar varias</button>}
          </>}
          {pieza?.editable && <button type="button" className="modo-borrar" aria-pressed={borrando} disabled={esperando}
            onClick={() => {borrar(!borrando); seleccionar(undefined); indicarBorrado(false); setError("");}}>
            {borrando ? "Terminar de borrar" : "Borrar puntos"}
          </button>}
          {!borrando && <select aria-label="Herramientas del mapa" disabled={sinAcciones}
            value="" onChange={e => e.target.value === "lote" ? iniciarLote() : empezar(e.target.value as Herramienta)}>
            <option disabled value="">Más acciones…</option>
            {pieza && <option value="lote">Simplificar varias</option>}
            {Object.entries(grupos).map(([grupo,tipos]) =>
              <optgroup key={grupo} label={grupo}>{tipos.filter(disponibles).map(tipo =>
                <option value={tipo} key={tipo}>{herramientas[tipo]}</option>)}</optgroup>)}
          </select>}
        </div>}
      </header>
      <Lienzo {...{piezas, pieza, completo, malla, punto, calles, iman, seleccionar, sugerencia, borrando, tocar, encuadre, lote, proponer, tarea, tareaActual, conflicto}}
        tolerancia={base?.tolerancia_metros ?? 0} bloqueado={esperando || !!accion} />
      <footer ref={pie}>
        {error && !accion && <div className="error-limites" data-cruce-dibujo={!!conflicto && tarea?.accion === "dibujar"}>
          <div role="alert">{error}
            {conflicto && <span>{tarea?.accion === "dibujar"
              ? conflicto.recorte ? "Podés quitar la zona roja del dibujo nuevo o mover los puntos a mano." :
                "Arrastrá los puntos del dibujo para dejar libre la zona marcada."
              : tarea ? "Revisá la zona marcada antes de aplicar el cambio."
              : !iman ? "Si el cruce es mínimo, activá Ajustar a bordes y volvé a pulsar Guardar límites."
              : conflicto.ajuste_opcional_cm ? "Podés revisar una alineación de los bordes del lote antes de guardar. Tu borrador se conserva."
              : "Corregí el borde marcado o usá Deshacer. Tus cambios siguen en el editor."}</span>}
          </div>
          {conflicto && <button type="button" onClick={verCruce}>Ver cruce</button>}
          {conflicto?.ajuste_opcional_cm && iman && !tarea && !lote &&
            <button type="button" className="principal" onClick={() => void enviar("probar")}>
              Probar ajuste de hasta {conflicto.ajuste_opcional_cm} cm
            </button>}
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
          <button type="button" disabled={esperando} onClick={continuar}>{accion === "salir" ? "Seguir editando" : "Volver al borrador"}</button>
          {accion === "guardar" && <button type="button" disabled={esperando}
            onClick={() => void enviar("seguir")}>Guardar y continuar</button>}
          <button type="button" className="principal" disabled={esperando} onClick={() => accion === "salir" ? cerrar(guardado) : void enviar("cerrar")}>
            {esperando ? "Guardando…" : accion === "salir" ? "Descartar" : "Guardar y cerrar"}
          </button>
        </> : lote ? <>
          <div role="status">{esperando ? "Simplificando…" : <>
            <strong>{lote.perimetros ? "Territorios" : "Manzanas"} en la selección · {lote.ids.length}</strong>
            {" · Tocá cada zona para marcarla o quitarla. Podés deshacer el conjunto."}
          </>}</div>
          <button type="button" disabled={esperando} onClick={cancelarLote}>Cancelar</button>
          <button type="button" className="principal" disabled={sinAcciones || !lote.ids.length}
            onClick={() => void enviar(false,{accion:"simplificar_varias", objetivos:lote.ids})}>Simplificar selección</button>
        </> : tarea ? (esperando ? <div role="status">Comprobando el cambio…</div> :
          <HerramientasMapa t={tarea} piezas={piezas} territorios={territorios} alta={!!base?.alta_territorio}
            cambiar={tareaActual} cancelar={() => tareaActual(undefined)}
            aplicar={op => void enviar(false, op)}
            avanzar={siguiente !== undefined ? op => void enviar(false, op, siguiente) : undefined} />) : <>
          <div role="status">
            {esperando ? "Comprobando límites…" : !base ? (error ? "" : "Cargando mapa…") :
             !piezas.length ? "Todavía no hay límites dibujados." :
             conflicto ? "" :
             !pieza ? "Tocá una zona para editarla. Guardá todos los cambios juntos al final." :
             !pieza.editable ? "Límite calculado sin bordes viales completos. Solo consulta." :
             quitado && !punto && !error ? "Punto quitado. Si ves un número, acercá para separar los puntos." :
             borrando ? (error ? "" : "Tocá puntos rojos para quitarlos. Podés pasar a otra zona sin salir de este modo.") :
             motivo ? motivo :
             sugerencia ? "La línea verde muestra el borde al que podés unir este tramo." :
             punto?.lado ? "Arrastrá el + o insertá el punto aquí." :
             punto ? "Arrastrá para mover o pulsá Supr para quitar. Los bordes compartidos se mueven juntos." :
             simplificado ? "Usá Deshacer para volver al borde anterior." :
             completo ? "Tocá otro territorio para continuar o una manzana de este para editarla." :
             "Arrastrá puntos o tocá otra manzana para continuar."}
            {!cantidad && guardado && <strong> Cambios guardados.</strong>}
            {actual?.resumen && <strong> {actual.resumen}</strong>}
            {cantidad > 0 && <strong> Sin guardar · {cantidad} {cantidad === 1 ? "ajuste" : "ajustes"} · {modificados.length === 1 ? "Territorio" : "Territorios"} {modificados.join(", ")}</strong>}
            {cantidad >= normales && <div>{cantidad < maximo
              ? `Podés corregir puntos (${maximo-cantidad} ajustes disponibles). Guardá para volver a usar todas las herramientas.`
              : "Guardá los cambios o usá Deshacer antes de mover otro punto."}</div>}
          </div>
          {punto && !esperando && (punto.lado ? <>
            <button type="button" onClick={() => proponer({accion:"insertar", punto:punto.punto, destino:punto.punto})}>Insertar punto</button>
            {sugerencia && <button type="button" onClick={() => proponer(...sugerencia.pasos)}>
              Unir con {nombre(sugerencia.vecino)} (hasta {Math.ceil(sugerencia.distancia)} m)
            </button>}
          </> : <button type="button" disabled={!!motivo} onClick={() => proponer({accion:"quitar", punto:punto.punto})}>Quitar punto</button>)}
          {pieza?.editable && !borrando && !conflicto && (simplificado
            ? <strong className="simplificar-mapa resumen-puntos" role="status">De {actual.puntosAntes} a {totalPuntos} puntos</strong>
            : totalPuntos > 4 &&
            <button className="simplificar-mapa" type="button" disabled={sinAcciones}
              title="Reducir puntos del borde seleccionado en el borrador. Podés deshacerlo."
              onClick={() => void enviar(false, {accion:"simplificar", objetivo:id})}>
              Simplificar puntos · {totalPuntos}
            </button>)}
          <button type="button" disabled={!actual || esperando} onClick={() => recorrer(indice-1)}>Deshacer</button>
          <button type="button" disabled={indice === historial.length || esperando} onClick={() => recorrer(indice+1)}>Rehacer</button>
          <button className="principal" type="button" disabled={!modificados.length || esperando}
            onClick={() => void enviar()}>Guardar límites</button>
        </>}
      </footer>
    </div>
  </dialog>;
}

function Lienzo({ piezas, pieza, completo, malla, punto, calles, iman, tolerancia, bloqueado, borrando, tocar, encuadre, lote, proponer, seleccionar, sugerencia, tarea, tareaActual, conflicto }: {
  tolerancia: number;
  conflicto?: Conflicto;
  tarea?: TareaMapa; tareaActual:(t:TareaMapa)=>void;
  sugerencia?: ReturnType<typeof sugerirUnion>;
  completo: boolean;
  piezas: Pieza[]; pieza?: Pieza; malla: ReturnType<typeof redEdicion>; punto?: Eleccion; calles: boolean; iman: boolean;
  bloqueado: boolean; borrando: boolean; tocar: (p: Pieza) => void; proponer: (p: Paso) => boolean;
  encuadre: number; lote?: Lote;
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
      const activo = lote ? lote.ids.includes(claveLote(lote,p)) : tarea ? tarea.ids.includes(representante.id) ||
        (etiquetando && p.puntos?.some(pk => tarea.puntos?.includes(pk))) ||
        (porTerritorio(tarea.accion) && tarea.territorio === p.territorio)
        : completo ? p.territorio === pieza?.territorio : p === pieza;
      const interno = !lote && !tarea && activo && completo && p.letras.length > 0;
      const estilo = {fillColor:lote && activo ? "#f8bb3d" : p.color, fillOpacity:activo ? .42 : .2, weight:activo && !interno ? 3 : 1.5,
        color:activo ? "#9a3702" : "#174562", smoothFactor:0, dashArray:interno ? "4 6" : undefined};
      const pol = L.geoJSON(p.geometria, {
        interactive:!bloqueado && !(tarea && trazando(tarea)), bubblingMouseEvents:false,
        style:estilo,
      }).addTo(capa);
      const texto = document.createElement("span");
      texto.textContent = lote && activo ? "✓ "+nombre(p) : interno ? p.letras.join(", ") : nombre(p);
      pol.bindTooltip(texto, (activo || (etiquetando && p.territorio === tarea.territorio)) && (lote || p.letras.length)
        ? {permanent:true, direction:"center", className:"limite-letra"}
        : {sticky:true});
      pol.on("click", () => {
        if (tarea) tareaActual(marcar(tarea, representante));
        else tocar(p);
      });
      if (activo) seleccion.extend(pol.getBounds());
    }
    if (!lote && !tarea && completo) L.polyline(tramos.map(l => [latlng(l.a),latlng(l.b)]), {
      color:"#9a3702",weight:4,interactive:false,
    }).addTo(capa);
    const id = ancho + "/" + encuadre;
    if ((!tarea || tarea.accion === "renombrar_manzana" || tarea.accion === "editar_territorio") && anterior.current !== id) {
      anterior.current = id;
      // Dejar libres los vértices de la izquierda junto a los botones de zoom.
      m.fitBounds(!lote && seleccion.isValid() ? seleccion : capa.getBounds(), {
        paddingTopLeft:[62,36], paddingBottomRight:[32,36], maxZoom:19, animate:false,
      });
    }
    return () => {capa.remove();};
  }, [piezas, pieza, completo, tramos, bloqueado, tocar, tarea, tareaActual, ancho, encuadre, lote]);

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
      return iman ? ajustar(pos, [], red, radio, tolerancia) : pos;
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
  }, [tarea, tareaActual, iman, tolerancia, red, bloqueado]);

  useEffect(() => {
    const m = mapa.current;
    if (!m || !pieza?.editable || bloqueado || tarea || lote) return;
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
        return iman ? ajustar(p, pos, otros, radio, tolerancia) : p;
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
  }, [pieza, completo, tramos, red, malla, escala, punto, iman, tolerancia, bloqueado, borrando, proponer, seleccionar, sugerencia, tarea, lote]);
  return <div className="limites-mapa">
    <div ref={ref} aria-label="Mapa de edición de límites" />
    {fallo && calles && <small>Fondo de calles no disponible</small>}
  </div>;
}
