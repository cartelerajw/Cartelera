import { HojaPreparacionReunion } from "./HojaPreparacionReunion";
import { BotonAvisos } from "./BotonAvisos";
import { OradorPublica } from "./OradorPublica";
import { coincideRolPublica } from "../lib/programaPublica";
import { RevisionPublicacion, type Revision } from "./RevisionPublicacion";
import { PieEdicionPrograma } from "./PieEdicionPrograma";
import { ProveedorCoincidencias, CoincidenciasReunion } from "./CoincidenciasReunion";
import { siguienteBorrador, type Borrador } from "../lib/avanceReuniones";
import { useEffect, useMemo, useRef, useState } from "react";
import { useCambiosPendientes } from "../lib/useCambiosPendientes";
import { useCopiaLocal } from "../lib/useCopiaLocal";
import { guardarCopia, borrarCopia, type CopiaReunion } from "../lib/copiasReunion";
import { CopiaAnterior } from "./RecuperacionReunion";
import {
  leerTokenCsrf,
  errorFormulario,
  comprobarRespuestaEdicion,
  mensajeErrorEdicion,
} from "../lib/api";
import { coincideBusquedaPrograma, fechaLegible, fechaLocal, obtener, perfil } from "../lib/cartelera";
import type { Registro } from "../lib/cartelera";
import { colorSeccion, seccionesVida } from "../lib/presentacionReunion";
import { Programa } from "./Programa";
import { SelectorPersonaIntegrado as SelectorPersona } from "./SelectorPersonaIntegrado";
import { ImportadorGuia } from "./ImportadorGuia";
import { firmaReunion, horaComparable } from "../lib/cambiosEdicion";
import { useRenglonPrograma } from "../lib/useRenglonPrograma";
import { HojaVidaMinisterio } from "./HojaVidaMinisterio";
import { devolverFocoEdicion } from "../lib/focoEdicion";
import { esTituloDeFormatoPublica, localizarCamposPublica, localizarPuestoPublica } from "../lib/preparacionPublica";

import { candidatosApoyo, candidatosPuesto, type PersonaReunion as Persona } from "../lib/habilitacionesReunion";
type Puesto = {
  orador_externo?: string | null;
  id?: number | null;
  rol: string;
  persona: number | null;
  requerido: boolean | null;
};
type PosicionPuesto = { actividad: number; puesto: number };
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
  retiros_con_avisos?: number[];
  borradores?: Borrador[];
  puede_acceso_virtual: boolean;
  registros: { id: number; fecha: string; titulo: string; estado: string }[];
  personas: Persona[];
  tipos: [string, string][];
  funciones: [string, string][];
};
const nombresReunion = {
  entre_semana: "Vida y Ministerio Cristianos",
  publica: "Reunión Pública",
  especial: "Reunión especial",
};

type TipoReunion = keyof typeof nombresReunion;

function huella({ acceso_virtual, ...resto }: Documento) {
  return { firma: firmaReunion(resto), acceso: acceso_virtual ?? "" };
}

function programaVacio(tipo: TipoReunion): Documento {
  return {
    estado: "borrador",
    fecha: "",
    hora: tipo === "especial" ? "" : perfil[tipo],
    tipo,
    titulo: nombresReunion[tipo],
    notas: "",
    acceso_virtual: "",
    usa_imagenes: false,
    partes: [],
    apoyos: [],
  };
}

export function EditorReunion({
  tipo,
  volver,
  integrado = false,
  registroInicial,
  completarPendientes,
  desdeBorradores,
  loteGuia,
  claveRecuperacion,
  copiaInicial,
  puedePublicar = true,
  puedeRetirar = true,
  puedeAvisar = false,
  nuevoInicial = false,
  elegirBaseInicial = false,
  onGuardado,
}: {
  tipo: TipoReunion;
  volver: () => void;
  integrado?: boolean;
  registroInicial?: number;
  completarPendientes?: boolean;
  desdeBorradores?: boolean;
  loteGuia?: number[];
  claveRecuperacion?: string;
  copiaInicial?: CopiaReunion;
  puedePublicar?: boolean;
  puedeRetirar?: boolean;
  puedeAvisar?: boolean;
  nuevoInicial?: boolean;
  elegirBaseInicial?: boolean;
  onGuardado?: () => void;
}) {
  const [masOpciones, setMasOpciones] = useState(false);
  const [catalogo, setCatalogo] = useState<Catalogo | null>(null);
  const programaSemanal = tipo === "entre_semana" || tipo === "publica";
  const abrirEnBlanco = nuevoInicial && !registroInicial;
  const copiaNueva = abrirEnBlanco && programaSemanal && copiaInicial?.doc.tipo === tipo && !copiaInicial.doc.id
    ? copiaInicial : undefined;
  const [doc, setDoc] = useState<Documento | null>(() => abrirEnBlanco
    ? { ...programaVacio(tipo), ...copiaNueva?.doc } : null);
  // Huella de la última lectura/guardado, no una segunda copia editable.
  const guardado = useRef<ReturnType<typeof huella> | null>(null);
  const [dirty, setDirty] = useState(!!copiaNueva);
  const [soloAcceso, setSoloAcceso] = useState(false);
  const [copiaAnterior, setCopiaAnterior] = useState(false);
  const cambios = useMemo(() => programaSemanal && doc?.tipo === tipo && dirty && !soloAcceso
    ? { doc } : null, [programaSemanal, doc, tipo, dirty, soloAcceso]);
  const copia = useCopiaLocal(claveRecuperacion, tipo, cambios, guardarCopia, borrarCopia, copiaNueva);
  const [error, setError] = useState("");
  const [erroresCampos, setErroresCampos] = useState<unknown>(null);
  const avisoError = useRef<HTMLDivElement>(null);
  const zonaTrabajo = useRef<HTMLDivElement>(null);
  const [mensaje, setMensaje] = useState(copiaNueva
    ? "Recuperaste un programa nuevo. Si antes intentaste guardarlo, revisá los borradores para evitar duplicados." : "");
  const [busy, setBusy] = useState(false);
  const [revisionPublicacion, setRevisionPublicacion] = useState<Revision | null>(null);
  const [preview, setPreview] = useState<Registro | null>(null);
  const [textos, setTextos] = useState(false);
  const [canciones, setCanciones] = useState(false);
  const [origenId, setOrigenId] = useState("");
  const [revision, setRevision] = useState(0);
  const ultimoPuesto = useRef<PosicionPuesto | null>(null);
  const enfocarAlAbrir = useRef(completarPendientes ? registroInicial : undefined);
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
        if (controller.signal.aborted) return;
        if (documento.tipo !== tipo || documento.id !== registroInicial) {
          throw new Error("El programa ya no coincide con el que elegiste. Volvé al listado para revisarlo.");
        }
        guardado.current = huella(documento);
        if (programaSemanal && copiaInicial?.doc.tipo === tipo && documento.id === copiaInicial.doc.id &&
            documento.version === copiaInicial.doc.version && documento.estado === copiaInicial.doc.estado &&
            (documento.estado === "borrador" || puedePublicar)) {
          copia.origen.current = copiaInicial;
          setDoc({ ...copiaInicial.doc, acceso_virtual: documento.acceso_virtual });
          setDirty(true);
          setMensaje("Cambios recuperados. Revisalos antes de guardar.");
          return;
        }
        setCopiaAnterior(!!copiaInicial);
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
  }, [registroInicial, revisionEntrada, copiaInicial, copia.origen, puedePublicar, tipo, programaSemanal]);
  const nombre = nombresReunion[tipo];
  const secciones =
    tipo === "entre_semana"
      ? seccionesVida
      : ["Encabezado", "Apertura", "Discurso público", "Estudio", "Cierre"];
  useEffect(() => {
    const controller = new AbortController();
    // Refrescar la lista tras un 409 no debe borrar el aviso de conflicto.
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
  useCambiosPendientes(dirty, copia.limpiar);
  const tieneDocumento = Boolean(doc && (!abrirEnBlanco || catalogo));
  const elegirBase = elegirBaseInicial && Boolean(catalogo) && !tieneDocumento;
  useEffect(() => {
    if (!tieneDocumento) return;
    if (abrirEnBlanco || elegirBaseInicial) {
      devolverFocoEdicion('#datos-programa-editor input[type="date"]');
    } else {
      zonaTrabajo.current?.focus({ preventScroll: true });
      zonaTrabajo.current?.scrollIntoView({ block: "start" });
    }
  }, [tieneDocumento, abrirEnBlanco, elegirBaseInicial]);
  useEffect(() => {
    if (elegirBase) devolverFocoEdicion("#programa-origen-editor", "#volver-editor-reunion");
  }, [elegirBase]);
  useEffect(() => {
    if (error && !busy) enfocarBloque(avisoError.current);
  }, [error, busy]);
  function cambiar(nuevo: Documento) {
    if (nuevo.partes.length !== doc?.partes.length) {
      ultimoPuesto.current = null;
      setErroresCampos(null);
    }
    setDoc(nuevo);
    const inicial = abrirEnBlanco && !nuevo.id ? huella(programaVacio(tipo)) : guardado.current;
    const actual = huella(nuevo);
    const cambioPublico = actual.firma !== inicial?.firma;
    setSoloAcceso(!cambioPublico && actual.acceso !== inicial?.acceso);
    setDirty(cambioPublico || actual.acceso !== inicial?.acceso);
    setPreview(null);
    setMensaje("");
  }
  function quitarActividadNueva(indice: number) {
    const parte = doc?.partes[indice];
    if (!doc || !parte || parte.id != null) return;
    cambiar({ ...doc, partes: doc.partes.filter((_, i) => i !== indice) });
  }
  function descartar() {
    if (!dirty) return true;
    if (!window.confirm("Hay cambios sin guardar. ¿Descartarlos?")) return false;
    copia.limpiar();
    setSoloAcceso(false);
    return true;
  }
  function crear(plantilla = false) {
    if (!descartar()) return;
    ultimoPuesto.current = null;
    guardado.current = null;
    setDoc(programaVacio(tipo));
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
  function prepararDesdeGuia(programa: Documento) {
    if (!descartar()) return;
    ultimoPuesto.current = null;
    setMasOpciones(false);
    cambiar(programa);
    setError("");
    setErroresCampos(null);
    setMensaje("Semana preparada desde la Guía. Revisá el contenido y guardá los cambios para crear el borrador.");
    devolverFocoEdicion('#datos-programa-editor input[type="date"]');
  }
  async function abrir(id: number, { base = false, siguiente }: { base?: boolean; siguiente?: Borrador } = {}) {
    if (busy) return;
    if (siguiente) {
      if (dirty && !await enviar("borrador")) return;
    } else if (dirty && !window.confirm("Hay cambios sin guardar. ¿Descartarlos?")) return;
    setBusy(true);
    setError("");
    try {
      const d = await obtener<Documento>(`/api/editores/reuniones/${id}/`);
      if (d.tipo !== tipo || d.id !== id) {
        setRevision(r => r + 1);
        setError("El programa ya no coincide con el que elegiste. Revisá la lista actualizada.");
        return;
      }
      if (siguiente && (d.estado !== "borrador" || d.fecha !== siguiente.fecha ||
          horaComparable(d.hora) !== horaComparable(siguiente.hora))) {
        setRevision(r => r + 1);
        setError("El siguiente borrador cambió. Revisá los borradores disponibles antes de continuar.");
        return;
      }
      if (base && elegirBaseInicial && (d.estado === "cancelado" || d.fecha >= fechaLocal())) {
        setOrigenId("");
        setRevision(r => r + 1);
        setError("El programa elegido ya no está disponible como base. Elegí otro.");
        return;
      }
      ultimoPuesto.current = null;
      enfocarAlAbrir.current = siguiente?.id;
      copia.limpiar();
      setCopiaAnterior(false);
      setSoloAcceso(false);
      guardado.current = base ? null : huella(d);
      if (base || siguiente) setMasOpciones(false);
      setDoc(
        base
          ? {
              ...programaVacio(tipo),
              hora: d.hora,
              usa_imagenes: d.usa_imagenes,
              notas: textos ? d.notas : "",
              partes: d.partes.map(p => {
                const conservarTexto = p.tipo_actividad === "cancion" ? canciones : textos;
                const tituloDeFormato = tipo === "publica" && esTituloDeFormatoPublica(p);
                return {
                  seccion: p.seccion,
                  tipo_actividad: p.tipo_actividad,
                  duracion_minutos: p.duracion_minutos,
                  titulo: conservarTexto || tituloDeFormato ? p.titulo : "",
                  texto: conservarTexto ? p.texto : "",
                  asignaciones: p.asignaciones.map(a => ({
                    rol: a.rol,
                    persona: null,
                    requerido: a.requerido ?? null,
                  })),
                };
              }),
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
          : siguiente && dirty ? "Se guardó el borrador anterior." : "",
      );
    } catch (e) {
      if (siguiente) setRevision(r => r + 1);
      setError((siguiente ? "No se pudo abrir el siguiente borrador. " : "") + (e as Error).message);
    } finally {
      setBusy(false);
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
      ["retirar", "cancelar"].includes(accion) &&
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
      if (accion === "previsualizar") { setPreview(result as Registro); setRevisionPublicacion(result.revision_publicacion ?? null); }
      else {
        copia.limpiar();
        setSoloAcceso(false);
        guardado.current = huella(result);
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
    if (renglon.activo === null) {
      devolverFocoEdicion("#revisar-publicacion-reunion", ".editor-programa .barra-editor");
      return;
    }
    requestAnimationFrame(() => {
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
  function corregirPendiente(actividad: number, puesto?: number) {
    if (!doc) return;
    setPreview(null);
    if (puesto == null) {
      const enHoja = doc.tipo === "entre_semana" || (
        doc.tipo === "publica" && Object.values(localizarCamposPublica(doc.partes)).includes(actividad)
      );
      setMasOpciones(!enHoja);
      devolverFocoEdicion(
        `[data-contenido-actividad="${actividad}"]`,
        "#revisar-publicacion-reunion",
      );
      return;
    }
    enfocarPuesto({ actividad, puesto });
  }
  function enfocarPuesto(posicion: PosicionPuesto) {
    if (!doc) return;
    const { actividad, puesto } = posicion;
    const visible = doc.tipo === "publica"
      ? (["Presidente", "Orador", "Conductor", "Lector"] as const).some(rol => {
        const destino = localizarPuestoPublica(doc, rol);
        return destino?.actividad === actividad && destino.puesto === puesto;
      })
      : doc.partes[actividad] !== referencia;
    if (!masOpciones && !visible) setMasOpciones(true);
    ultimoPuesto.current = posicion;
    devolverFocoEdicion(
      `#puesto-editor-${actividad}-${puesto} input:is([role="combobox"], [type="text"])`,
      "#revisar-publicacion-reunion",
    );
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
    ultimoPuesto.current = null;
    setErroresCampos(null);
    cambiar({ ...doc, partes });
  }
  const publicado = doc?.estado === "publicado";
  const soloRetiro = !puedePublicar && doc && doc.estado !== "borrador";
  const apoyosPendientes = (catalogo?.funciones || []).filter(
    ([funcion]) => !doc?.apoyos.some((a) => a.funcion === funcion),
  );
  const puestosPendientes = (doc?.partes || []).flatMap((p, actividad) =>
    p.asignaciones.flatMap((a, puesto) =>
      a.persona === null && !a.orador_externo?.trim() ? [{ actividad, puesto, necesario: a.requerido === true }] : [],
    ),
  );
  const puestosNecesarios = puestosPendientes.filter(p => p.necesario);
  function siguientePuestoPendiente(pendientes: PosicionPuesto[]) {
    const actual = ultimoPuesto.current;
    const siguiente =
      pendientes.find(
        (p) =>
          !actual ||
          p.actividad > actual.actividad ||
          (p.actividad === actual.actividad && p.puesto > actual.puesto),
      ) || pendientes[0];
    if (siguiente) enfocarPuesto(siguiente);
  }
  const revisionActividades = (doc?.partes || [])
    .map((p, indice) => {
      const pendientes = p.asignaciones.filter(
        (a) => a.persona === null && !a.orador_externo?.trim(),
      ).length;
      const avisos = [
        ...(p.asignaciones.some(
          (a) => a.requerido === true && a.persona === null && !a.orador_externo?.trim(),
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
  const periodoInvalido = Boolean(
    fechaDesde && fechaHasta && fechaDesde > fechaHasta,
  );
  const programasVisibles = (catalogo?.registros || []).filter(
    (r) =>
      !periodoInvalido &&
      (!estadoPrograma || r.estado === estadoPrograma) &&
      (!fechaDesde || r.fecha >= fechaDesde) &&
      (!fechaHasta || r.fecha <= fechaHasta) &&
      coincideBusquedaPrograma(r, buscarPrograma),
  );
  const referencia = doc?.partes.find(
    (p) => p.seccion === "Encabezado" && p.tipo_actividad === "informativa",
  );
  useEffect(() => {
    if (!doc?.id || doc.id !== enfocarAlAbrir.current || !catalogo || busy) return;
    enfocarAlAbrir.current = undefined;
    if (doc.estado === "borrador" && puestosPendientes.length) enfocarPuesto(puestosPendientes[0]);
    else enfocarBloque(zonaTrabajo.current);
  }, [doc, catalogo, busy]);
  const siguiente = tipo === "entre_semana" && !preview && doc?.id && doc.estado === "borrador" && catalogo?.borradores
    ? siguienteBorrador({ id: doc.id, fecha: doc.fecha, hora: doc.hora }, catalogo.borradores, loteGuia)
    : undefined;
  const continuar = siguiente && (
    <button type="button" onClick={() => void abrir(siguiente.id, { siguiente })}
      title={`Abrir el borrador del ${fechaLegible(siguiente.fecha)} a las ${siguiente.hora.slice(0, 5)}`}>
      {dirty ? "Guardar y continuar" : "Continuar"} · {siguiente.fecha.slice(5).split("-").reverse().join("/")}
    </button>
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
  const hoy = elegirBase ? fechaLocal() : "";
  const programasBase = elegirBase ? (catalogo?.registros || []).filter(r => r.fecha < hoy && r.estado !== "cancelado") : [];
  const origen = programasBase.find(r => String(r.id) === origenId);
  const opcionesBase = (
    <>
      <label><input type="checkbox" checked={textos} onChange={e => setTextos(e.target.checked)} />
        Conservar temas, referencias y notas públicas
      </label>
      <label><input type="checkbox" checked={canciones} onChange={e => setCanciones(e.target.checked)} />
        Conservar canciones
      </label>
    </>
  );
  return (
    <section
      className={`editor-programa admin-figma ${tipo === "entre_semana" && preview ? "editor-tiene-preview" : "no-imprimir"} ${tipo === "entre_semana" ? "editor-visual-vida" : ""} ${integrado ? "edicion-contextual" : ""}`}
    >
      {integrado ? (
        <h2>{soloRetiro ? doc.titulo : doc?.id ? "Editar programa" : doc && (abrirEnBlanco || elegirBaseInicial) ? "Nuevo programa" : elegirBaseInicial ? "Elegir programa de origen" : "Preparar programa"}</h2>
      ) : (
        <h1>{nombre}</h1>
      )}
      <button
        id="volver-editor-reunion"
        className="enlace-boton"
        disabled={busy}
        onClick={() => {
          if (descartar()) volver();
        }}
      >
        {desdeBorradores ? "Volver a borradores" : integrado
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
                  setError("");
                if (!catalogo) setRevision((r) => r + 1);
                if (registroInicial && !doc) setRevisionEntrada((r) => r + 1);
              }}
            >
              Reintentar carga
            </button>
          )}
        </div>
      )}
      {mensaje && !doc && <p role="status">{mensaje}</p>}
      {!catalogo && !error && <p>Cargando programas y participantes…</p>}
      {cargandoRegistro && <p role="status">Abriendo este programa…</p>}
      {copiaInicial && catalogo && !doc && error && (
        <CopiaAnterior copia={copiaInicial} personas={catalogo.personas} funciones={catalogo.funciones} />
      )}
      {elegirBase && (
        programasBase.length ? (
          <fieldset className="programa elegir-base-reunion" disabled={busy}>
            <legend>Preparar una copia</legend>
            <label htmlFor="programa-origen-editor">Programa de origen</label>
            <select id="programa-origen-editor" value={origen?.id ?? ""} onChange={e => setOrigenId(e.target.value)}>
              <option value="">Elegí un programa anterior</option>
              {programasBase.map(r => <option key={r.id} value={r.id}>
                {fechaLegible(r.fecha)} · {r.titulo} · {r.estado === "borrador" ? "Borrador" : "Publicado"}
              </option>)}
            </select>
            <p>La copia conserva la estructura, los roles, la hora y las duraciones. Completá la nueva fecha y los participantes.</p>
            {opcionesBase}
            <button type="button" className="boton" disabled={!origen} onClick={() => origen && void abrir(origen.id, { base: true })}>
              {busy ? "Preparando copia…" : "Preparar copia"}
            </button>
          </fieldset>
        ) : <p role="status">No hay programas anteriores disponibles para usar como base. Podés volver y abrir un programa nuevo.</p>
      )}
      {catalogo && !doc && !cargandoRegistro && !elegirBaseInicial && (
        <>
          <details className="crear-programa-avanzado"><summary>Crear, importar o reutilizar un programa</summary>
          {tipo === "entre_semana" && (
            <ImportadorGuia onPreparado={prepararDesdeGuia} />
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
            {opcionesBase}
            <p>
              Por defecto solo se conservan estructura, roles, hora y
              duraciones. Personas e información privada no se copian.
            </p>
          </details>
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
                {(puedePublicar || puedeRetirar || r.estado === "borrador") &&
                  <button disabled={busy} onClick={() => void abrir(r.id)}>
                    {!puedePublicar && r.estado !== "borrador" ? "Retirar o cancelar" : "Editar"}
                  </button>}
                <button disabled={busy} onClick={() => void abrir(r.id, { base: true })}>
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
      {doc && tieneDocumento && (
        <ProveedorCoincidencias doc={!soloRetiro && !preview && catalogo && programaSemanal ? doc : null}>
        <fieldset disabled={busy}>
          <div
            ref={zonaTrabajo}
            tabIndex={-1}
            className="barra-editor"
            role="group"
            aria-label="Guardar y revisar el programa"
          >
            <p role="status">
              {tipo === "entre_semana" && doc.fecha && <strong>{doc.fecha.split("-").reverse().join("/")} · </strong>}
              {doc.estado} ·{" "}
              {dirty ? "Cambios sin guardar" : mensaje || (doc.id ? "Guardado" : "Aún no guardado")}
              {programaSemanal && dirty && !soloAcceso && copia.estado === "lista" && " · Copia en este dispositivo"}
              {programaSemanal && dirty && (doc.acceso_virtual ?? "") !== (guardado.current?.acceso ?? "") &&
                " · El acceso virtual no se copia en el dispositivo"}
              {publicado && " · La versión publicada sigue visible"}
            </p>
            {programaSemanal && dirty && copia.estado === "error" &&
              <p role="alert">No se pudo guardar la copia en este dispositivo. Guardá el programa antes de salir.</p>}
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
                  Guardar cambios
                </button>
              )}
              {continuar}
              {puedeAvisar && doc.id && !preview && !dirty &&
                (doc.estado !== "borrador" || catalogo?.retiros_con_avisos?.includes(doc.id)) &&
                <BotonAvisos id={doc.id} />}
              {!soloRetiro && <button id="revisar-publicacion-reunion" onClick={() => void enviar("previsualizar")}>
                {puedePublicar ? "Revisar para publicar" : "Vista previa"}
              </button>}
              {dirty && <button type="button" onClick={() => { if (doc.id) void abrir(doc.id); else if (descartar()) { setDoc(null); setDirty(false); setPreview(null); } }}>Descartar cambios</button>}
            </div>
            {!soloRetiro && catalogo && !preview && doc.estado !== "cancelado" && puestosNecesarios.length > 0 && (
              <div className="acciones puestos-necesarios-editor">
                <button type="button" className="enlace-boton" onClick={() => siguientePuestoPendiente(puestosNecesarios)}>
                  Siguiente puesto necesario
                </button>
                <span role="status" className="ayuda">{puestosNecesarios.length === 1
                  ? "1 puesto necesario sin asignar"
                  : `${puestosNecesarios.length} puestos necesarios sin asignar`}</span>
              </div>
            )}
            {!soloRetiro && !preview && (masOpciones || (tipo === "entre_semana" && doc.estado !== "cancelado" && puestosPendientes.length > 0)) && (
              <button
                className="enlace-boton"
                disabled={puestosPendientes.length === 0}
                title="Recorre los puestos sin persona de las actividades; el apoyo se prepara en su bloque."
                onClick={() => siguientePuestoPendiente(puestosPendientes)}
              >
                {puestosPendientes.length
                  ? `${tipo === "entre_semana" ? "Siguiente puesto sin persona (incluye opcionales)" : "Siguiente puesto pendiente"} · ${puestosPendientes.length}`
                  : "Sin puestos pendientes en las actividades"}
              </button>
            )}
            {!soloRetiro && !preview && masOpciones && (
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
            {catalogo && programaSemanal && <CoincidenciasReunion personas={catalogo.personas} />}
          </div>
          {mensaje && dirty && <p role="status">{mensaje}</p>}
          {copiaAnterior && copiaInicial && catalogo && !preview && (
            <CopiaAnterior copia={copiaInicial} personas={catalogo.personas} funciones={catalogo.funciones} />
          )}
          {preview && doc.estado !== "cancelado" && (
            <RevisionPublicacion revision={revisionPublicacion} corregir={Boolean(publicado)}
              publicar={puedePublicar ? () => void enviar(publicado ? "corregir" : "publicar") : undefined}
              volver={volverDeVistaPrevia} ir={corregirPendiente} />
          )}
          {!soloRetiro && !preview && masOpciones && apoyosPendientes.length > 0 && (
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
          {soloRetiro ? (
            <p>{fechaLegible(doc.fecha)} · Tu cuenta solo puede editar programas en borrador.</p>
          ) : preview ? (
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
              {abrirEnBlanco && tipo === "entre_semana" && !doc.id && (
                <ImportadorGuia onPreparado={prepararDesdeGuia} />
              )}
              <div className="acciones modo-preparacion no-imprimir"><button type="button" aria-pressed={!masOpciones} onClick={() => setMasOpciones(false)}>Preparar programa</button><button type="button" aria-pressed={masOpciones} onClick={() => setMasOpciones(true)}>Más opciones del programa</button></div>
              {!masOpciones && catalogo ? <HojaPreparacionReunion key={doc.id} onError={setError} doc={doc} personas={catalogo.personas} funciones={catalogo.funciones}
                cambiar={cambiar} puedePrivado={catalogo.puede_acceso_virtual} quitarActividadNueva={quitarActividadNueva}
                moverActividad={mover} /> : tipo === "entre_semana" && catalogo ? (
                <HojaVidaMinisterio
                  doc={doc}
                  personas={catalogo.personas}
                  tipos={catalogo.tipos}
                  funciones={catalogo.funciones}
                  horarios={horarios}
                  cambiar={cambiar}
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
                    open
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
                        disabled={false}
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
                        Completa los puestos necesarios antes de publicar.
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
                                ? (tipo === "publica" ? "Cántico: número" : "Canción: número o referencia")
                                : tipo === "publica" &&
                                    p.seccion === "Discurso público"
                                  ? "Tema del discurso"
                                  : "Tema o referencia principal"}
                              <input
                                data-contenido-actividad={i}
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
                                            ? { ...a, rol: e.target.value, orador_externo: null }
                                            : a,
                                      ),
                                    })
                                  }
                                />
                              </label>
                              {tipo === "publica" && coincideRolPublica(a.rol, "Orador") ? (
                                <OradorPublica personas={catalogo?.personas || []} puesto={a} fecha={doc.fecha}
                                  cambiar={(persona, orador_externo) => parte(i, {
                                    ...p, asignaciones: p.asignaciones.map((x, k) =>
                                      j === k ? { ...x, persona, orador_externo } : x),
                                  })} />
                              ) : <SelectorPersona
                                etiqueta="Participante"
                                contexto={`Actividad ${i + 1} · ${p.titulo || p.seccion || "Sin tema"} · ${a.rol || `Puesto ${j + 1}`}`}
                                personas={candidatosPuesto(catalogo?.personas || [], a.rol, a.persona)}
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
                              />}
                              {a.requerido === true && a.persona === null && !a.orador_externo?.trim() && (
                                <p className="ayuda">Falta un participante para publicar.</p>
                              )}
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

                        </>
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
                          personas={candidatosApoyo(catalogo.personas, funcion, actual)}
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
                      <summary>{doc.tipo === "publica" ? "Acceso virtual · Zoom público" : "Información restringida"}</summary>
                      {doc.tipo === "publica" && <p>El enlace, ID y contraseña de Zoom se publican en la cartelera. El texto completo conserva su permiso de edición; no incluyas otras credenciales.</p>}
                      <label>
                        {doc.tipo === "publica" ? "Acceso Zoom (se publica)" : "Acceso virtual (no se publica)"}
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
            </>
          )}
          {!preview && doc.id && puedeRetirar && (puedePublicar || doc.estado !== "borrador") && (
            <details open={!!soloRetiro}>
              <summary>Retirar o cancelar</summary>
              <p>Son acciones independientes. No guardan otros cambios pendientes.</p>
              <button onClick={() => void enviar("retirar")}>Retirar a borrador</button>
              {doc.estado !== "cancelado" && <button onClick={() => void enviar("cancelar")}>Cancelar reunión</button>}
            </details>
          )}
          {!soloRetiro && !preview && doc.estado !== "cancelado" && (
            <PieEdicionPrograma
              puedePublicar={puedePublicar}
              estado={dirty ? "Cambios sin guardar" : publicado ? "Publicado" : doc.id ? "Guardado" : "Aún no guardado"}
              guardar={publicado ? undefined : () => void enviar("borrador")}
              continuar={continuar}
              revisar={() => void enviar("previsualizar")}
            />
          )}
        </fieldset>
        </ProveedorCoincidencias>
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
