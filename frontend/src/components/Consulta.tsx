import { ProgramasProximos } from "./ProgramasProximos";
import { BotonAvisos } from "./BotonAvisos";
import { BotonRespuestas } from "./BotonRespuestas";
import { useEffect, useRef, useState } from "react";
import {
  endpoints,
  esDemostracionPages,
  fechaLegible,
  fechaLocal,
  obtener,
  obtenerPaginas,
  obtenerTerritorios,
  periodoMes,
  secciones,
  sumarDias,
} from "../lib/cartelera";
import type { Pagina, Permisos, Seccion, Registro } from "../lib/cartelera";
import { Programa } from "./Programa";
import type { Horario } from "./Exhibidores";
import { CarteleraExhibidores } from "./ArreglosExhibidores";
import { ImportarPlanilla } from "./ImportarPlanilla";
import { ImportarSemanasGuia } from "./ImportarSemanasGuia";
import { MapaTerritorios } from "./MapaTerritorios";
import { FichaPersonal } from "./FichaPersonal";
import { FichasGrupo } from "./FichasGrupo";
import { EditorReunion } from "./EditorReunion";
import { RecuperacionReunion } from "./RecuperacionReunion";
import type { CopiaReunion } from "../lib/copiasReunion";
import { EditorPredicacion } from "./EditorPredicacion";
import { RecuperacionPredicacion } from "./RecuperacionPredicacion";
import type { CopiaPredicacion } from "../lib/copiasPredicacion";
import { Panel } from "./Panel";
import { ResponsabilidadesResumen } from "./ResponsabilidadesResumen";
import { AnuncioCartelera } from "./AnuncioCartelera";
import { devolverFocoEdicion } from "../lib/focoEdicion";
import { UltimoProgramaPublicado } from "./UltimoProgramaPublicado";

const nombresMeses = [
  "Enero", "Febrero", "Marzo", "Abril", "Mayo", "Junio",
  "Julio", "Agosto", "Septiembre", "Octubre", "Noviembre", "Diciembre",
];

const formatoBreve = new Intl.DateTimeFormat("es-UY", {
  timeZone: "UTC", day: "numeric", month: "numeric", year: "numeric",
});

export function Consulta({
  seccion,
  permisos,
}: {
  seccion: Seccion;
  permisos: Permisos | null;
}) {
  const hoy = fechaLocal();
  const esRotacion = seccion === "limpieza" || seccion === "agasajo";
  const diaSemana = new Date(`${hoy}T12:00:00Z`).getUTCDay();
  const lunes = sumarDias(hoy, -((diaSemana + 6) % 7));
  const domingo = sumarDias(lunes, 6);
  const inicioConsulta = esRotacion ? sumarDias(lunes, seccion === "agasajo" ? -28 : -14) : hoy;
  const finConsulta = esRotacion ? sumarDias(domingo, 14) : sumarDias(hoy, 42);
  const filtroFechas = useRef<HTMLDetailsElement>(null);
  const [desde, setDesde] = useState(inicioConsulta);
  const [hasta, setHasta] = useState(finConsulta);
  const [periodo, setPeriodo] = useState({
    desde: inicioConsulta,
    hasta: finConsulta,
  });
  const [pagina, setPagina] = useState(1);
  const [grupoConFichas, setGrupoConFichas] = useState<number>();
  const [mesElegido, setMesElegido] = useState(hoy.slice(5, 7));
  const [anioElegido, setAnioElegido] = useState(hoy.slice(0, 4));
  const [errorFechas, setErrorFechas] = useState("");
  const [datos, setDatos] = useState<Pagina | null>(null);
  const [error, setError] = useState("");
  const [revision, setRevision] = useState(0);
  const [busquedaProgramas, setBusquedaProgramas] = useState("");
  const [edicion, setEdicion] = useState<{
    tarea: string;
    registro?: number;
    fecha?: string;
    tipo?: "entre_semana" | "publica" | "especial";
    nuevo?: boolean;
    elegirBase?: boolean;
    desdeListado?: boolean;
    grupo?: number;
    horario?: Horario;
    soloBorradores?: boolean;
    desdeBorradores?: boolean;
    completarPendientes?: boolean;
    loteGuia?: number[];
    copia?: CopiaReunion;
    copiaSalidas?: CopiaPredicacion;
    soloBajas?: boolean;
  } | null>(null);
  const tareas: Partial<Record<Seccion, string>> = {
    "entre-semana": "reuniones",
    "reunion-publica": "reuniones",
    apoyo: "reuniones",
    predicacion: "salidas",
    exhibidores: "exhibidores",
    conductores: "salidas",
    limpieza: "limpieza",
    agasajo: "agasajo",
    anuncios: "anuncios",
    grupos: "grupos",
    precursores: "precursores",
    responsabilidades: "responsabilidades",
    territorios: "territorios",
  };
  const tareaPagina = tareas[seccion];
  const gestionarPersonas = seccion === "grupos" && permisos?.edicion?.personas;
  const integraMiembros = seccion === "grupos" && permisos?.edicion?.grupos &&
    permisos.edicion.integrantes && permisos.creacion?.integrantes;
  const puedeEditar = Boolean(tareaPagina && permisos?.edicion?.[tareaPagina]);
  const puedeCrear = Boolean(tareaPagina && permisos?.creacion?.[tareaPagina]);
  const puedePublicar = !tareaPagina || permisos?.publicacion?.[tareaPagina] !== false;
  const puedeRetirar = (tareaPagina === "reuniones" || tareaPagina === "salidas") &&
    permisos?.retiro?.[tareaPagina] !== false;
  const tipoPagina = seccion === "reunion-publica" ? "publica" : "entre_semana";
  const paginaDeReuniones = seccion === "entre-semana" || seccion === "reunion-publica";
  function accionesPrograma(r: Registro) {
    if (edicion || (tareaPagina !== "reuniones" && tareaPagina !== "salidas")) return null;
    // En los editores de reuniones estas acciones ya están en Programas próximos.
    if (paginaDeReuniones && puedeEditar) return null;
    const verRespuestas = r.estado === "publicado" && permisos?.participaciones?.[tareaPagina];
    const verAvisos = tareaPagina === "reuniones" ? permisos?.avisos_reuniones :
      permisos?.avisos_salidas && (r.estado === "publicado" || r.estado === "cancelado" || r.retiro_con_avisos);
    if (!verRespuestas && !verAvisos) return null;
    return <div className="acciones no-imprimir">
      {verRespuestas && <BotonRespuestas id={r.id} seccion={tareaPagina} />}
      {verAvisos && <BotonAvisos id={r.id} seccion={tareaPagina === "salidas" ? "predicacion" : "reuniones"} />}
    </div>;
  }
  function editar(r?: Registro) {
    if (tareaPagina)
      setEdicion({
        tarea: tareaPagina,
        registro: r?.id,
        fecha: r?.fecha,
        tipo: tareaPagina === "exhibidores" ? undefined :
          r?.tipo === "publica"
            ? "publica"
            : r?.tipo === "especial"
              ? "especial"
              : tipoPagina,
        nuevo: !r,
      });
  }
  function verBorradores() {
    if (!tareaPagina) return;
    setEdicion({
      tarea: tareaPagina,
      soloBorradores: true,
      // En Apoyo el listado reúne los tres tipos de reunión.
      tipo: paginaDeReuniones ? tipoPagina : undefined,
    });
  }
  function cerrarEdicion() {
    if (edicion?.desdeBorradores) {
      verBorradores();
      return;
    }
    setEdicion(null);
    setRevision((r) => r + 1);
    if (edicion?.soloBorradores)
      devolverFocoEdicion("#ver-borradores-cartelera");
    if (edicion?.soloBajas)
      devolverFocoEdicion("#ver-bajas-anuncios");
    if (edicion?.tarea === "reuniones" && edicion.nuevo)
      devolverFocoEdicion("#nuevo-programa-cartelera");
    if (edicion?.elegirBase)
      devolverFocoEdicion("#usar-programa-base-cartelera");
    if (edicion?.desdeListado && busquedaProgramas.trim())
      devolverFocoEdicion("#buscar-programa-cartelera");
    if (seccion === "territorios")
      devolverFocoEdicion(".mapa-controles > summary");
  }
  useEffect(() => {
    if (seccion === "territorios" && edicion)
      devolverFocoEdicion(".mapa-editor-lateral");
  }, [seccion, edicion]);
  const calendario = [
    "predicacion",
    "entre-semana",
    "reunion-publica",
    "apoyo",
    "limpieza",
    "agasajo",
    "conductores",
    "exhibidores",
    "mi-ficha",
  ].includes(seccion);
  const descriptor = secciones.find((s) => s.id === seccion)!;
  const siguienteApoyo = seccion === "apoyo"
    ? datos?.resultados.find(item => item.estado !== "cancelado" && Boolean(item.fecha && item.fecha >= hoy))?.id
    : undefined;
  const rotacionActual = esRotacion ? datos?.resultados.find(item =>
    item.estado !== "cancelado" && (seccion === "agasajo"
      ? item.fecha === domingo
      : Boolean(item.inicio && item.fin && item.inicio <= hoy && hoy <= item.fin))
  ) : undefined;
  const endpoint = endpoints[seccion];
  const tipo =
    seccion === "entre-semana"
      ? "entre_semana"
      : seccion === "reunion-publica"
        ? "publica"
        : "";
  useEffect(() => {
    if (!endpoint) return;
    const controller = new AbortController();
    // Mantener la cartografía y su vista al refrescar tras cerrar una edición.
    if (seccion !== "territorios") setDatos(null);
    setError("");
    const query = new URLSearchParams({
      ...periodo,
      pagina: String(pagina),
      ...(tipo ? { tipo } : {}),
    });
    const solicitud =
      seccion === "territorios"
        ? obtenerTerritorios(controller.signal)
        : seccion === "exhibidores"
        ? obtenerPaginas(`/api/${endpoint}/?${query}`, controller.signal)
        : obtener<Pagina>(`/api/${endpoint}/?${query}`, controller.signal);
    void solicitud.then(setDatos).catch((e) => {
      if (!controller.signal.aborted)
        setError(
          e instanceof Error ? e.message : "No se pudo consultar el programa.",
        );
    });
    return () => controller.abort();
  }, [endpoint, periodo, pagina, tipo, revision, seccion]);
  function filtrar(d: string, h: string) {
    setDesde(d);
    setHasta(h);
    setPeriodo({ desde: d, hasta: h });
    setMesElegido(d.slice(5, 7));
    setAnioElegido(d.slice(0, 4));
    setErrorFechas("");
    setPagina(1);
    if (filtroFechas.current?.open) {
      filtroFechas.current.open = false;
      filtroFechas.current.querySelector("summary")?.focus();
    }
  }
  function consultarMes() {
    if (!/^[1-9]\d{3}$/.test(anioElegido) || Number(anioElegido) > 9998) {
      setErrorFechas("Ingresá un año válido de cuatro cifras.");
      return;
    }
    const fechas = periodoMes(`${anioElegido}-${mesElegido}-01`);
    filtrar(fechas.desde, fechas.hasta);
  }
  function mes(offset: number) {
    const fechas = periodoMes(periodo.desde, offset);
    filtrar(fechas.desde, fechas.hasta);
  }
  async function siguienteReunion() {
    try {
      const r = await obtener<{ fecha: string | null }>(
        `/api/reuniones/siguiente/${tipo ? `?tipo=${tipo}` : ""}`,
      );
      if (r.fecha) filtrar(r.fecha, r.fecha);
      else setError("No hay una próxima reunión publicada.");
    } catch (e) {
      setError(
        e instanceof Error
          ? e.message
          : "No se pudo consultar la próxima reunión.",
      );
    }
  }
  if (seccion === "territorios")
    return (
      <section
        className="consulta consulta-territorios consulta-mapa"
        aria-labelledby="titulo-seccion"
      >
        <h1 id="titulo-seccion" className="solo-lectores">
          Territorios
        </h1>
        {error && (
          <div className="mapa-aviso aviso error" role="alert">
            {error}{" "}
            <button onClick={() => setRevision((r) => r + 1)}>
              Reintentar
            </button>
          </div>
        )}
        {!datos && !error && (
          <p className="mapa-aviso" role="status">
            Cargando territorios…
          </p>
        )}
        {datos && (
          <MapaTerritorios
            registros={datos.resultados}
            permisos={permisos}
            onLimitesGuardados={() => setRevision(r => r + 1)}
            onEditar={puedeEditar ? (r) => editar(r) : undefined}
            acciones={
              <div className="acciones">
                {puedeCrear && (
                  <button type="button" onClick={() => editar()}>
                    Agregar territorio
                  </button>
                )}
                {[
                  ["manzanas", "Manzanas"],
                  ["trabajos", "Historial de trabajo"],
                  ["campanias", "Campañas"],
                ]
                  .filter(
                    ([t]) => permisos?.edicion?.[t] || permisos?.creacion?.[t],
                  )
                  .map(([tarea, texto]) => (
                    <button
                      type="button"
                      key={tarea}
                      onClick={() => setEdicion({ tarea })}
                    >
                      {texto}
                    </button>
                  ))}
              </div>
            }
          />
        )}
        {edicion && (
          <div
            className="mapa-editor-lateral"
            tabIndex={-1}
            role="region"
            aria-label="Editar datos territoriales"
          >
            <Panel
              contexto={edicion}
              onCerrar={cerrarEdicion}
              onGuardado={() => setRevision((r) => r + 1)}
            />
          </div>
        )}
      </section>
    );
  const recuento = datos && datos.total > 0 && seccion !== "responsabilidades" && seccion !== "exhibidores" && (
    <p className="ayuda recuento">
      {datos.total} {datos.total === 1 ? "registro" : "registros"}
      {datos.total > 50 && ` · Página ${datos.pagina}`}
    </p>
  );
  return (
    <section
      className={`consulta consulta-${seccion}`}
      aria-labelledby="titulo-seccion"
    >
      <header className="encabezado-seccion">
        <a href="#inicio" className="volver no-imprimir">← Volver a la cartelera</a>
        <div className="titulo-consulta">
          <h1 id="titulo-seccion">{descriptor.titulo}</h1>
          <p>{descriptor.descripcion}</p>
        </div>
        {seccion === "mi-ficha" && !esDemostracionPages && (
          <div className="acciones edicion-en-pagina no-imprimir" role="group" aria-label="Seguridad de la cuenta">
            <a className="boton secundario" href="/cuenta/contrasena/">Cambiar contraseña</a>
            <a className="boton secundario" href="/cuenta/codigo/">Código de recuperación</a>
          </div>
        )}
        {seccion !== "mi-ficha" &&
          !(
            edicion?.tarea === "reuniones" && edicion.tipo === "entre_semana"
          ) && (
            <div className="acciones acciones-consulta no-imprimir" role="group" aria-label="Impresión y descarga">
              <button
                className="boton secundario"
                onClick={() => window.print()}
                title="Imprimir" aria-label="Imprimir"
              >
                <svg aria-hidden="true" viewBox="0 0 24 24">
                  <path d="M6 8V3h12v5M6 17H3V8h18v9h-3M6 14h12v7H6zM17 11h1"/>
                </svg>
                <span>Imprimir</span>
              </button>
              {!esDemostracionPages && seccion === "predicacion" && (
                <a
                  className="boton"
                  title="Descargar PDF" aria-label="Descargar PDF"
                  href={`/api/salidas/pdf/?desde=${periodo.desde}&hasta=${periodo.hasta}`}
                >
                  <svg aria-hidden="true" viewBox="0 0 24 24">
                    <path d="M12 3v12m-5-5 5 5 5-5M4 15v5h16v-5"/>
                  </svg>
                  <span>Descargar PDF</span>
                </a>
              )}
            </div>
          )}
        {!edicion && (puedeCrear || puedeEditar || gestionarPersonas) && (
          <div
            className="acciones edicion-en-pagina no-imprimir"
            role="group"
            aria-label="Edición de esta sección"
          >
            {puedeCrear && (
              <button id={tareaPagina === "reuniones" ? "nuevo-programa-cartelera" : undefined}
                className="boton secundario" onClick={() => editar()}>
                {tareaPagina === "reuniones"
                  ? "Nuevo programa"
                  : tareaPagina === "salidas"
                    ? "Preparar semana"
                    : tareaPagina === "exhibidores" ? "Nuevo turno" : "Agregar"}
              </button>
            )}
            {seccion === "entre-semana" && puedeCrear && (
              <ImportarSemanasGuia actualizar={() => setRevision(r => r + 1)}
                editar={puedeEditar ? (id, loteGuia) => setEdicion({ tarea: "reuniones", tipo: "entre_semana", registro: id, loteGuia }) : undefined} />
            )}
            {permisos?.administracion && puedeCrear &&
              (seccion === "entre-semana" || seccion === "reunion-publica" || seccion === "predicacion" || seccion === "exhibidores") &&
              <ImportarPlanilla key={seccion} seccion={seccion} actualizar={() => setRevision(r => r + 1)} />}
            {puedeEditar && tareaPagina && ["anuncios", "reuniones", "salidas", "limpieza", "agasajo", "exhibidores"].includes(tareaPagina) && (
              <button
                type="button"
                id="ver-borradores-cartelera"
                className="boton secundario"
                onClick={verBorradores}
              >
                Ver borradores
              </button>
            )}
            {puedeEditar && puedePublicar && seccion === "anuncios" && (
              <button type="button" id="ver-bajas-anuncios" className="boton secundario"
                onClick={() => setEdicion({ tarea: "anuncios", soloBajas: true })}>
                Ver bajas
              </button>
            )}
            {puedeCrear && paginaDeReuniones && (
              <button type="button" id="usar-programa-base-cartelera" className="boton secundario"
                onClick={() => setEdicion({ tarea: "reuniones", tipo: tipoPagina, elegirBase: true })}>
                Usar programa anterior como base
              </button>
            )}
            {puedeEditar &&
              ["reuniones", "salidas"].includes(tareaPagina || "") && (
                <button
                  className="enlace-boton"
                  onClick={() =>
                    setEdicion({
                      tarea: tareaPagina!,
                      tipo: tipoPagina,
                      fecha: periodo.desde,
                    })
                  }
                >
                  {tareaPagina === "salidas"
                    ? "Editar semana"
                    : "Buscar programas"}
                </button>
              )}
            {gestionarPersonas && (
              <button
                className="enlace-boton no-imprimir"
                onClick={() => setEdicion({ tarea: "personas" })}
              >
                Gestionar personas
              </button>
            )}
          </div>
        )}
      </header>
      {!edicion && paginaDeReuniones && (puedeEditar || puedeCrear) && permisos?.clave_recuperacion && (
        <RecuperacionReunion key={tipoPagina} tipo={tipoPagina} clave={permisos.clave_recuperacion} abrir={copia => setEdicion({
          tarea: "reuniones", tipo: tipoPagina, copia, registro: copia.doc.id, nuevo: !copia.doc.id,
        })} />
      )}
      {!edicion && tareaPagina === "salidas" && puedeEditar && permisos?.clave_recuperacion_salidas && (
        <RecuperacionPredicacion clave={permisos.clave_recuperacion_salidas} abrir={copiaSalidas =>
          setEdicion({ tarea: "salidas", fecha: copiaSalidas.doc.desde, copiaSalidas })} />
      )}
      {!edicion && puedeEditar && paginaDeReuniones && (
        <ProgramasProximos key={seccion} tipo={tipoPagina} revision={revision}
          puedeVerRespuestas={permisos?.participaciones?.reuniones}
          puedeAvisar={permisos?.avisos_reuniones}
          puedePublicar={puedePublicar} puedeRetirar={puedeRetirar}
          busqueda={busquedaProgramas} cambiarBusqueda={setBusquedaProgramas}
          editar={id => setEdicion({ tarea: "reuniones", tipo: tipoPagina, registro: id, desdeListado: true })} />
      )}
      {edicion && (
        <div className="edicion-en-cartelera">
          {edicion.tarea === "reuniones" && !edicion.soloBorradores ? (
            <EditorReunion
              puedeAvisar={permisos?.avisos_reuniones}
              key={`reunion-${edicion.registro || "nuevo"}`}
              puedePublicar={puedePublicar} puedeRetirar={puedeRetirar}
              integrado
              tipo={edicion.tipo || tipoPagina}
              registroInicial={edicion.registro}
              completarPendientes={edicion.completarPendientes}
              desdeBorradores={edicion.desdeBorradores}
              loteGuia={edicion.loteGuia}
              claveRecuperacion={permisos?.clave_recuperacion}
              copiaInicial={edicion.copia}
              nuevoInicial={edicion.nuevo}
              elegirBaseInicial={edicion.elegirBase}
              volver={cerrarEdicion}
              onGuardado={() => setRevision((r) => r + 1)}
            />
          ) : edicion.tarea === "salidas" && !edicion.soloBorradores ? (
            <EditorPredicacion
              integrado
              claveRecuperacion={permisos?.clave_recuperacion_salidas}
              copiaInicial={edicion.copiaSalidas}
              puedeAvisar={permisos?.avisos_salidas}
              puedePublicar={puedePublicar} puedeRetirar={puedeRetirar}
              fechaInicial={edicion.fecha || periodo.desde}
              volver={cerrarEdicion}
              onGuardado={() => setRevision((r) => r + 1)}
            />
          ) : (
            <Panel
              key={edicion.soloBorradores ? "borradores" : "editor"}
              permisos={permisos}
              contexto={edicion}
              onVerBorradores={seccion === "exhibidores" && puedeEditar
                ? () => setEdicion({ tarea: "exhibidores", soloBorradores: true }) : undefined}
              onEditarBorrador={["reuniones", "salidas"].includes(edicion.tarea) ? (r, completarPendientes) => {
                const tipoFila = edicion.tarea === "reuniones" && r !== "nuevo" ? r.datos.tipo : undefined;
                setEdicion({
                  tarea: edicion.tarea,
                  tipo: tipoFila === "entre_semana" || tipoFila === "publica" || tipoFila === "especial"
                    ? tipoFila : edicion.tipo,
                  desdeBorradores: edicion.soloBorradores && edicion.tarea === "reuniones",
                  completarPendientes,
                  nuevo: r === "nuevo",
                  registro: r === "nuevo" ? undefined : r.id,
                  fecha: r === "nuevo" ? periodo.desde : String(r.datos.fecha),
                });
              } : undefined}
              onCerrar={cerrarEdicion}
              onGuardado={() => setRevision((r) => r + 1)}
            />
          )}
        </div>
      )}
      {seccion === "conductores" && (
        <p className="aviso">
          Los borradores son privados. Se editan y publican desde el{" "}
          <a href="/panel/">panel de trabajo</a>.
        </p>
      )}
      {calendario && !edicion && (
        <div className="barra-periodo">
          <details className="fechas-consulta" ref={filtroFechas}>
            <summary>
              <svg className="no-imprimir" aria-hidden="true" viewBox="0 0 24 24">
                <rect x="3" y="5" width="18" height="16" rx="2" />
                <path d="M7 3v4m10-4v4M3 10h18"/>
              </svg>
              <span className="periodo">
                <span className="periodo-completo">
                  {fechaLegible(periodo.desde)}
                  {periodo.desde !== periodo.hasta && ` — ${fechaLegible(periodo.hasta)}`}
                </span>
                <span className="periodo-breve">
                  {formatoBreve.format(new Date(periodo.desde))}
                  {periodo.desde !== periodo.hasta && ` – ${formatoBreve.format(new Date(periodo.hasta))}`}
                </span>
              </span>
              <span className="mas-fechas no-imprimir">Más fechas</span>
            </summary>
            <div className="filtros no-imprimir">
              <div className="acciones acciones-fechas">
                <button className="enlace-boton" onClick={() => filtrar(hoy, hoy)}>Hoy</button>
                <button className="enlace-boton" onClick={() => filtrar(hoy, sumarDias(hoy, 6))}>Próximos 7 días</button>
                <button className="enlace-boton" onClick={() => mes(-1)}>Mes anterior</button>
                <button className="enlace-boton" onClick={() => mes(1)}>Mes siguiente</button>
              </div>
              <form className="selector-mes" onSubmit={(e) => { e.preventDefault(); consultarMes(); }}>
                <label>
                  Mes
                  <select value={mesElegido} onChange={(e) => setMesElegido(e.target.value)}>
                    {nombresMeses.map((nombre, i) => (
                      <option value={String(i + 1).padStart(2, "0")} key={nombre}>{nombre}</option>
                    ))}
                  </select>
                </label>
                <label>
                  Año
                  <input type="text" inputMode="numeric" size={4} maxLength={4}
                    value={anioElegido} onChange={(e) => setAnioElegido(e.target.value)} />
                </label>
                <button type="submit" className="enlace-boton">Consultar mes</button>
              </form>
              <form
                onSubmit={(e) => {
                  e.preventDefault();
                  if (desde > hasta) {
                    setErrorFechas("La fecha «Hasta» debe ser igual o posterior a «Desde».");
                    return;
                  }
                  filtrar(desde, hasta);
                }}
              >
                <label>
                  Desde
                  <input
                    type="date"
                    value={desde}
                    onChange={(e) => setDesde(e.target.value)}
                    required
                  />
                </label>
                <label>
                  Hasta
                  <input
                    type="date"
                    value={hasta}
                    onChange={(e) => setHasta(e.target.value)}
                    required
                  />
                </label>
                <button className="boton" type="submit">
                  Consultar
                </button>
              </form>
              {errorFechas && <p className="aviso error error-filtro-fechas" role="alert">{errorFechas}</p>}
            </div>
          </details>
          {["entre-semana", "reunion-publica", "apoyo"].includes(seccion) && (
            <button className="enlace-boton no-imprimir" onClick={() => void siguienteReunion()}>
              Siguiente reunión
            </button>
          )}
          {recuento}
        </div>
      )}
      {!edicion &&
        (seccion === "mi-ficha" ? (
          <FichaPersonal desde={periodo.desde} hasta={periodo.hasta} />
        ) : (
          <>
            {error && (
              <div className="aviso error" role="alert">
                <p>{error}</p>
                <button
                  className="boton secundario"
                  onClick={() => setRevision((r) => r + 1)}
                >
                  Reintentar
                </button>
              </div>
            )}
            {!datos && !error && <p role="status">Cargando información…</p>}
            {datos && (
              <>
                {rotacionActual && <p className="rotacion-actual">Esta semana le toca al <strong>{rotacionActual.grupo}</strong></p>}
                {!calendario && recuento}
                {datos.resultados.length === 0 && seccion !== "exhibidores" ? (
                  seccion === "predicacion" || seccion === "limpieza" ? (
                    <UltimoProgramaPublicado key={periodo.desde}
                      endpoint={seccion === "predicacion" ? "salidas" : "limpieza"}
                      antesDe={periodo.desde} abrir={filtrar} />
                  ) : <p className="vacio">
                    No hay información publicada para esta consulta.
                  </p>
                ) : seccion === "exhibidores" ? (
                  <CarteleraExhibidores registros={datos.resultados} permisos={permisos} periodo={periodo}
                    actualizado={turno => setDatos(prev => prev && ({ ...prev,
                      resultados: prev.resultados.map(r => r.id === turno.id ? turno : r) }))}
                    editar={puedeEditar && puedePublicar ? editar : undefined}
                    crear={puedeCrear ? horario => setEdicion({ tarea: "exhibidores", nuevo: true, horario }) : undefined} />
                ) : seccion === "responsabilidades" ? (
                  <ResponsabilidadesResumen registros={datos.resultados} editar={puedeEditar ? editar : undefined} />
                ) : (
                  <div className={
                    seccion === "anuncios" ? "cuadricula-anuncios"
                      : seccion === "precursores" ? "programa cuadricula-precursores"
                        : "lista-programas"
                  }>
                    {datos.resultados.map((r) => (
                      <div key={r.id} className="registro-cartelera">
                        {seccion === "anuncios" ? <AnuncioCartelera registro={r} /> : <Programa
                          key={r.id}
                          registro={r}
                          seccion={seccion}
                          permisos={permisos}
                          siguiente={r.id === siguienteApoyo}
                          semanaActual={r.id === rotacionActual?.id}
                        />}
                        {accionesPrograma(r)}
                        {!edicion && puedeEditar && (!esRotacion || r.id > 0) &&
                          (puedePublicar || puedeRetirar || r.estado === "borrador") && (
                          <div className="acciones no-imprimir editar-registro">
                            <button
                              className="enlace-boton"
                              onClick={() => editar(r)}
                            >
                              {!puedePublicar && r.estado !== "borrador" ? "Retirar o cancelar"
                                : tareaPagina === "salidas"
                                ? "Editar esta semana"
                                : integraMiembros ? "Editar grupo e integrantes" : "Editar"}
                            </button>
                          </div>
                        )}
                        {!edicion &&
                          seccion === "grupos" &&
                          permisos?.edicion?.personas && (
                            <div className="no-imprimir">
                              <button type="button" className="enlace-boton"
                                aria-expanded={grupoConFichas === r.id}
                                onClick={() => setGrupoConFichas(grupoConFichas === r.id ? undefined : r.id)}>
                                {grupoConFichas === r.id ? "Cerrar fichas" : "Ver fichas del grupo"}
                              </button>
                              {grupoConFichas === r.id && <FichasGrupo grupo={r.id} desde={periodo.desde} hasta={periodo.hasta} />}
                            </div>
                          )}
                        {!edicion &&
                          seccion === "grupos" &&
                          (permisos?.edicion?.integrantes ||
                            permisos?.creacion?.integrantes) && (
                            <button
                              className="enlace-boton no-imprimir"
                              onClick={() =>
                                setEdicion({
                                  tarea: "integrantes",
                                  grupo: r.id,
                                })
                              }
                            >
                              {integraMiembros ? "Ver pertenencias activas e inactivas" : "Editar integrantes de este grupo"}
                            </button>
                          )}
                      </div>
                    ))}
                  </div>
                )}
                {(pagina > 1 || datos.hay_mas) && (
                  <nav
                    className="acciones paginacion no-imprimir"
                    aria-label="Páginas de resultados"
                  >
                    <button
                      className="boton secundario"
                      disabled={pagina === 1}
                      onClick={() => setPagina((p) => p - 1)}
                    >
                      Anterior
                    </button>
                    <span>Página {pagina}</span>
                    <button
                      className="boton secundario"
                      disabled={!datos.hay_mas}
                      onClick={() => setPagina((p) => p + 1)}
                    >
                      Siguiente
                    </button>
                  </nav>
                )}
              </>
            )}
          </>
        ))}
    </section>
  );
}
