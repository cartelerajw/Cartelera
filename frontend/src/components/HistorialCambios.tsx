import { useEffect, useRef, useState } from "react";
import { obtener, perfil } from "../lib/cartelera";
import "./HistorialCambios.css";

type Opcion = { id: string; nombre: string };
type Historial = {
  registros: {
    id: number;
    fecha: string;
    usuario: string;
    area: string;
    accion: string;
    registro: string;
    detalles: string[];
  }[];
  total: number;
  pagina: number;
  hay_mas: boolean;
  areas: Opcion[];
  acciones: Opcion[];
};

const sinFiltros = { buscar: "", area: "", accion: "", desde: "", hasta: "" };

export function HistorialCambios() {
  const [filtros, setFiltros] = useState(sinFiltros);
  const [consulta, setConsulta] = useState({ filtros, pagina: 1 });
  const [datos, setDatos] = useState<Historial>();
  const [cargando, setCargando] = useState(true);
  const [error, setError] = useState("");
  const resultados = useRef<HTMLDivElement>(null);
  const [fechaHora] = useState(() => new Intl.DateTimeFormat("es-UY", {
    timeZone: perfil.zona, day: "2-digit", month: "2-digit", year: "numeric",
    hour: "2-digit", minute: "2-digit", hourCycle: "h23",
  }));
  const fechasInvertidas = Boolean(filtros.desde && filtros.hasta && filtros.desde > filtros.hasta);
  const pendientes = Object.keys(sinFiltros).some((campo) => {
    const clave = campo as keyof typeof filtros;
    return filtros[clave] !== consulta.filtros[clave];
  });

  useEffect(() => {
    const controlador = new AbortController();
    const params = new URLSearchParams({ pagina: String(consulta.pagina) });
    for (const [campo, valor] of Object.entries(consulta.filtros)) {
      if (valor.trim()) params.set(campo, valor.trim());
    }
    obtener<Historial>("/api/historial-cambios/?" + params, controlador.signal).then(
      (respuesta) => {
        if (controlador.signal.aborted) return;
        setDatos(respuesta);
        setCargando(false);
      },
      (motivo) => {
        if (controlador.signal.aborted) return;
        setError(motivo instanceof Error ? motivo.message : "No se pudo consultar el historial.");
        setCargando(false);
      },
    );
    return () => controlador.abort();
  }, [consulta]);

  function consultar(valores: typeof filtros, pagina = 1) {
    setError("");
    setCargando(true);
    setConsulta({ filtros: valores, pagina });
  }

  function cambiarPagina(pagina: number) {
    consultar(consulta.filtros, pagina);
    resultados.current?.focus({ preventScroll: true });
    resultados.current?.scrollIntoView({ block: "start" });
  }

  return <section className="panel-trabajo admin-figma no-imprimir historial-cambios" aria-labelledby="titulo-historial">
    <a href="/panel/">← Volver a Administración</a>
    <div className="cabecera-administracion"><h1 id="titulo-historial">Historial de cambios</h1></div>
    <p className="ayuda">Las fechas indican cuándo se hizo el cambio. Algunos registros anteriores pueden no tener detalles.</p>

    <form className="historial-filtros" role="search" aria-label="Filtrar historial" onSubmit={(e) => {
      e.preventDefault();
      if (!fechasInvertidas) consultar(filtros);
    }}>
      <label>Usuario o registro
        <input type="search" maxLength={150} placeholder="Nombre o #123" value={filtros.buscar}
          onChange={(e) => setFiltros({ ...filtros, buscar: e.target.value })} />
      </label>
      <label>Área
        <select value={filtros.area} onChange={(e) => setFiltros({ ...filtros, area: e.target.value })}>
          <option value="">Todas las áreas</option>
          {datos?.areas.map((area) => <option key={area.id} value={area.id}>{area.nombre}</option>)}
        </select>
      </label>
      <label>Acción
        <select value={filtros.accion} onChange={(e) => setFiltros({ ...filtros, accion: e.target.value })}>
          <option value="">Todas las acciones</option>
          {datos?.acciones.map((accion) => <option key={accion.id} value={accion.id}>{accion.nombre}</option>)}
        </select>
      </label>
      <label>Desde
        <input type="date" min="0002-01-01" max="9998-12-31" value={filtros.desde}
          onChange={(e) => setFiltros({ ...filtros, desde: e.target.value })} />
      </label>
      <label>Hasta
        <input type="date" min="0002-01-01" max="9998-12-31" value={filtros.hasta}
          aria-invalid={fechasInvertidas} aria-describedby={fechasInvertidas ? "historial-error-fechas" : undefined}
          onChange={(e) => setFiltros({ ...filtros, hasta: e.target.value })} />
      </label>
      <div className="historial-botones">
        <button type="submit" className="boton" disabled={fechasInvertidas}>Buscar</button>
        <button type="button" className="enlace-boton" onClick={() => {
          setFiltros(sinFiltros);
          consultar(sinFiltros);
        }}>Limpiar filtros</button>
      </div>
    </form>
    {fechasInvertidas && <p className="aviso error" role="alert" id="historial-error-fechas">
      La fecha final debe ser igual o posterior a la inicial.
    </p>}
    <div className="historial-resultados" ref={resultados} tabIndex={-1}>
      {error ? <p className="aviso error" role="alert">{error}{" "}
        <button type="button" className="enlace-boton" onClick={() => consultar(consulta.filtros, consulta.pagina)}>Reintentar</button>
      </p> : cargando || !datos ? <p role="status">Cargando historial…</p> : <>
        <p role="status">
          {datos.total === 0
            ? Object.values(consulta.filtros).some((valor) => valor.trim())
              ? "No se encontraron cambios con estos filtros." : "Todavía no hay cambios registrados."
            : <><strong>{datos.total === 1 ? "1 cambio" : datos.total + " cambios"}</strong> · Página {datos.pagina}</>}
          {pendientes && !fechasInvertidas && " Pulsá Buscar para aplicar los filtros."}
        </p>
        {datos.registros.length > 0 && <ul className="historial-lista">
          {datos.registros.map((cambio) => <li key={cambio.id}>
            <div>
              <time dateTime={cambio.fecha}>{fechaHora.format(new Date(cambio.fecha))}</time>
              <strong>{cambio.usuario}</strong>
            </div>
            <div>
              <small>{cambio.area}</small>
              <strong>{cambio.accion}</strong>{" "}{cambio.registro}
              {cambio.detalles.length > 0 && <details>
                <summary>Ver detalles</summary>
                <ul>{cambio.detalles.map((detalle, i) => <li key={i}>{detalle}</li>)}</ul>
              </details>}
            </div>
          </li>)}
        </ul>}
        {(datos.pagina > 1 || datos.hay_mas) && <nav className="historial-botones" aria-label="Páginas del historial">
          <button type="button" className="boton secundario" disabled={pendientes || datos.pagina === 1}
            onClick={() => cambiarPagina(datos.pagina - 1)}>Anterior</button>
          <button type="button" className="boton secundario" disabled={pendientes || !datos.hay_mas}
            onClick={() => cambiarPagina(datos.pagina + 1)}>Siguiente</button>
        </nav>}
      </>}
    </div>
  </section>;
}
