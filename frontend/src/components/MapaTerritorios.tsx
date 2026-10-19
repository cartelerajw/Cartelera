import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import * as L from "leaflet";
import "leaflet/dist/leaflet.css";
import type { Geometry } from "geojson";
import { fechaLegible, fechaLocal, obtener, sumarDias } from "../lib/cartelera";
import type { Permisos, Registro } from "../lib/cartelera";
import { colorTerritorio, leyendas } from "../lib/mapa";
import type { ActividadTerritorio, VistaMapa } from "../lib/mapa";
import { InformacionPrivada } from "./InformacionPrivada";

interface Resumen {
  campanias?: {
    id: number;
    nombre: string;
    inicio: string;
    fin: string;
    territorios: number[];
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
}: {
  registros: Registro[];
  permisos: Permisos | null;
  onEditar?: (registro: Registro) => void;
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
  const datos = useMemo(
    () =>
      new Map(
        (operativa ? resumen?.resultados || [] : []).map((d) => [
          d.id,
          {
            ...d,
            en_campania:
              resumen?.campanias
                ?.find((c) => String(c.id) === campania)
                ?.territorios.includes(d.id) || false,
          },
        ]),
      ),
    [operativa, resumen, campania],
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
    <>
      <div className="filtros no-imprimir">
        <label>
          Vista del mapa
          <select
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
            <span>No hay campañas activas disponibles con tus permisos.</span>
          )}
        </label>
      )}
      {operativa && !resumen && !error && (
        <p role="status">Cargando actividad de los territorios…</p>
      )}
      {error && operativa && (
        <p role="alert">
          {error}{" "}
          <button onClick={() => setRevision((r) => r + 1)}>Reintentar</button>
        </p>
      )}
      {operativa && resumen && (
        <>
          <p>
            {vista === "asignaciones"
              ? `Salidas publicadas del ${fechaLegible(resumen.desde)} al ${fechaLegible(resumen.hasta)}. No indica exclusividad ni disponibilidad.`
              : vista === "campania"
                ? "Territorios incluidos en la campaña seleccionada. No implica que ya se hayan trabajado."
                : `Días desde el último trabajo registrado, al ${fechaLegible(resumen.referencia)}. Un registro no implica que se haya terminado el territorio.`}
          </p>
          <ul className="mapa-leyenda" aria-label="Leyenda de colores">
            {leyendas[
              vista as "asignaciones" | "ultimo_trabajo" | "campania"
            ].map(([color, label]) => (
              <li key={color}>
                <span style={{ backgroundColor: color }} aria-hidden="true" />
                {label}
              </li>
            ))}
          </ul>
        </>
      )}
      <Cartografia
        registros={registros}
        seleccion={seleccion}
        elegir={elegir}
        vista={resumen && operativa ? vista : "territorios"}
        datos={datos}
      />
      <div className="lista-programas">
        {(selected ? [selected] : registros).map((r) => {
          const dato = datos.get(r.id);
          return (
            <article className="programa" key={r.id}>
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
                      ? dato.en_campania
                        ? "Incluido en campaña"
                        : "No incluido en la campaña seleccionada"
                      : `Último trabajo registrado: ${dato.ultimo_trabajo ? fechaLegible(dato.ultimo_trabajo) : "Sin registro conocido"}`}
                </p>
              )}
              {permisos?.predicacion_privada && (
                <InformacionPrivada conjunto="territorios" id={r.id} />
              )}
            </article>
          );
        })}
      </div>
    </>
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
  const [calles, setCalles] = useState(true);
  const [falloCalles, setFalloCalles] = useState(false);
  const conLimites = registros.some((r) => r.geometria?.type);
  useEffect(() => {
    if (!container.current || !conLimites) return;
    const mapa = L.map(container.current, {
      scrollWheelZoom: false,
      maxZoom: 19,
    });
    mapRef.current = mapa;
    L.control.scale({ imperial: false }).addTo(mapa);
    const resize = new ResizeObserver(() => mapa.invalidateSize());
    resize.observe(container.current);
    return () => {
      resize.disconnect();
      mapa.remove();
      mapRef.current = null;
    };
  }, [conLimites]);
  useEffect(() => {
    const mapa = mapRef.current;
    if (!mapa || !calles) return;
    setFalloCalles(false);
    const tile = L.tileLayer(
      import.meta.env.VITE_MAP_TILES_URL ||
        "https://tile.openstreetmap.org/{z}/{x}/{y}.png",
      {
        maxZoom: 19,
        attribution:
          import.meta.env.VITE_MAP_ATTRIBUTION ||
          '&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a> contributors',
      },
    ).addTo(mapa);
    tile.on("tileerror", () => setFalloCalles(true));
    return () => {
      tile.remove();
    };
  }, [calles, conLimites]);
  useEffect(() => {
    const mapa = mapRef.current;
    if (!mapa) return;
    const group = L.featureGroup().addTo(mapa);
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
      label.textContent = `Territorio ${r.codigo}`;
      poligono.bindTooltip(label);
      poligono.on("click", () => elegir(r.codigo || ""));
      poligono.addTo(group);
      if (r.codigo === seleccion)
        for (const m of r.manzanas || []) {
          if (m.latitud === null || m.longitud === null) continue;
          const texto = document.createElement("span");
          texto.textContent = `Manzana ${m.etiqueta}`;
          L.circleMarker([m.latitud, m.longitud], {
            radius: 5,
            color: "#111827",
            fillOpacity: 1,
          })
            .bindTooltip(texto)
            .addTo(group);
        }
    }
    return () => {
      group.remove();
      layers.current = null;
    };
  }, [registros, seleccion, vista, datos, elegir, conLimites]);
  useEffect(() => {
    const mapa = mapRef.current;
    const bounds = layers.current?.getBounds();
    if (mapa && bounds?.isValid())
      mapa.fitBounds(bounds, {
        padding: [24, 24],
        maxZoom: 16,
        animate: false,
      });
  }, [registros, conLimites]);
  function centrar() {
    const mapa = mapRef.current;
    const r = registros.find((r) => r.codigo === seleccion);
    const bounds = r?.geometria?.type
      ? L.geoJSON(r.geometria as Geometry).getBounds()
      : layers.current?.getBounds();
    if (mapa && bounds?.isValid())
      mapa.fitBounds(bounds, { padding: [24, 24], maxZoom: 17 });
  }
  return conLimites ? (
    <div className="mapa-panel">
      <div className="acciones no-imprimir">
        <label>
          <input
            type="checkbox"
            checked={calles}
            onChange={(e) => setCalles(e.target.checked)}
          />{" "}
          Mostrar calles
        </label>
        <button className="boton secundario" onClick={centrar}>
          {seleccion ? "Centrar territorio" : "Ver todos"}
        </button>
      </div>
      <div
        ref={container}
        className="mapa-calles"
        aria-label="Mapa de territorios. Usa también el selector o la lista para consultar un territorio."
      />
      {calles && falloCalles && (
        <p role="status">
          No se pudieron cargar algunas calles. Puedes seguir consultando los
          límites o desactivar Mostrar calles.
        </p>
      )}
      <p className="ayuda">
        Selecciona un territorio para ver sus manzanas. El fondo de calles se
        consulta a un proveedor externo; no se envían fichas ni datos privados.
      </p>
    </div>
  ) : (
    <p className="vacio">
      Aún no hay límites geográficos registrados. Los territorios disponibles
      aparecen en la lista.
    </p>
  );
}
