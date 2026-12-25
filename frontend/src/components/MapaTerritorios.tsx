import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import * as L from "leaflet";
import "leaflet/dist/leaflet.css";
import type { Geometry } from "geojson";
import { esDemostracionPages, fechaLegible, fechaLocal, obtener, sumarDias } from "../lib/cartelera";
import type { Permisos, Registro } from "../lib/cartelera";
import { colorTerritorio, leyendas } from "../lib/mapa";
import type { ActividadTerritorio, VistaMapa } from "../lib/mapa";
import { InformacionPrivada } from "./InformacionPrivada";
import { EditorLimites } from "./EditorLimites";
import { devolverFocoEdicion } from "../lib/focoEdicion";
import type { ReactNode } from "react";

interface Resumen {
  campanias?: {
    id: number;
    nombre: string;
    inicio: string;
    fin: string;
    trabajados: number[];
    terminados: number[];
  }[];
  referencia: string;
  desde: string;
  hasta: string;
  resultados: ActividadTerritorio[];
}

export function MapaTerritorios({
  registros,
  permisos,
  onEditar,
  onLimitesGuardados,
  acciones,
}: {
  registros: Registro[];
  permisos: Permisos | null;
  onEditar?: (registro: Registro) => void;
  onLimitesGuardados?: () => void;
  acciones?: ReactNode;
}) {
  const [seleccion, setSeleccion] = useState(
    () =>
      new URLSearchParams(
        window.location.hash.split("?")[1] || window.location.search,
      ).get("territorio") || "",
  );
  const [vista, setVista] = useState<VistaMapa>("territorios");
  const [desde, setDesde] = useState(fechaLocal);
  const [hasta, setHasta] = useState(() => sumarDias(fechaLocal(), 42));
  const [periodo, setPeriodo] = useState({ desde, hasta });
  const [resumen, setResumen] = useState<Resumen | null>(null);
  const [campania, setCampania] = useState("");
  const [error, setError] = useState("");
  const [revision, setRevision] = useState(0);
  const operativa =
    Boolean(permisos?.mapa_actividad) && vista !== "territorios";
  const vistaVisible = operativa ? vista : "territorios";
  useEffect(() => {
    setResumen(null);
    setError("");
    if (!operativa) return;
    const controller = new AbortController();
    void obtener<Resumen>(
      `/api/territorios/actividad/?${new URLSearchParams(periodo)}`,
      controller.signal,
    )
      .then(setResumen)
      .catch((e: Error) => {
        if (!controller.signal.aborted) setError(e.message);
      });
    return () => controller.abort();
  }, [operativa, periodo, revision]);
  const elegida = resumen?.campanias?.find(c => String(c.id) === campania);
  const datos = useMemo(
    () =>
      new Map(
        (operativa ? resumen?.resultados || [] : []).map((d) => [
          d.id,
          {
            ...d,
            avance: elegida?.terminados.includes(d.id) ? "completo" as const
              : elegida?.trabajados.includes(d.id) ? "parcial" as const : undefined,
          },
        ]),
      ),
    [operativa, resumen, elegida],
  );
  const selected = registros.find((r) => r.codigo === seleccion);
  const elegir = useCallback((code: string) => {
    setSeleccion(code);
    window.history.replaceState(
      null,
      "",
      `#territorios${code ? `?territorio=${encodeURIComponent(code)}` : ""}`,
    );
  }, []);
  return (
    <div className="territorios-visor">
      <details className="mapa-controles no-imprimir">
        <summary>Opciones del mapa</summary>
        <div className="mapa-controles-contenido">
          <div className="filtros no-imprimir">
            <label>
              Vista del mapa
              <select
                aria-label="Vista del mapa"
                value={vistaVisible}
                onChange={(e) => setVista(e.target.value as VistaMapa)}
              >
                <option value="territorios">Territorios</option>
                {permisos?.mapa_actividad && (
                  <>
                    <option value="asignaciones">
                      Salidas publicadas por periodo
                    </option>
                    <option value="ultimo_trabajo">
                      Último trabajo registrado
                    </option>
                    <option value="campania">Campañas especiales</option>
                  </>
                )}
              </select>
            </label>
            <label>
              Seleccionar territorio
              <select
                aria-label="Seleccionar territorio"
                value={selected ? seleccion : ""}
                onChange={(e) => elegir(e.target.value)}
              >
                <option value="">Todos los territorios</option>
                {registros.map((r) => (
                  <option value={r.codigo} key={r.id}>
                    {r.codigo}
                  </option>
                ))}
              </select>
            </label>
          </div>
          {operativa && vista === "asignaciones" && (
            <form
              className="filtros no-imprimir"
              onSubmit={(e) => {
                e.preventDefault();
                setPeriodo({ desde, hasta });
              }}
            >
              <label>
                Desde
                <input
                  type="date"
                  required
                  value={desde}
                  onChange={(e) => setDesde(e.target.value)}
                />
              </label>
              <label>
                Hasta
                <input
                  type="date"
                  required
                  value={hasta}
                  onChange={(e) => setHasta(e.target.value)}
                />
              </label>
              <button className="boton">Aplicar periodo</button>
            </form>
          )}
          {operativa && vista === "campania" && resumen && (
            <label>
              Campaña
              <select
                value={campania}
                onChange={(e) => setCampania(e.target.value)}
              >
                <option value="">Selecciona una campaña</option>
                {resumen.campanias?.map((c) => (
                  <option key={c.id} value={c.id}>
                    {c.nombre} · {c.inicio} a {c.fin}
                  </option>
                ))}
              </select>
              {!resumen.campanias?.length && (
                <span>
                  No hay campañas activas disponibles con tus permisos.
                </span>
              )}
            </label>
          )}
          {operativa && !resumen && !error && (
            <p role="status">Cargando actividad de los territorios…</p>
          )}
          {error && operativa && (
            <p role="alert">
              {error}{" "}
              <button onClick={() => setRevision((r) => r + 1)}>
                Reintentar
              </button>
            </p>
          )}
          {operativa && resumen && (
            <>
              <p>
                {vista === "asignaciones"
                  ? `Salidas publicadas del ${fechaLegible(resumen.desde)} al ${fechaLegible(resumen.hasta)}. No indica exclusividad ni disponibilidad.`
                  : vista === "campania"
                    ? "La campaña abarca todos los territorios. El color indica el trabajo registrado durante sus fechas."
                    : `Días desde el último trabajo registrado, al ${fechaLegible(resumen.referencia)}. Un registro no implica que se haya terminado el territorio.`}
              </p>
              <ul className="mapa-leyenda" aria-label="Leyenda de colores">
                {leyendas[
                  vista as "asignaciones" | "ultimo_trabajo" | "campania"
                ].map(([color, label]) => (
                  <li key={color}>
                    <span
                      style={{ backgroundColor: color }}
                      aria-hidden="true"
                    />
                    {label}
                  </li>
                ))}
              </ul>
            </>
          )}
          {acciones}
          {onEditar && permisos?.edicion?.manzanas &&
            <EditorLimites territorio={selected?.id} onGuardado={onLimitesGuardados} />}
          {seleccion && !selected && (
            <p role="status">
              El territorio solicitado no está disponible en este mapa.
            </p>
          )}
          <p className="ayuda">
            Selecciona un territorio en el mapa o en la lista desplegable para
            consultar sus manzanas. Acerca el mapa para ver las etiquetas que
            no caben en la vista general.
            {!esDemostracionPages && " Las calles proceden de un servicio externo."}
          </p>
        </div>
      </details>
      <Cartografia
        registros={registros}
        seleccion={selected?.codigo || ""}
        elegir={elegir}
        vista={resumen && operativa ? vista : "territorios"}
        datos={datos}
      />
      {selected && (
        <aside
          className="mapa-ficha"
          aria-label={`Territorio ${selected.codigo}`}
        >
          <button
            type="button"
            className="enlace-boton"
            onClick={() => {
              elegir("");
              devolverFocoEdicion(".mapa-controles > summary");
            }}
          >
            Cerrar ficha
          </button>
          {[selected].map((r) => {
            const dato = datos.get(r.id);
            return (
              <article className="programa" key={r.id}>
                {onEditar && permisos?.edicion?.manzanas &&
                  <EditorLimites territorio={r.id} onGuardado={onLimitesGuardados} />}
                {onEditar && (
                  <button
                    className="enlace-boton no-imprimir"
                    onClick={() => onEditar(r)}
                  >
                    Editar territorio
                  </button>
                )}
                <h3>
                  <button
                    className="enlace-boton"
                    onClick={() => elegir(r.codigo || "")}
                  >
                    Territorio {r.codigo}
                  </button>
                </h3>
                <p>
                  {r.manzanas?.length
                    ? `Manzanas: ${r.manzanas.map((m) => m.etiqueta).join(", ")}`
                    : "Sin puntos de manzana registrados."}
                </p>
                {dato && (
                  <p>
                    {vista === "asignaciones"
                      ? `Salidas publicadas en el periodo: ${dato.salidas_publicadas}`
                      : vista === "campania"
                        ? !elegida ? "Seleccioná una campaña" : dato.avance === "completo"
                          ? "Territorio terminado" : dato.avance === "parcial" ? "Trabajo parcial" : "Sin registro en esta campaña"
                        : `Último trabajo registrado: ${dato.ultimo_trabajo ? fechaLegible(dato.ultimo_trabajo) : "Sin registro conocido"}`}
                  </p>
                )}
                {permisos?.predicacion_privada && (
                  <InformacionPrivada conjunto="territorios" id={r.id} />
                )}
              </article>
            );
          })}
        </aside>
      )}
    </div>
  );
}

function Cartografia({
  registros,
  seleccion,
  elegir,
  vista,
  datos,
}: {
  registros: Registro[];
  seleccion: string;
  elegir: (code: string) => void;
  vista: VistaMapa;
  datos: Map<number, ActividadTerritorio>;
}) {
  const container = useRef<HTMLDivElement>(null);
  const mapRef = useRef<L.Map | null>(null);
  const layers = useRef<L.FeatureGroup | null>(null);
  const region = useRef<L.LatLngBounds | null>(null);
  const [calles, setCalles] = useState(!esDemostracionPages);
  const [mostrarManzanas, setMostrarManzanas] = useState(true);
  const [falloCalles, setFalloCalles] = useState(false);
  const [revisionCalles, setRevisionCalles] = useState(0);
  const conLimites = registros.some((r) => r.geometria?.type);
  useEffect(() => {
    if (!container.current || !conLimites) return;
    const mapa = L.map(container.current, {
      scrollWheelZoom: true,
      zoomSnap: 0.25,
      maxZoom: 19,
      maxBoundsViscosity: 1,
    });
    mapRef.current = mapa;
    L.control.scale({ imperial: false }).addTo(mapa);
    const visor = container.current.closest<HTMLElement>(".territorios-visor");
    const barra = visor?.querySelector<HTMLElement>(".mapa-barra");
    const resize = new ResizeObserver((entradas) => {
      // Con letra grande la barra puede ocupar dos filas en el celular.
      if (barra && visor) visor.style.setProperty("--alto-barra-mapa", barra.offsetHeight + "px");
      if (!entradas.some((entrada) => entrada.target === container.current)) return;
      mapa.invalidateSize();
      if (region.current) ajustarRegion(mapa, region.current);
    });
    resize.observe(container.current);
    if (barra) resize.observe(barra);
    return () => {
      resize.disconnect();
      visor?.style.removeProperty("--alto-barra-mapa");
      mapa.remove();
      mapRef.current = null;
      region.current = null;
    };
  }, [conLimites]);
  useEffect(() => {
    const mapa = mapRef.current;
    if (esDemostracionPages || !mapa || !calles) return;
    setFalloCalles(false);
    const tile = L.tileLayer(
      import.meta.env.VITE_MAP_TILES_URL ||
        "https://tile.openstreetmap.org/{z}/{x}/{y}.png",
      {
        maxZoom: 19,
        referrerPolicy: "origin",
        attribution:
          import.meta.env.VITE_MAP_ATTRIBUTION ||
          '&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a> contributors',
      },
    ).addTo(mapa);
    tile.on("tileerror", () => {
      setFalloCalles(true);
      tile.remove();
    });
    return () => {
      tile.remove();
    };
  }, [calles, conLimites, revisionCalles]);
  useEffect(() => {
    const mapa = mapRef.current;
    if (!mapa) return;
    const group = L.featureGroup().addTo(mapa);
    const manzanas = L.layerGroup().addTo(mapa);
    const numeros: L.Tooltip[] = [];
    const letras: L.Tooltip[] = [];
    layers.current = group;
    for (const r of registros) {
      if (!r.geometria?.type) continue;
      const poligono = L.geoJSON(r.geometria as Geometry, {
        style: {
          color: "#163f5c",
          weight: seleccion === r.codigo ? 4 : 2,
          fillColor: colorTerritorio(vista, r.color, datos.get(r.id)),
          fillOpacity: seleccion === r.codigo ? 0.65 : 0.35,
        },
      });
      const label = document.createElement("span");
      label.textContent = r.codigo || "";
      poligono.bindTooltip(label, {
        permanent: true,
        direction: "center",
        opacity: 1,
        className: "etiqueta-territorio" + (r.codigo === seleccion ? " seleccionado" : ""),
      });
      const numero = poligono.getTooltip();
      if (numero) {
        if (r.codigo === seleccion) numeros.unshift(numero);
        else numeros.push(numero);
      }
      poligono.on("click", () => elegir(r.codigo || ""));
      poligono.addTo(group);
      if (mostrarManzanas && (!seleccion || r.codigo === seleccion)) {
        const limites = poligono.getBounds();
        for (const m of r.manzanas || []) {
          if (m.latitud == null || m.longitud == null || !m.etiqueta.trim()) continue;
          const punto = L.latLng(m.latitud, m.longitud);
          const texto = document.createElement("span");
          // Un punto alejado no debe parecer una manzana del territorio vecino.
          texto.textContent = limites.contains(punto) ? m.etiqueta : `${r.codigo} · ${m.etiqueta}`;
          texto.setAttribute("aria-label", `Territorio ${r.codigo}, manzana ${m.etiqueta}`);
          letras.push(L.tooltip({
            permanent: true,
            direction: "center",
            opacity: 1,
            className: "etiqueta-manzana",
          }).setContent(texto).setLatLng(punto).addTo(manzanas));
        }
      }
    }
    // Esperar a que Leaflet termine de posicionar las etiquetas de esta escala.
    let frame = 0;
    const actualizar = () => {
      cancelAnimationFrame(frame);
      frame = requestAnimationFrame(() => distribuirEtiquetas(numeros, letras, mapa.getZoom()));
    };
    mapa.on("zoomend resize", actualizar);
    actualizar();
    return () => {
      mapa.off("zoomend resize", actualizar);
      cancelAnimationFrame(frame);
      manzanas.remove();
      group.remove();
      layers.current = null;
    };
  }, [registros, seleccion, vista, datos, elegir, conLimites, mostrarManzanas]);
  useEffect(() => {
    const mapa = mapRef.current;
    const bounds = L.latLngBounds([]);
    for (const r of registros)
      if (r.geometria?.type)
        bounds.extend(L.geoJSON(r.geometria as Geometry).getBounds());
    if (mapa && bounds.isValid()) {
      region.current = bounds.pad(0.12);
      ajustarRegion(mapa, region.current);
      encuadrar(mapa, bounds, false);
    }
  }, [registros, conLimites]);
  function centrar() {
    const mapa = mapRef.current;
    const r = registros.find((r) => r.codigo === seleccion);
    const bounds = r?.geometria?.type
      ? L.geoJSON(r.geometria as Geometry).getBounds()
      : layers.current?.getBounds();
    if (mapa && bounds?.isValid()) encuadrar(mapa, bounds, Boolean(r));
  }
  return conLimites ? (
    <div className="mapa-panel">
      <div className="mapa-barra no-imprimir" role="group" aria-label="Controles del mapa">
        {calles && falloCalles && (
          <div role="status">
            El fondo de calles no está disponible. Los territorios siguen visibles.{" "}
            <button type="button" className="enlace-boton" onClick={() => setRevisionCalles((r) => r + 1)}>
              Reintentar calles
            </button>
          </div>
        )}
        <div className="mapa-capas">
          {!esDemostracionPages && (
            <label>
              <input
                type="checkbox"
                aria-label="Mostrar calles"
                checked={calles}
                onChange={(e) => setCalles(e.target.checked)}
              />
              Calles
            </label>
          )}
          <label>
            <input
              type="checkbox"
              aria-label="Mostrar manzanas"
              checked={mostrarManzanas}
              onChange={(e) => setMostrarManzanas(e.target.checked)}
            />
            Manzanas
          </label>
          <button type="button" onClick={centrar} aria-label={seleccion ? "Centrar territorio" : "Ver todos"}>
            <svg aria-hidden="true" width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round">
              <path d="M3 9V3h6m6 0h6v6m0 6v6h-6m-6 0H3v-6" />
              <circle cx="12" cy="12" r="3" />
            </svg>
            {seleccion ? "Centrar" : "Ver todos"}
          </button>
        </div>
      </div>
      <div
        ref={container}
        className="mapa-calles"
        aria-label="Mapa de territorios. Usa también el selector de Opciones del mapa para consultar un territorio."
      />
    </div>
  ) : (
    <p className="vacio">
      Aún no hay límites geográficos registrados. Puedes consultar los
      territorios desde Opciones del mapa.
    </p>
  );
}

/** En pantallas estrechas, reservar el espacio real que ocupan los controles. */
function encuadrar(mapa: L.Map, limites: L.LatLngBounds, detalle: boolean) {
  const contenedor = mapa.getContainer();
  const visor = contenedor.closest(".territorios-visor");
  const { width, top, bottom, height } = contenedor.getBoundingClientRect();
  let arriba = 24, abajo = 24;
  if (visor && width <= 512) {
    const opciones = visor.querySelector(".mapa-controles > summary");
    const inferior = visor.querySelector(detalle ? ".mapa-ficha" : ".mapa-capas");
    if (opciones) arriba = Math.min(height / 4, opciones.getBoundingClientRect().bottom - top + 8);
    if (inferior) abajo = Math.min(height / 2, bottom - inferior.getBoundingClientRect().top + 8);
  }
  mapa.fitBounds(limites, {
    paddingTopLeft: [20, arriba],
    paddingBottomRight: [20, abajo],
    maxZoom: detalle ? 19 : 16,
    animate: detalle,
  });
}

/** Los números tienen prioridad. Al acercarse hay más espacio entre las manzanas. */
function distribuirEtiquetas(numeros: L.Tooltip[], letras: L.Tooltip[], zoom: number) {
  const ocupados: L.Bounds[] = [];
  const medidas = [...numeros, ...letras].map((etiqueta) => {
    const elemento = etiqueta.getElement();
    if (!elemento) return;
    return { elemento, rect: elemento.getBoundingClientRect() };
  });
  medidas.forEach((medida, i) => {
    if (!medida) return;
    const { elemento, rect } = medida;
    // Si una letra coincide con el centro del territorio, dejarla junto al número.
    const paso = Math.ceil(rect.height + 6);
    const alternativas = i >= numeros.length && zoom >= 17 ? [0, -paso, paso] : [0];
    for (const dy of alternativas) {
      const caja = L.bounds(
        [rect.left - 1, rect.top + dy - 1],
        [rect.right + 1, rect.bottom + dy + 1],
      );
      if (ocupados.some((otra) => otra.overlaps(caja))) continue;
      ocupados.push(caja);
      elemento.style.visibility = "";
      elemento.style.setProperty("--desplazamiento", dy + "px");
      return;
    }
    elemento.style.visibility = "hidden";
  });
}

/** Límite derivado de los territorios; reajusta el zoom mínimo al tamaño de pantalla. */
function ajustarRegion(mapa: L.Map, limites: L.LatLngBounds) {
  mapa.setMinZoom(0);
  const minimo = Math.min(16, mapa.getBoundsZoom(limites));
  mapa.setMinZoom(Math.max(0, minimo));
  mapa.setMaxBounds(limites);
}
