import { useEffect, useRef, useState } from "react";
import { useCambiosPendientes } from "../lib/useCambiosPendientes";
import {
  leerTokenCsrf,
  errorFormulario,
  comprobarRespuestaEdicion,
  mensajeErrorEdicion,
} from "../lib/api";
import { fechaLegible, obtener } from "../lib/cartelera";
import type { Registro } from "../lib/cartelera";
import { colorSeccion } from "../lib/presentacionReunion";
import { Programa } from "./Programa";
import { SelectorPersonaIntegrado as SelectorPersona } from "./SelectorPersonaIntegrado";
import { ImportadorGuia } from "./ImportadorGuia";
import { BotonEditar, BotonSeleccion } from "./RenglonAdministrativo";
import { firmaReunion } from "../lib/cambiosEdicion";
import { useRenglonPrograma } from "../lib/useRenglonPrograma";
import { HojaVidaMinisterio } from "./HojaVidaMinisterio";

type Persona = { id: number; nombre: string; activo: boolean };
type Puesto = {
  id?: number | null;
  rol: string;
  persona: number | null;
  requerido: boolean | null;
};
type Parte = {
  id?: number | null;
  seccion: string;
  tipo_actividad: string;
  titulo: string;
  texto: string;
  duracion_minutos: number | null;
  asignaciones: Puesto[];
};
export type Documento = {
  id?: number;
  version?: string;
  estado: string;
  fecha: string;
  hora: string;
  tipo: string;
  titulo: string;
  notas: string;
  acceso_virtual?: string;
  usa_imagenes: boolean;
  partes: Parte[];
  apoyos: { funcion: string; persona: number }[];
};
type Catalogo = {
  puede_acceso_virtual: boolean;
  registros: { id: number; fecha: string; titulo: string; estado: string }[];
  personas: Persona[];
  tipos: [string, string][];
  funciones: [string, string][];
};
const seccionesVida = [
  "Encabezado",
  "Apertura",
  "Tesoros de la Biblia",
  "Seamos mejores maestros",
  "Nuestra vida cristiana",
  "Cierre",
];

export function EditorReunion({
  tipo,
  volver,
  integrado = false,
  registroInicial,
  onGuardado,
}: {
  tipo: "entre_semana" | "publica" | "especial";
  volver: () => void;
  integrado?: boolean;
  registroInicial?: number;
  onGuardado?: () => void;
}) {
  const [catalogo, setCatalogo] = useState<Catalogo | null>(null);
  const [doc, setDoc] = useState<Documento | null>(null);
  // Huella de la última lectura/guardado, no una segunda copia editable.
  const guardado = useRef<string | null>(null);
  const [dirty, setDirty] = useState(false);
  const [error, setError] = useState("");
  const [erroresCampos, setErroresCampos] = useState<unknown>(null);
  const avisoError = useRef<HTMLDivElement>(null);
  const zonaTrabajo = useRef<HTMLDivElement>(null);
  const [mensaje, setMensaje] = useState("");
  const [busy, setBusy] = useState(false);
  const [preview, setPreview] = useState<Registro | null>(null);
  const [textos, setTextos] = useState(false);
  const [canciones, setCanciones] = useState(false);
  const [revision, setRevision] = useState(0);
  const ultimoPuesto = useRef<{ actividad: number; puesto: number } | null>(
    null,
  );
  const [buscarPrograma, setBuscarPrograma] = useState("");
  const [estadoPrograma, setEstadoPrograma] = useState("");
  const [fechaDesde, setFechaDesde] = useState("");
  const [fechaHasta, setFechaHasta] = useState("");
  const [cargandoRegistro, setCargandoRegistro] = useState(
    Boolean(registroInicial),
  );
  const [revisionEntrada, setRevisionEntrada] = useState(0);
  useEffect(() => {
    if (!registroInicial) return;
    const controller = new AbortController();
    setCargandoRegistro(true);
    setError("");
    void obtener<Documento>(
      `/api/editores/reuniones/${registroInicial}/`,
      controller.signal,
    )
      .then((documento) => {
        guardado.current = firmaReunion(documento);
        setDoc(documento);
        setDirty(false);
      })
      .catch((e: Error) => {
        if (!controller.signal.aborted) setError(e.message);
      })
      .finally(() => {
        if (!controller.signal.aborted) setCargandoRegistro(false);
      });
    return () => controller.abort();
  }, [registroInicial, revisionEntrada]);
  const nombre =
    tipo === "entre_semana"
      ? "Vida y Ministerio Cristianos"
      : tipo === "publica"
        ? "Reunión Pública"
        : "Reunión especial";
  const secciones =
    tipo === "entre_semana"
      ? seccionesVida
      : ["Encabezado", "Apertura", "Discurso público", "Estudio", "Cierre"];
  useEffect(() => {
    const controller = new AbortController();
    setError("");
    void obtener<Catalogo>(
      `/api/editores/reuniones/?tipo=${tipo}`,
      controller.signal,
    )
      .then(setCatalogo)
      .catch((e: Error) => {
        if (!controller.signal.aborted) setError(e.message);
      });
    return () => controller.abort();
  }, [tipo, revision]);
  useCambiosPendientes(dirty);
  const tieneDocumento = Boolean(doc);
  useEffect(() => {
    if (tipo === "entre_semana" && tieneDocumento) {
      zonaTrabajo.current?.focus({ preventScroll: true });
      zonaTrabajo.current?.scrollIntoView({ block: "start" });
    }
  }, [tipo, tieneDocumento]);
  useEffect(() => {
    if (error && !busy) enfocarBloque(avisoError.current);
  }, [error, busy]);
  function cambiar(nuevo: Documento) {
    setDoc(nuevo);
    setDirty(!nuevo.id || firmaReunion(nuevo) !== guardado.current);
    setPreview(null);
    setMensaje("");
  }
  function descartar() {
    return !dirty || window.confirm("Hay cambios sin guardar. ¿Descartarlos?");
  }
  function crear(plantilla = false) {
    if (!descartar()) return;
    ultimoPuesto.current = null;
    guardado.current = null;
    setDoc({
      estado: "borrador",
      fecha: "",
      hora:
        tipo === "entre_semana" ? "19:30" : tipo === "publica" ? "10:00" : "",
      tipo,
      titulo: nombre,
      notas: "",
      acceso_virtual: "",
      usa_imagenes: false,
      partes: [],
      apoyos: [],
    });
    setDirty(true);
    setError("");
    setErroresCampos(null);
    setPreview(null);
    setMensaje(
      plantilla
        ? "Plantilla flexible: agrega las actividades de cada sección. Aún no hay cantidades, canciones ni roles obligatorios definidos."
        : "Programa vacío. Completa fecha y hora antes de guardar.",
    );
  }
  async function abrir(id: number, base = false) {
    if (!descartar()) return;
    ultimoPuesto.current = null;
    try {
      const d = await obtener<Documento>(`/api/editores/reuniones/${id}/`);
      guardado.current = base ? null : firmaReunion(d);
      setDoc(
        base
          ? {
              ...d,
              id: undefined,
              version: undefined,
              estado: "borrador",
              fecha: "",
              titulo: nombre,
              notas: textos ? d.notas : "",
              acceso_virtual: "",
              apoyos: [],
              partes: d.partes.map((p) => ({
                ...p,
                id: undefined,
                titulo:
                  p.tipo_actividad === "cancion"
                    ? canciones
                      ? p.titulo
                      : ""
                    : textos
                      ? p.titulo
                      : "",
                texto:
                  p.tipo_actividad === "cancion"
                    ? canciones
                      ? p.texto
                      : ""
                    : textos
                      ? p.texto
                      : "",
                asignaciones: p.asignaciones.map((a) => ({
                  rol: a.rol,
                  persona: null,
                  requerido: a.requerido ?? null,
                })),
              })),
            }
          : d,
      );
      setDirty(base);
      setPreview(null);
      setError("");
      setErroresCampos(null);
      setMensaje(
        base
          ? "Nueva copia independiente: completa otra fecha. El original permanece intacto."
          : "",
      );
    } catch (e) {
      setError((e as Error).message);
    }
  }
  async function enviar(accion: string): Promise<boolean> {
    if (!doc) return false;
    const pregunta =
      accion === "corregir"
        ? "¿Sustituir el contenido publicado por esta corrección?"
        : accion === "retirar"
          ? "¿Retirar este programa de la cartelera? No se guardarán otros cambios pendientes."
          : accion === "cancelar"
            ? "¿Mostrar esta reunión como cancelada? No se guardarán otros cambios pendientes."
            : "¿Publicar el programa revisado?";
    const avisoApoyo =
      ["publicar", "corregir"].includes(accion) && apoyosPendientes.length
        ? `\nHay ${apoyosPendientes.length} funciones de apoyo sin asignar. Revisa cuáles corresponden a esta reunión; no todas son obligatorias.`
        : "";
    if (
      ["publicar", "corregir", "retirar", "cancelar"].includes(accion) &&
      !window.confirm(pregunta + avisoApoyo)
    )
      return false;
    setBusy(true);
    setError("");
    setErroresCampos(null);
    try {
      const { id, version, estado: _estado, ...datos } = doc;
      if (!catalogo?.puede_acceso_virtual) delete datos.acceso_virtual;
      const response = await fetch(
        accion === "previsualizar"
          ? "/api/editores/reuniones/previsualizar/"
          : `/api/editores/reuniones/${id ? `${id}/` : ""}`,
        {
          method: accion === "previsualizar" || !id ? "POST" : "PUT",
          credentials: "same-origin",
          headers: {
            "Content-Type": "application/json",
            "X-CSRFToken": leerTokenCsrf(),
            ...(version ? { "If-Match": version } : {}),
          },
          body: JSON.stringify({ ...datos, accion }),
        },
      );
      comprobarRespuestaEdicion(response);
      const result = await response.json();
      if (!response.ok) {
        setErroresCampos(result);
        // Actualizar opciones/lista, conservando el documento y su versión local.
        if (response.status === 409) setRevision((r) => r + 1);
        throw new Error(
          response.status === 409 ? result.detail : errorFormulario(result),
        );
      }
      if (accion === "previsualizar") setPreview(result as Registro);
      else {
        guardado.current = firmaReunion(result);
        setDoc(result as Documento);
        setDirty(false);
        setPreview(null);
        setMensaje("Programa guardado correctamente.");
        setRevision((r) => r + 1);
        onGuardado?.();
        if (
          renglon.activo !== null &&
          ["borrador", "publicar", "corregir"].includes(accion)
        ) {
          renglon.finalizar();
        }
      }
      return true;
    } catch (e) {
      setError(mensajeErrorEdicion(e));
      return false;
    } finally {
      setBusy(false);
    }
  }
  function parte(index: number, value: Parte) {
    if (doc)
      cambiar({
        ...doc,
        partes: doc.partes.map((p, i) => (i === index ? value : p)),
      });
  }
  const renglon = useRenglonPrograma(
    doc?.partes || [],
    doc?.version,
    parte,
    () => enviar(doc?.estado === "publicado" ? "corregir" : "borrador"),
    (partes) => {
      if (doc) cambiar({ ...doc, partes });
    },
  );
  function volverDeVistaPrevia() {
    setPreview(null);
    requestAnimationFrame(() => {
      if (renglon.activo === null) {
        enfocarBloque(zonaTrabajo.current);
        return;
      }
      const bloque = document.getElementById(
        `actividad-editor-${renglon.activo}`,
      );
      enfocarBloque(bloque);
      bloque
        ?.querySelector<HTMLElement>(
          'input:not([type="hidden"]), select, textarea, button:not(:disabled)',
        )
        ?.focus({ preventScroll: true });
    });
  }
  function agregar(seccion: string) {
    if (doc)
      cambiar({
        ...doc,
        partes: [
          ...doc.partes,
          {
            seccion,
            tipo_actividad: "otra",
            titulo: "",
            texto: "",
            duracion_minutos: null,
            asignaciones: [],
          },
        ],
      });
  }
  function mover(index: number, offset: number) {
    if (!doc || index + offset < 0 || index + offset >= doc.partes.length)
      return;
    const partes = [...doc.partes];
    [partes[index], partes[index + offset]] = [
      partes[index + offset],
      partes[index],
    ];
    cambiar({ ...doc, partes });
  }
  const publicado = doc?.estado === "publicado";
  const apoyosPendientes = (catalogo?.funciones || []).filter(
    ([funcion]) => !doc?.apoyos.some((a) => a.funcion === funcion),
  );
  const puestosPendientes = (doc?.partes || []).flatMap((p, actividad) =>
    p.asignaciones.flatMap((a, puesto) =>
      a.persona === null ? [{ actividad, puesto }] : [],
    ),
  );
  function siguientePuestoPendiente() {
    const actual = ultimoPuesto.current;
    const siguiente =
      puestosPendientes.find(
        (p) =>
          !actual ||
          p.actividad > actual.actividad ||
          (p.actividad === actual.actividad && p.puesto > actual.puesto),
      ) || puestosPendientes[0];
    if (!siguiente) return;
    const bloque = document.getElementById(
      `puesto-editor-${siguiente.actividad}-${siguiente.puesto}`,
    );
    enfocarBloque(bloque);
    const control = bloque?.querySelector<HTMLElement>(
      'input[role="combobox"], select, .admin-seleccion',
    );
    if (control instanceof HTMLButtonElement && control.disabled) {
      setError(
        "Guarda o cancela la actividad en edición antes de pasar a otra.",
      );
      return;
    }
    control?.focus({ preventScroll: true });
    if (control instanceof HTMLButtonElement) control.click();
    ultimoPuesto.current = siguiente;
  }
  const revisionActividades = (doc?.partes || [])
    .map((p, indice) => {
      const pendientes = p.asignaciones.filter(
        (a) => a.persona === null,
      ).length;
      const avisos = [
        ...(p.asignaciones.some((a) => a.requerido == null)
          ? ["puestos por clasificar"]
          : []),
        ...(p.asignaciones.some(
          (a) => a.requerido === true && a.persona === null,
        )
          ? ["puesto requerido sin participante"]
          : []),
        ...(pendientes
          ? [`${pendientes} puesto${pendientes === 1 ? "" : "s"} sin asignar`]
          : []),
        ...(p.tipo_actividad === "sin_clasificar"
          ? ["tipo sin clasificar"]
          : []),
        ...(p.tipo_actividad !== "informativa" && p.duracion_minutos === null
          ? ["duración sin definir"]
          : []),
      ];
      return { indice, titulo: p.titulo || p.seccion || "Actividad", avisos };
    })
    .filter((r) => r.avisos.length > 0);
  function irAActividad(indice: number) {
    const actividad = document.getElementById(`actividad-editor-${indice}`);
    enfocarBloque(actividad);
  }
  function enfocarBloque(bloque: HTMLElement | null) {
    if (!bloque) return;
    const barra = bloque
      .closest(".editor-programa")
      ?.querySelector(".barra-editor");
    const margen =
      barra instanceof HTMLElement &&
      getComputedStyle(barra).position === "sticky"
        ? barra.offsetHeight + 24
        : 16;
    bloque.style.scrollMarginTop = `${margen}px`;
    bloque.focus({ preventScroll: true });
    bloque.scrollIntoView({ block: "start", behavior: "auto" });
  }
  const seccionesPresentes = (doc?.partes || []).reduce<
    {
      nombre: string;
      indice: number;
      cantidad: number;
    }[]
  >((lista, p, indice) => {
    const nombre = p.seccion.trim() || "Sin sección";
    const existente = lista.find((s) => s.nombre === nombre);
    if (existente) existente.cantidad += 1;
    else lista.push({ nombre, indice, cantidad: 1 });
    return lista;
  }, []);
  function irASeccion(destino: string) {
    if (!destino) return;
    if (destino === "datos" || destino === "apoyo") {
      const bloque = document.getElementById(`${destino}-programa-editor`);
      if (bloque instanceof HTMLDetailsElement) bloque.open = true;
      enfocarBloque(bloque);
    } else irAActividad(Number(destino));
  }
  const normalizar = (texto: string) =>
    texto
      .normalize("NFD")
      .replace(/[\u0300-\u036f]/g, "")
      .toLocaleLowerCase("es");
  const periodoInvalido = Boolean(
    fechaDesde && fechaHasta && fechaDesde > fechaHasta,
  );
  const programasVisibles = (catalogo?.registros || []).filter(
    (r) =>
      !periodoInvalido &&
      (!estadoPrograma || r.estado === estadoPrograma) &&
      (!fechaDesde || r.fecha >= fechaDesde) &&
      (!fechaHasta || r.fecha <= fechaHasta) &&
      normalizar(`${r.titulo} ${r.fecha} ${fechaLegible(r.fecha)}`).includes(
        normalizar(buscarPrograma.trim()),
      ),
  );
  const referencia = doc?.partes.find(
    (p) => p.seccion === "Encabezado" && p.tipo_actividad === "informativa",
  );
  const horarios: string[] = [];
  let minutos: number | null = doc?.hora
    ? Number(doc.hora.slice(0, 2)) * 60 + Number(doc.hora.slice(3, 5))
    : null;
  for (const p of doc?.partes || []) {
    horarios.push(
      p.tipo_actividad === "informativa"
        ? "Sin tiempo"
        : minutos === null
          ? "Horario pendiente"
          : `${String(Math.floor(minutos / 60) % 24).padStart(2, "0")}:${String(minutos % 60).padStart(2, "0")}${minutos >= 1440 ? " (+1 día)" : ""}`,
    );
    if (p.tipo_actividad !== "informativa")
      minutos =
        minutos !== null && p.duracion_minutos !== null
          ? minutos + p.duracion_minutos
          : null;
  }
  let semana = "Fecha por completar";
  if (doc?.fecha) {
    const fecha = new Date(`${doc.fecha}T00:00:00Z`);
    const inicio = new Date(fecha);
    inicio.setUTCDate(fecha.getUTCDate() - ((fecha.getUTCDay() + 6) % 7));
    const fin = new Date(inicio);
    fin.setUTCDate(inicio.getUTCDate() + 6);
    semana = `${inicio.toISOString().slice(0, 10)} a ${fin.toISOString().slice(0, 10)}`;
  }
  return (
    <section
      className={`editor-programa admin-figma ${tipo === "entre_semana" && preview ? "editor-tiene-preview" : "no-imprimir"} ${tipo === "entre_semana" ? "editor-visual-vida" : ""} ${integrado ? "edicion-contextual" : ""}`}
    >
      {integrado ? (
        <h2>{doc ? "Editar programa" : "Preparar programa"}</h2>
      ) : (
        <h1>{nombre}</h1>
      )}
      <button
        className="enlace-boton"
        onClick={() => {
          if (descartar()) volver();
        }}
      >
        {integrado
          ? "Volver a la cartelera de esta sección"
          : "← Volver al panel"}
      </button>
      {error && (
        <div
          ref={avisoError}
          className="aviso error"
          role="alert"
          tabIndex={-1}
        >
          Hay un problema: {error}
          {(!catalogo || (registroInicial && !doc)) && (
            <button
              type="button"
              className="enlace-boton"
              onClick={() => {
                if (!catalogo) setRevision((r) => r + 1);
                if (registroInicial && !doc) setRevisionEntrada((r) => r + 1);
              }}
            >
              Reintentar carga
            </button>
          )}
        </div>
      )}
      {mensaje && (!doc || dirty) && <p role="status">{mensaje}</p>}
      {!catalogo && !error && <p>Cargando programas y participantes…</p>}
      {cargandoRegistro && <p role="status">Abriendo este programa…</p>}
      {catalogo && !doc && !cargandoRegistro && (
        <>
          {tipo === "entre_semana" && (
            <ImportadorGuia
              onPreparado={(programa) => {
                ultimoPuesto.current = null;
                cambiar(programa);
                setError("");
                setErroresCampos(null);
                setMensaje(
                  "Semana preparada desde la Guía. Revisa contenido y puestos; guarda explícitamente como borrador.",
                );
              }}
            />
          )}
          <div className="acciones">
            <button className="boton" onClick={() => crear()}>
              Programa vacío
            </button>
            <button className="boton secundario" onClick={() => crear(true)}>
              Desde plantilla flexible
            </button>
          </div>
          <details>
            <summary>Opciones para usar un programa anterior como base</summary>
            <label>
              <input
                type="checkbox"
                checked={textos}
                onChange={(e) => setTextos(e.target.checked)}
              />
              Conservar temas, referencias y notas públicas
            </label>
            <label>
              <input
                type="checkbox"
                checked={canciones}
                onChange={(e) => setCanciones(e.target.checked)}
              />
              Conservar canciones
            </label>
            <p>
              Por defecto solo se conservan estructura, roles, hora y
              duraciones. Personas e información privada no se copian.
            </p>
          </details>
          <fieldset className="filtros-programas">
            <legend>Buscar un programa existente</legend>
            <div className="editor-cabecera">
              <label>
                Título o fecha
                <input
                  type="search"
                  value={buscarPrograma}
                  onChange={(e) => setBuscarPrograma(e.target.value)}
                  placeholder="Ej.: octubre o 2026-10-18"
                />
              </label>
              <label>
                Estado del programa
                <select
                  value={estadoPrograma}
                  onChange={(e) => setEstadoPrograma(e.target.value)}
                >
                  <option value="">Todos</option>
                  <option value="borrador">Borradores</option>
                  <option value="publicado">Publicados</option>
                  <option value="cancelado">Cancelados</option>
                </select>
              </label>
              <label>
                Desde la fecha
                <input
                  type="date"
                  value={fechaDesde}
                  onChange={(e) => setFechaDesde(e.target.value)}
                />
              </label>
              <label>
                Hasta la fecha
                <input
                  type="date"
                  value={fechaHasta}
                  onChange={(e) => setFechaHasta(e.target.value)}
                />
              </label>
            </div>
            <button
              onClick={() => {
                setBuscarPrograma("");
                setEstadoPrograma("");
                setFechaDesde("");
                setFechaHasta("");
              }}
            >
              Limpiar filtros
            </button>
            {periodoInvalido ? (
              <p role="alert">
                La fecha final debe ser igual o posterior a la inicial.
              </p>
            ) : (
              <p role="status">
                {programasVisibles.length} de {catalogo.registros.length}{" "}
                programas cargados.
                {programasVisibles.length === 0 &&
                  " No hay programas que coincidan. Prueba otras fechas o limpia los filtros."}
              </p>
            )}
          </fieldset>
          {programasVisibles.map((r) => (
            <article className="programa" key={r.id}>
              <h2>{r.titulo}</h2>
              <p>
                {fechaLegible(r.fecha)} · {r.estado}
              </p>
              <div className="acciones">
                <button onClick={() => void abrir(r.id)}>Editar</button>
                <button onClick={() => void abrir(r.id, true)}>
                  Usar como base
                </button>
              </div>
            </article>
          ))}
          <p className="ayuda">
            Se muestran los 100 programas más recientes. El panel general
            conserva el histórico completo.
          </p>
        </>
      )}
      {doc && (
        <fieldset disabled={busy}>
          <div
            ref={zonaTrabajo}
            tabIndex={-1}
            className="barra-editor"
            role="group"
            aria-label="Guardar y revisar el programa"
          >
            <p role="status">
              {doc.estado} ·{" "}
              {dirty ? "Cambios sin guardar" : mensaje || "Guardado"}
              {publicado && " · La versión publicada sigue visible"}
            </p>
            <div className="acciones">
              {(!integrado || !registroInicial) && (
                <button
                  onClick={() => {
                    if (descartar()) {
                      setDoc(null);
                      setPreview(null);
                      setDirty(false);
                      setError("");
                      setMensaje("");
                      setRevision((r) => r + 1);
                    }
                  }}
                >
                  Elegir otro programa
                </button>
              )}
              {!publicado && doc.estado !== "cancelado" && (
                <button
                  className="boton"
                  onClick={() => void enviar("borrador")}
                >
                  Guardar borrador
                </button>
              )}
              <button onClick={() => void enviar("previsualizar")}>
                Vista previa
              </button>
              {doc.estado !== "cancelado" && (
                <button
                  className="boton"
                  onClick={() =>
                    void enviar(publicado ? "corregir" : "publicar")
                  }
                >
                  {publicado ? "Publicar corrección" : "Publicar"}
                </button>
              )}
            </div>
            {!preview && (
              <button
                className="enlace-boton"
                disabled={puestosPendientes.length === 0}
                title="Recorre los puestos sin persona de las actividades; el apoyo se prepara en su bloque."
                onClick={siguientePuestoPendiente}
              >
                {puestosPendientes.length
                  ? `${tipo === "entre_semana" ? "Siguiente puesto sin persona (incluye opcionales)" : "Siguiente puesto pendiente"} · ${puestosPendientes.length}`
                  : "Sin puestos pendientes en las actividades"}
              </button>
            )}
            {!preview && (
              <label className="salto-seccion">
                Ir a sección
                <select value="" onChange={(e) => irASeccion(e.target.value)}>
                  <option value="">Elegir destino…</option>
                  <option value="datos">Datos generales</option>
                  {seccionesPresentes.map((s) => (
                    <option key={s.nombre} value={s.indice}>
                      {s.nombre} · {s.cantidad}{" "}
                      {s.cantidad === 1 ? "actividad" : "actividades"}
                    </option>
                  ))}
                  <option value="apoyo">Asignaciones de apoyo</option>
                </select>
              </label>
            )}
          </div>
          {!preview && apoyosPendientes.length > 0 && (
            <p className="ayuda" role="status">
              Apoyo por revisar: {apoyosPendientes.length} funciones sin
              asignar. Revisa cuáles corresponden a esta reunión; no todas son
              obligatorias.{" "}
              <button
                className="enlace-boton"
                onClick={() => irASeccion("apoyo")}
              >
                Revisar apoyo
              </button>
            </p>
          )}
          {preview ? (
            tipo === "entre_semana" ? null : (
              <>
                <p className="aviso">
                  Vista previa; estos cambios no se han publicado. Los puestos
                  vacíos permanecen pendientes.
                </p>
                <Programa
                  registro={preview}
                  seccion="reunion-publica"
                  permisos={null}
                />
                <button onClick={volverDeVistaPrevia}>Volver a editar</button>
              </>
            )
          ) : (
            <>
              {tipo === "entre_semana" && catalogo ? (
                <HojaVidaMinisterio
                  doc={doc}
                  personas={catalogo.personas}
                  tipos={catalogo.tipos}
                  funciones={catalogo.funciones}
                  horarios={horarios}
                  cambiar={cambiar}
                  renglon={renglon}
                  error={error}
                  onError={setError}
                  erroresCampos={erroresCampos}
                  semana={semana}
                  puedePrivado={catalogo.puede_acceso_virtual}
                />
              ) : (
                <>
                  {integrado && doc.id && (
                    <>
                      <h3>{doc.titulo}</h3>
                      <p>
                        {fechaLegible(doc.fecha)} · {doc.hora.slice(0, 5)}
                      </p>
                    </>
                  )}
                  <details
                    id="datos-programa-editor"
                    tabIndex={-1}
                    open={!integrado || !doc.id}
                    className="datos-programa"
                  >
                    <summary>Fecha, referencia y datos del programa</summary>
                    <div className="editor-cabecera">
                      <p>Semana: {semana}</p>
                      {tipo === "entre_semana" && (
                        <label>
                          Referencia semanal
                          <input
                            value={referencia?.texto || ""}
                            onChange={(e) => {
                              const partes = referencia
                                ? doc.partes.map((p) =>
                                    p === referencia
                                      ? { ...p, texto: e.target.value }
                                      : p,
                                  )
                                : [
                                    {
                                      seccion: "Encabezado",
                                      tipo_actividad: "informativa",
                                      titulo: "Referencia semanal",
                                      texto: e.target.value,
                                      duracion_minutos: null,
                                      asignaciones: [],
                                    },
                                    ...doc.partes,
                                  ];
                              cambiar({ ...doc, partes });
                            }}
                          />
                        </label>
                      )}
                      <label>
                        Fecha efectiva
                        <input
                          type="date"
                          value={doc.fecha}
                          onChange={(e) =>
                            cambiar({ ...doc, fecha: e.target.value })
                          }
                        />
                      </label>
                      <label>
                        Hora de inicio
                        <input
                          type="time"
                          value={doc.hora.slice(0, 5)}
                          onChange={(e) =>
                            cambiar({ ...doc, hora: e.target.value })
                          }
                        />
                      </label>
                      <label>
                        Título
                        <input
                          value={doc.titulo}
                          onChange={(e) =>
                            cambiar({ ...doc, titulo: e.target.value })
                          }
                        />
                      </label>
                      <label>
                        Notas públicas
                        <textarea
                          value={doc.notas}
                          onChange={(e) =>
                            cambiar({ ...doc, notas: e.target.value })
                          }
                        />
                      </label>
                    </div>
                  </details>
                  <p>
                    Horarios previstos:{" "}
                    {minutos === null
                      ? "fin pendiente; faltan hora o duraciones"
                      : `fin ${String(Math.floor(minutos / 60) % 24).padStart(2, "0")}:${String(minutos % 60).padStart(2, "0")}${minutos >= 1440 ? " del día siguiente" : ""}`}
                    . Se confirman en la vista previa validada por Django.
                  </p>
                  <nav className="acciones" aria-label="Agregar actividades">
                    {secciones.map((s) => (
                      <button
                        key={s}
                        disabled={renglon.activo !== null}
                        onClick={() => agregar(s)}
                      >
                        + {s}
                      </button>
                    ))}
                  </nav>
                  {revisionActividades.length > 0 && (
                    <details className="revision-programa">
                      <summary>
                        Revisión rápida · {revisionActividades.length}{" "}
                        {revisionActividades.length === 1
                          ? "actividad"
                          : "actividades"}{" "}
                        con información por revisar
                      </summary>
                      <p className="ayuda">
                        Estos avisos ayudan a preparar el programa. Las
                        duraciones y los tipos pueden quedar pendientes.
                        Clasifica los puestos y completa los necesarios antes de
                        publicar.
                      </p>
                      <ul>
                        {revisionActividades.map((r) => (
                          <li key={r.indice}>
                            <button
                              className="enlace-boton"
                              onClick={() => irAActividad(r.indice)}
                            >
                              Actividad {r.indice + 1} · {r.titulo}
                            </button>
                            <span className="ayuda">
                              {" "}
                              — {r.avisos.join("; ")}
                            </span>
                          </li>
                        ))}
                      </ul>
                    </details>
                  )}
                  {doc.partes.map((p, i) => (
                    <article
                      id={`actividad-editor-${i}`}
                      tabIndex={-1}
                      className={`programa actividad-editor seccion-${colorSeccion(p.seccion.trim())}`}
                      key={p.id || `n${i}`}
                    >
                      <h2>
                        Actividad {i + 1} · {p.seccion}
                      </h2>
                      <p>{horarios[i]}</p>
                      {renglon.activo !== i ? (
                        <>
                          <div className="admin-renglon-cabecera">
                            <h3>{p.titulo || "Tema pendiente"}</h3>
                            <BotonEditar
                              etiqueta={`Editar actividad ${i + 1}`}
                              disabled={renglon.activo !== null}
                              onClick={() => renglon.abrir(i)}
                            />
                          </div>
                          <p className="texto-multilinea">{p.texto}</p>
                          <p>
                            {p.duracion_minutos == null
                              ? "Duración pendiente"
                              : `${p.duracion_minutos} min`}
                          </p>
                          <dl className="admin-valores">
                            {p.asignaciones.map((a, j) => (
                              <div
                                key={a.id || j}
                                id={`puesto-editor-${i}-${j}`}
                                tabIndex={-1}
                              >
                                <dt>{a.rol}</dt>
                                <dd>
                                  <BotonSeleccion
                                    etiqueta={`Seleccionar ${a.rol} de actividad ${i + 1}`}
                                    valor={
                                      catalogo?.personas.find(
                                        (v) => v.id === a.persona,
                                      )?.nombre || "Sin asignar"
                                    }
                                    disabled={renglon.activo !== null}
                                    onClick={() => {
                                      renglon.abrir(i);
                                      requestAnimationFrame(() => {
                                        const selector = document
                                          .getElementById(
                                            `puesto-editor-${i}-${j}`,
                                          )
                                          ?.querySelector<HTMLInputElement>(
                                            'input[role="combobox"]',
                                          );
                                        selector?.focus();
                                        selector?.click();
                                      });
                                    }}
                                  />
                                  <small>
                                    {" "}
                                    ·{" "}
                                    {a.requerido == null
                                      ? "Por definir"
                                      : a.requerido
                                        ? "Necesario"
                                        : "Opcional"}
                                  </small>
                                </dd>
                              </div>
                            ))}
                          </dl>
                        </>
                      ) : (
                        <>
                          <div className="editor-cabecera">
                            <details
                              open={!integrado}
                              className="formato-actividad"
                            >
                              <summary>
                                Formato:{" "}
                                {catalogo?.tipos.find(
                                  ([v]) => v === p.tipo_actividad,
                                )?.[1] || p.tipo_actividad}
                              </summary>
                              <label>
                                Sección
                                <input
                                  list="secciones-programa"
                                  value={p.seccion}
                                  onChange={(e) =>
                                    parte(i, { ...p, seccion: e.target.value })
                                  }
                                />
                              </label>
                              <label>
                                Tipo de actividad
                                <select
                                  value={p.tipo_actividad}
                                  onChange={(e) =>
                                    parte(i, {
                                      ...p,
                                      tipo_actividad: e.target.value,
                                      duracion_minutos:
                                        e.target.value === "informativa"
                                          ? null
                                          : p.duracion_minutos,
                                    })
                                  }
                                >
                                  {catalogo?.tipos.map(([v, t]) => (
                                    <option key={v} value={v}>
                                      {t}
                                    </option>
                                  ))}
                                </select>
                              </label>
                            </details>
                            <label>
                              {p.tipo_actividad === "cancion"
                                ? "Canción: número o referencia"
                                : tipo === "publica" &&
                                    p.seccion === "Discurso público"
                                  ? "Tema del discurso"
                                  : "Tema o referencia principal"}
                              <input
                                value={p.titulo}
                                onChange={(e) =>
                                  parte(i, { ...p, titulo: e.target.value })
                                }
                              />
                            </label>
                            <label>
                              Referencia o detalle adicional
                              <textarea
                                value={p.texto}
                                onChange={(e) =>
                                  parte(i, { ...p, texto: e.target.value })
                                }
                              />
                            </label>
                            {p.tipo_actividad !== "informativa" && (
                              <label>
                                Minutos (vacío = pendiente)
                                <input
                                  type="number"
                                  min="1"
                                  step="1"
                                  value={p.duracion_minutos ?? ""}
                                  onChange={(e) =>
                                    parte(i, {
                                      ...p,
                                      duracion_minutos:
                                        e.target.value === ""
                                          ? null
                                          : Number(e.target.value),
                                    })
                                  }
                                />
                              </label>
                            )}
                          </div>
                          {p.asignaciones.map((a, j) => (
                            <div
                              className="editor-cabecera"
                              key={a.id || `p${j}`}
                              id={`puesto-editor-${i}-${j}`}
                              tabIndex={-1}
                              onFocusCapture={() => {
                                ultimoPuesto.current = {
                                  actividad: i,
                                  puesto: j,
                                };
                              }}
                            >
                              <label>
                                Rol
                                <input
                                  value={a.rol}
                                  placeholder="Ej.: Estudiante, Ayudante, Oración…"
                                  onChange={(e) =>
                                    parte(i, {
                                      ...p,
                                      asignaciones: p.asignaciones.map(
                                        (a, k) =>
                                          j === k
                                            ? { ...a, rol: e.target.value }
                                            : a,
                                      ),
                                    })
                                  }
                                />
                              </label>
                              <SelectorPersona
                                etiqueta="Participante"
                                contexto={`Actividad ${i + 1} · ${p.titulo || p.seccion || "Sin tema"} · ${a.rol || `Puesto ${j + 1}`}`}
                                personas={catalogo?.personas || []}
                                valor={a.persona}
                                fechaReferencia={doc.fecha}
                                onChange={(persona) =>
                                  parte(i, {
                                    ...p,
                                    asignaciones: p.asignaciones.map((a, k) =>
                                      j === k ? { ...a, persona } : a,
                                    ),
                                  })
                                }
                              />
                              <label>
                                Necesario para publicar
                                <span className="solo-lectores">
                                  {" "}
                                  · Actividad {i + 1} ·{" "}
                                  {a.rol || `Puesto ${j + 1}`}
                                </span>
                                <select
                                  value={
                                    a.requerido == null
                                      ? "unknown"
                                      : String(a.requerido)
                                  }
                                  onChange={(e) =>
                                    parte(i, {
                                      ...p,
                                      asignaciones: p.asignaciones.map(
                                        (puesto, k) =>
                                          j === k
                                            ? {
                                                ...puesto,
                                                requerido:
                                                  e.target.value === "unknown"
                                                    ? null
                                                    : e.target.value === "true",
                                              }
                                            : puesto,
                                      ),
                                    })
                                  }
                                >
                                  <option value="unknown">Por definir</option>
                                  <option value="true">Sí</option>
                                  <option value="false">No</option>
                                </select>
                              </label>
                              <p className="ayuda">
                                {a.requerido == null
                                  ? "Puesto pendiente de clasificación"
                                  : a.requerido
                                    ? a.persona === null
                                      ? "Puesto requerido e incompleto"
                                      : "Puesto requerido con participante"
                                    : "Puesto opcional"}
                                {a.persona === null && " · Sin participante"}
                              </p>
                              {!publicado && (
                                <button
                                  onClick={() => {
                                    if (
                                      window.confirm(
                                        "¿Quitar este puesto del borrador?",
                                      )
                                    )
                                      parte(i, {
                                        ...p,
                                        asignaciones: p.asignaciones.filter(
                                          (_, k) => k !== j,
                                        ),
                                      });
                                  }}
                                >
                                  Quitar puesto
                                </button>
                              )}
                            </div>
                          ))}
                          <div className="acciones">
                            {(p.tipo_actividad === "demostracion"
                              ? ["Estudiante", "Ayudante"]
                              : p.tipo_actividad === "estudio"
                                ? ["Conductor", "Lector"]
                                : p.tipo_actividad === "oracion"
                                  ? ["Oración"]
                                  : p.tipo_actividad === "expositiva"
                                    ? [
                                        tipo === "publica"
                                          ? "Orador"
                                          : "Encargado",
                                      ]
                                    : ["Participante"]
                            )
                              .filter(
                                (rol) =>
                                  !p.asignaciones.some((a) => a.rol === rol),
                              )
                              .map((rol) => (
                                <button
                                  key={rol}
                                  onClick={() =>
                                    parte(i, {
                                      ...p,
                                      asignaciones: [
                                        ...p.asignaciones,
                                        { rol, persona: null, requerido: null },
                                      ],
                                    })
                                  }
                                >
                                  Agregar {rol}
                                </button>
                              ))}
                            <button
                              onClick={() =>
                                parte(i, {
                                  ...p,
                                  asignaciones: [
                                    ...p.asignaciones,
                                    {
                                      rol: "Participante",
                                      persona: null,
                                      requerido: null,
                                    },
                                  ],
                                })
                              }
                            >
                              Agregar rol/puesto
                            </button>
                            <button
                              disabled={i === 0}
                              onClick={() => {
                                mover(i, -1);
                                renglon.posicionar(i - 1);
                              }}
                            >
                              Subir
                            </button>
                            <button
                              disabled={i === doc.partes.length - 1}
                              onClick={() => {
                                mover(i, 1);
                                renglon.posicionar(i + 1);
                              }}
                            >
                              Bajar
                            </button>
                            {!publicado && (
                              <button
                                onClick={() => {
                                  if (
                                    window.confirm(
                                      "¿Quitar esta actividad y sus puestos del borrador?",
                                    )
                                  )
                                    cambiar({
                                      ...doc,
                                      partes: doc.partes.filter(
                                        (_, j) => i !== j,
                                      ),
                                    });
                                }}
                              >
                                Quitar actividad
                              </button>
                            )}
                          </div>
                          <p className="ayuda">
                            Guardar conserva la transacción del programa
                            completo y todos sus cambios pendientes.
                          </p>
                          <div className="acciones">
                            <button
                              className="boton"
                              onClick={() => void renglon.guardar()}
                            >
                              {publicado
                                ? "Publicar corrección del programa"
                                : "Guardar programa"}
                            </button>
                            <button type="button" onClick={renglon.cancelar}>
                              Cancelar edición
                            </button>
                          </div>
                        </>
                      )}
                    </article>
                  ))}
                  <datalist id="secciones-programa">
                    {secciones.map((s) => (
                      <option key={s} value={s} />
                    ))}
                  </datalist>
                  <details
                    id="apoyo-programa-editor"
                    tabIndex={-1}
                    className="programa"
                    open={!integrado}
                  >
                    <summary>
                      Asignaciones de apoyo · {doc.apoyos.length} asignadas
                      {apoyosPendientes.length > 0 &&
                        ` · ${apoyosPendientes.length} por revisar`}
                    </summary>
                    <label>
                      <input
                        type="checkbox"
                        checked={doc.usa_imagenes}
                        onChange={(e) =>
                          cambiar({ ...doc, usa_imagenes: e.target.checked })
                        }
                      />
                      Usa imágenes
                    </label>
                    {catalogo?.funciones.map(([funcion, titulo]) => {
                      const actual =
                        doc.apoyos.find((a) => a.funcion === funcion)
                          ?.persona || null;
                      return (
                        <SelectorPersona
                          key={funcion}
                          etiqueta={titulo}
                          contexto={`Apoyo · ${doc.fecha || "Fecha pendiente"}`}
                          personas={catalogo.personas}
                          valor={actual}
                          fechaReferencia={doc.fecha}
                          pendiente="Sin asignar"
                          onChange={(persona) => {
                            if (persona === null && publicado) {
                              setError(
                                "No se puede quitar apoyo de un publicado; retíralo explícitamente a borrador primero.",
                              );
                              return;
                            }
                            cambiar({
                              ...doc,
                              apoyos: [
                                ...doc.apoyos.filter(
                                  (a) => a.funcion !== funcion,
                                ),
                                ...(persona !== null
                                  ? [{ funcion, persona }]
                                  : []),
                              ],
                            });
                          }}
                        />
                      );
                    })}
                  </details>
                  {catalogo?.puede_acceso_virtual && (
                    <details>
                      <summary>Información restringida</summary>
                      <label>
                        Acceso virtual (no se publica)
                        <textarea
                          value={doc.acceso_virtual ?? ""}
                          onChange={(e) =>
                            cambiar({ ...doc, acceso_virtual: e.target.value })
                          }
                        />
                      </label>
                    </details>
                  )}
                </>
              )}
              {doc.id && (
                <details>
                  <summary>Retirar o cancelar</summary>
                  <p>
                    Son acciones independientes, sujetas a permisos. No guardan
                    otros cambios pendientes.
                  </p>
                  <button onClick={() => void enviar("retirar")}>
                    Retirar a borrador
                  </button>
                  <button onClick={() => void enviar("cancelar")}>
                    Cancelar reunión
                  </button>
                </details>
              )}
            </>
          )}
        </fieldset>
      )}
      {tipo === "entre_semana" && preview && (
        <div className="vista-previa-hoja">
          <p className="aviso">
            Vista previa; estos cambios no se han publicado. Los puestos vacíos
            permanecen pendientes.
          </p>
          <Programa registro={preview} seccion="entre-semana" permisos={null} />
          <div className="acciones">
            <button type="button" disabled={busy} onClick={volverDeVistaPrevia}>
              Volver a editar
            </button>
            <button
              type="button"
              disabled={busy}
              onClick={() => window.print()}
            >
              Imprimir vista previa
            </button>
          </div>
        </div>
      )}
    </section>
  );
}
