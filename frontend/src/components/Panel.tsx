import { useEffect, useRef, useState, type ReactNode } from "react";
import { useCambiosPendientes } from "../lib/useCambiosPendientes";
import {
  leerTokenCsrf,
  comprobarRespuestaEdicion,
  errorFormulario,
  mensajeErrorEdicion,
} from "../lib/api";
import { devolverFocoEdicion } from "../lib/focoEdicion";
import { firmaFormulario } from "../lib/cambiosEdicion";
import { fechaLegible, obtener } from "../lib/cartelera";
import type { Permisos } from "../lib/cartelera";
import type { Pendiente } from "../lib/pendientes";
import { resumenAvance, type Avance } from "../lib/avanceReuniones";
import { accesosLugar, actividadesLugar, type ActividadLugar, type PermisosLugar } from "../lib/lugares";

import { BotonEditar, RenglonAdministrativo } from "./RenglonAdministrativo";
import { SelectorOpciones } from "./SelectorOpciones";
import { NuevoTurno, type Horario } from "./Exhibidores";
import { ListaTurnos, filtrosIniciales, cargarTurnos } from "./ListaTurnos";
import { ImportarPlanilla } from "./ImportarPlanilla";
import { TrasladoManzanas } from "./TrasladoManzanas";
import { EditorLimites } from "./EditorLimites";
import { InicioAdministracion } from "./InicioAdministracion";
import { EditorPredicacion } from "./EditorPredicacion";
import { EditorReunion } from "./EditorReunion";
import { ExportarTrabajo } from "./TrabajoTerritorial";
import { AsignarNombramiento, type FichaSeleccionada, type OpcionPanel } from "./AsignarNombramiento";

type Valor = string | number | boolean | string[] | number[] | null;
type Valores = Record<string, Valor>;
export interface Tarea {
  id: string;
  grupo: string;
  titulo: string;
  crear: boolean;
  editar: boolean;
  reutilizar: boolean;
  usoInicial?: ActividadLugar;
  usos?: PermisosLugar;
}
const tareasPublicables = new Set(["anuncios", "reuniones", "salidas", "limpieza", "agasajo", "exhibidores"]);

function etiquetaUsoLugar(uso: Valor) {
  return uso === "ambos" ? "Ambas actividades" : actividadesLugar.find(([codigo]) => codigo === uso)?.[1] ?? "Por clasificar";
}

interface Campo {
  nombre: string;
  etiqueta: string;
  tipo: string;
  obligatorio: boolean;
  privado: boolean;
  ayuda: string;
  opciones: OpcionPanel[] | null;
}
export interface Registro {
  id: number;
  titulo: string;
  contexto: string;
  datos: Valores;
  version: string;
  pdf_nombre?: string;
  version_publicacion?: string;
  avance?: Avance;
  previstos?: number[];
  trasladada?: boolean;
  cuenta_vinculada?: boolean;
  base?: string;
}
export interface Lista {
  campos: Campo[];
  iniciales: Valores;
  registros: Registro[];
  total: number;
  pagina: number;
  hay_mas: boolean;
  grupos_limpieza?: GrupoLimpieza[];
}

interface GrupoLimpieza {
  id: number;
  nombre: string;
  superintendente: string | null;
  auxiliar: string | null;
}
interface PropuestaLimpieza {
  inicio: string;
  fin: string;
  grupo: GrupoLimpieza | null;
  existentes: { id: number; inicio: string; fin: string; estado: string }[];
}

export function Panel({
  contexto,
  onCerrar,
  onGuardado,
  onEditarBorrador,
  onVerBorradores,
  permisos,
}: {
  contexto?: {
    tarea: string;
    registro?: number;
    nuevo?: boolean;
    grupo?: number;
    horario?: Horario;
    soloBorradores?: boolean;
    soloBajas?: boolean;
    desdePendientes?: boolean;
    tipo?: string;
  };
  onCerrar?: () => void;
  onGuardado?: () => void;
  onVerBorradores?: () => void;
  onEditarBorrador?: (registro: Registro | "nuevo", completarPendientes?: boolean) => void;
  permisos?: Permisos | null;
} = {}) {
  const focoRetorno = useRef<{
    selector: string;
    desde: Lista | null;
    tarea: string;
  } | null>(null);
  const [tareas, setTareas] = useState<Tarea[] | null>(null);
  const [revisionTareas, setRevisionTareas] = useState(0);
  const [tarea, setTarea] = useState<Tarea | null>(null);
  const [pendiente, setPendiente] = useState<Pendiente | null>(null);
  const puedePublicar = !tarea || permisos?.publicacion?.[tarea.id] !== false;
  const [lista, setLista] = useState<Lista | null>(null);
  const [pagina, setPagina] = useState(1);
  const [buscar, setBuscar] = useState("");
  const [filtro, setFiltro] = useState("");
  const [ordenPersonas, setOrdenPersonas] = useState("nombre");
  const [usoLugar, setUsoLugar] = useState("");
  const lugares = tarea?.id === "lugares" ? accesosLugar(tarea) : null;
  const puedeCrear = lugares ? lugares.puedeCrear(usoLugar) : tarea?.crear;
  const [filtrosTurnos, setFiltrosTurnos] = useState(filtrosIniciales);
  const vistaTurnos = tarea?.id === "exhibidores" && !contexto?.registro && !contexto?.nuevo;
  const [origen, setOrigen] = useState("local");
  const personas = tarea?.id === "personas";
  const directorio = tareas?.find(t => t.id === "congregaciones");
  const fichasPersonas = tareas?.find(t => t.id === "personas");
  const congregaciones = lista?.campos.find(c => c.nombre === "procedencia")?.opciones;
  const [fichas, setFichas] = useState<FichaSeleccionada[]>([]);
  const nombramientos = personas && tarea?.editar && !contexto
    ? lista?.campos.find(c => c.nombre === "nombramiento")?.opciones : null;
  const enLote = personas && fichas.length > 0;
  const [revision, setRevision] = useState(0);
  const [error, setError] = useState("");
  const [mensaje, setMensaje] = useState("");
  const [seleccionBorradores, setSeleccionBorradores] = useState<number[]>([]);
  const [confirmacionPublicacion, setConfirmacionPublicacion] = useState<"individual" | "lote" | "baja">("individual");
  const dialogoPublicacion = useRef<HTMLDialogElement>(null);
  const [edicion, setEdicion] = useState<Registro | "nuevo" | null>(null);
  const usoFijo = edicion === "nuevo" ? lugares?.usoFijoCrear : lugares?.usoFijoEditar;
  const [archivoPdf, setArchivoPdf] = useState<File | null>(null);
  const [importandoPdf, setImportandoPdf] = useState(false);
  const [quitarPdf, setQuitarPdf] = useState(false);
  const [valores, setValores] = useState<Valores>({});
  const [errores, setErrores] = useState<Record<string, string[]>>({});
  const [firmaInicial, setFirmaInicial] = useState<string | null>(null);
  const [guardando, setGuardando] = useState(false);
  const [abriendoSemana, setAbriendoSemana] = useState(false);
  const [base, setBase] = useState<Registro | null>(null);
  const [propuestaLimpieza, setPropuestaLimpieza] = useState<PropuestaLimpieza | null>(null);
  const [errorRotacion, setErrorRotacion] = useState("");
  const [calculandoRotacion, setCalculandoRotacion] = useState(false);
  const grupoManual = useRef(false);
  useEffect(() => {
    setPropuestaLimpieza(null);
    setErrorRotacion("");
    if (tarea?.id !== "limpieza" || edicion !== "nuevo" || !valores.inicio) {
      setCalculandoRotacion(false);
      return;
    }
    const controller = new AbortController();
    setCalculandoRotacion(true);
    void (async () => {
      const respuesta = await fetch(
        `/api/panel/limpieza/?proponer_semana=${encodeURIComponent(String(valores.inicio))}`,
        { credentials: "same-origin", signal: controller.signal },
      );
      comprobarRespuestaEdicion(respuesta);
      const datos = await respuesta.json();
      if (!respuesta.ok) throw new Error(errorFormulario(datos));
      return datos as PropuestaLimpieza;
    })().then((propuesta) => {
      if (controller.signal.aborted) return;
      setPropuestaLimpieza(propuesta);
      setValores((actuales) => ({
        ...actuales,
        inicio: propuesta.inicio,
        fin: propuesta.fin,
        ...(!grupoManual.current && propuesta.grupo ? { grupo: String(propuesta.grupo.id) } : {}),
      }));
    }).catch((e: Error) => {
      if (!controller.signal.aborted) setErrorRotacion(
        e instanceof TypeError || e instanceof SyntaxError
          ? "No se pudo calcular el grupo. Comprueba la conexión e intenta elegir la semana nuevamente."
          : e.message,
      );
    }).finally(() => {
      if (!controller.signal.aborted) setCalculandoRotacion(false);
    });
    return () => controller.abort();
  }, [tarea?.id, edicion, valores.inicio]);
  const resumenErrores = useRef<HTMLDivElement>(null);
  useEffect(() => {
    if (!guardando && Object.keys(errores).length)
      resumenErrores.current?.focus();
  }, [errores, guardando]);

  useEffect(() => {
    const controller = new AbortController();
    setError("");
    void obtener<{ tareas: Tarea[] }>("/api/panel/", controller.signal)
      .then((r) => {
        setTareas(r.tareas);
        if (contexto) {
          const seleccionada = r.tareas.find((t) => t.id === contexto.tarea);
          if (seleccionada) {
            setTarea(seleccionada);
          } else setError("No tienes permiso para editar esta información.");
        }
      })
      .catch((e: Error) => {
        if (!controller.signal.aborted) setError(e.message);
      });
    return () => controller.abort();
  }, [contexto?.tarea, revisionTareas]);
  useEffect(() => {
    if (!tarea) return;
    const controller = new AbortController();
    setLista(null);
    setSeleccionBorradores([]);
    setError("");
    const query = new URLSearchParams({
      pagina: String(pagina),
      buscar: filtro,
    });
    if (tarea.id === "personas") {
      query.set("orden", ordenPersonas);
      if (!contexto) query.set("congregacion", origen);
    }
    if (tarea.id === "lugares" && usoLugar) query.set("uso", usoLugar);
    if (contexto?.registro) query.set("registro", String(contexto.registro));
    if (contexto?.grupo) query.set("grupo", String(contexto.grupo));
    if (contexto?.soloBorradores) query.set("estado", "borrador");
    if (contexto?.soloBajas) query.set("estado", "cancelado");
    if (contexto?.tipo) query.set("tipo", contexto.tipo);
    const carga = vistaTurnos ? cargarTurnos(query, controller.signal)
      : obtener<Lista>(`/api/panel/${tarea.id}/?${query}`, controller.signal);
    void carga
      .then((r) => {
        if (controller.signal.aborted) return;
        if (lugares?.usoFijoCrear) r.iniciales = { ...r.iniciales, uso: lugares.usoFijoCrear };
        setLista(r);
        if (contexto) {
          if (contexto.nuevo) {
            if (lugares && !puedeCrear) {
              setError("Tu cuenta no puede crear lugares para esta actividad.");
              return;
            }
            setEdicion("nuevo");
            setValores(r.iniciales);
            setFirmaInicial(firmaFormulario(r.iniciales, r.campos));
          } else if (contexto.registro) {
            const registro = r.registros.find(
              (v) => v.id === contexto.registro,
            );
            if (registro && lugares && !lugares.puedeEditar(registro.datos.uso)) {
              setError("Tu cuenta no puede editar este lugar.");
            } else if (registro && !puedePublicar && registro.datos.estado !== "borrador") {
              setError("Tu cuenta solo puede editar borradores de esta sección.");
            } else if (registro) {
              setEdicion(registro);
              setValores(registro.datos);
              setFirmaInicial(firmaFormulario(registro.datos, r.campos));
            } else setError("El registro ya no está disponible.");
          }
        }
      })
      .catch((e: Error) => {
        if (!controller.signal.aborted) setError(e.message);
      });
    return () => controller.abort();
  }, [tarea, pagina, filtro, ordenPersonas, origen, usoLugar, revision, vistaTurnos, puedePublicar, contexto?.registro, contexto?.nuevo, contexto?.soloBorradores, contexto?.soloBajas, contexto?.tipo]);
  const cambiado = Boolean(
    edicion &&
      lista &&
      (base || archivoPdf || quitarPdf || firmaFormulario(valores, lista.campos) !== firmaInicial),
  );
  useCambiosPendientes(cambiado);
  useEffect(() => {
    setArchivoPdf(null);
    setQuitarPdf(false);
    if (!edicion || (tarea?.id === "exhibidores" && edicion === "nuevo")) return;
    requestAnimationFrame(() =>
      document
        .querySelector<HTMLElement>(
          ".panel-formulario input, .panel-formulario select, .panel-formulario textarea",
        )
        ?.focus(),
    );
  }, [edicion, tarea?.id]);

  function descartar() {
    return (
      !cambiado ||
      window.confirm("Hay cambios sin guardar. ¿Quieres descartarlos?")
    );
  }
  function abrirPendiente(fila: Pendiente) {
    if (!permisos?.edicion?.[fila.tarea] || (fila.tarea === "reuniones" && !fila.tipo)) return;
    setPendiente(fila);
    devolverFocoEdicion("#editor-pendiente");
  }
  function volverAPendientes() {
    if (!pendiente) return;
    setPendiente(null);
    devolverFocoEdicion(`#pendiente-${pendiente.tarea}-${pendiente.id}`, "#titulo-pendientes");
  }
  function abrirTarea(destino: Tarea | null) {
    if (destino?.id !== tarea?.id) {
      if (!descartar()) return;
      focoRetorno.current = null;
      setTarea(destino);
      setLista(null);
      setBase(null);
      setEdicion(null);
      setErrores({});
      setPagina(1);
      setFiltro("");
      setOrdenPersonas("nombre");
      setUsoLugar(destino?.usoInicial ?? "");
      setFiltrosTurnos(filtrosIniciales);
      setOrigen("local");
      setFichas([]);
      setBuscar("");
      setMensaje("");
      setError("");
    }
    devolverFocoEdicion(
      destino ? "#titulo-tarea-administracion" :
        tarea?.usoInicial ? `#acceso-panel-lugares-${tarea.usoInicial}` : `#acceso-panel-${tarea?.id}`,
      "#buscar-tarea",
    );
  }
  useEffect(() => {
    const retorno = focoRetorno.current;
    if (!retorno || !lista || lista === retorno.desde || edicion || guardando)
      return;
    focoRetorno.current = null;
    if (contexto || retorno.tarea !== tarea?.id) return;
    devolverFocoEdicion(
      retorno.selector,
      `#panel-tarea-${retorno.tarea} #panel-resultado`,
    );
  }, [lista, edicion, guardando, contexto, tarea?.id]);
  function abrir(registro: Registro | "nuevo") {
    if (!lista || !descartar()) return;
    setEdicion(registro);
    const datos = registro === "nuevo" ? lista.iniciales : registro.datos;
    const iniciales = tarea?.id === "lugares" && datos.uso === "pendiente" ? { ...datos, uso: "" } : datos;
    setValores(iniciales);
    setFirmaInicial(firmaFormulario(iniciales, lista.campos));
    setErrores({});

    setMensaje("");
    setBase(null);
    grupoManual.current = false;
  }
  async function abrirSemanaExistente(id: number) {
    if (!tarea?.editar || guardando || !descartar()) return;
    setGuardando(true);
    setAbriendoSemana(true);
    try {
      const datos = await obtener<Lista>(`/api/panel/limpieza/?registro=${id}`);
      const existente = datos.registros.find((registro) => registro.id === id);
      if (!existente) throw new Error("La asignación ya no está disponible. Vuelve a consultar la semana.");
      if (!puedePublicar && existente.datos.estado !== "borrador") throw new Error("Tu cuenta solo puede editar borradores de limpieza.");
      setLista(datos);
      setEdicion(existente);
      setValores(existente.datos);
      setFirmaInicial(firmaFormulario(existente.datos, datos.campos));
      setErrores({});
      setBase(null);
      grupoManual.current = false;
      setMensaje("Asignación guardada abierta. Se conserva su grupo y su estado; los cambios requieren guardar explícitamente.");
    } catch (error) {
      setErrores({ __all__: [mensajeErrorEdicion(error)] });
    } finally {
      setAbriendoSemana(false);
      setGuardando(false);
    }
  }
  function usarBase(registro: Registro) {
    if (!descartar()) return;
    const nuevos: Valores = {
      ...registro.datos,
      fecha: "",
      estado: "borrador",
      notas: "",
    };
    for (const campo of [
      "conductor",
      "auxiliar",
      "telefono_conductor",
      "telefono_auxiliar",
      "acceso_virtual",
      "notas_privadas",
    ]) {
      if (campo in nuevos) nuevos[campo] = "";
    }
    if ("territorios" in nuevos) nuevos.territorios = [];
    if (lista?.campos.find(c => c.nombre === "lugar")?.opciones?.some(o =>
      o.inactiva && o.valor === String(nuevos.lugar))) nuevos.lugar = "";
    if ("titulo" in nuevos) nuevos.titulo = "Programa por preparar";
    setBase(registro);
    setEdicion("nuevo");
    setValores(nuevos);
    setErrores({});

    setMensaje("");
  }
  function cambiar(nombre: string, valor: Valor) {
    if (tarea?.id === "limpieza" && edicion === "nuevo") {
      if (nombre === "grupo") grupoManual.current = true;
      if (nombre === "inicio") {
        grupoManual.current = false;
        setValores((v) => ({ ...v, inicio: valor, fin: "", grupo: "" }));
        return;
      }
    }
    setValores((v) => {
      const anterior = edicion && edicion !== "nuevo" ? edicion.datos.canal_avisos : "";
      const revocar = tarea?.id === "personas" && v.canal_avisos && (
        (nombre === "activo" && !valor) ||
        (anterior === v.canal_avisos && nombre === "telefono" && anterior === "whatsapp") ||
        (anterior === v.canal_avisos && nombre === "email" && anterior === "correo")
      );
      return { ...v, [nombre]: valor, ...(revocar ? { canal_avisos: "" } : {}) };
    });
  }
  const admiteLote = Boolean(puedePublicar && tarea?.editar && tareasPublicables.has(tarea.id));
  const seleccionados = admiteLote
    ? lista?.registros.filter((r) => r.datos.estado === "borrador" && seleccionBorradores.includes(r.id)) ?? []
    : [];

  function confirmarPublicacion(modo: "individual" | "lote" | "baja") {
    setConfirmacionPublicacion(modo);
    dialogoPublicacion.current?.showModal();
  }

  async function publicarSeleccion() {
    if (!tarea || !seleccionados.length || guardando || edicion) return;
    setGuardando(true);
    setMensaje("");
    setError("");
    try {
      const respuesta = await fetch(`/api/panel/${tarea.id}/publicar/`, {
        method: "POST",
        credentials: "same-origin",
        headers: { "Content-Type": "application/json", "X-CSRFToken": leerTokenCsrf() },
        body: JSON.stringify({ borradores: seleccionados.map(({ id, version, version_publicacion }) => ({ id, version: version_publicacion ?? version })) }),
      });
      comprobarRespuestaEdicion(respuesta);
      const resultado = await respuesta.json();
      if (!respuesta.ok) throw new Error(errorFormulario(resultado));
      setMensaje(resultado.publicados === 1 ? "Borrador publicado." : `Se publicaron ${resultado.publicados} borradores.`);
      setPagina(1);
      setRevision((r) => r + 1);
      onGuardado?.();
    } catch (e) {
      setError(mensajeErrorEdicion(e));
    } finally {
      setGuardando(false);
    }
  }
  async function importarPdf() {
    setImportandoPdf(true);
    setErrores({});
    try {
      const url = new URL(String(valores.documento ?? ""));
      if (url.protocol !== "https:" || url.username || url.password) {
        throw new Error("Usa un enlace HTTPS directo a un PDF.");
      }
      const signal = AbortSignal.timeout(15_000);
      let respuesta: Response;
      if (url.href === "https://www.w3.org/WAI/ER/tests/xhtml/testfiles/resources/pdf/dummy.pdf") {
        respuesta = await fetch("/api/panel/anuncios/importar-pdf/", {
          method: "POST",
          credentials: "same-origin",
          headers: { "Content-Type": "application/json", "X-CSRFToken": leerTokenCsrf() },
          body: JSON.stringify({ enlace: url.href, existente: edicion !== "nuevo" }),
          signal,
        });
      } else {
        respuesta = await fetch(url, { credentials: "omit", referrerPolicy: "no-referrer", signal });
      }
      if (!respuesta.ok || !respuesta.body) throw new Error("El PDF no está disponible desde ese enlace.");
      const lector = respuesta.body.getReader();
      const partes: BlobPart[] = [];
      let total = 0;
      try {
        for (;;) {
          const { done, value } = await lector.read();
          if (done) break;
          total += value.byteLength;
          if (total > 3_000_000) throw new Error("El PDF debe pesar como máximo 3 MB.");
          partes.push(value.slice().buffer);
        }
      } finally {
        await lector.cancel().catch(() => {});
        lector.releaseLock();
      }
      const pdf = new Blob(partes, { type: "application/pdf" });
      if (await pdf.slice(0, 5).text() !== "%PDF-") {
        throw new Error("El enlace debe apuntar directamente a un archivo PDF.");
      }
      const nombre = url.pathname.split("/").pop() || "";
      setArchivoPdf(new File([pdf], /^[\w.-]{1,120}\.pdf$/i.test(nombre) ? nombre : "anuncio.pdf", { type: pdf.type }));
      setQuitarPdf(false);
    } catch (e) {
      setErrores({ archivo_pdf: [
        e instanceof Error && !(e instanceof TypeError) && e.name === "Error"
          ? e.message
          : "No se pudo importar el PDF desde este enlace. Puedes abrirlo, descargarlo y adjuntarlo.",
      ] });
    } finally {
      setImportandoPdf(false);
    }
  }

  async function guardar(estado?: string) {
    if (!tarea || !edicion || importandoPdf) return;
    setGuardando(true);
    setErrores({});
    try {
      const editando = edicion !== "nuevo";
      const baja = tarea.id === "anuncios" && estado === "cancelado" && editando;
      const datos = { ...(baja ? edicion.datos : valores), ...(estado ? { estado } : {}) };
      const multipart = tarea.id === "anuncios" && !baja && (archivoPdf || quitarPdf) ? new FormData() : null;
      if (multipart) {
        for (const [campo, valor] of Object.entries(datos)) multipart.set(campo, String(valor ?? ""));
        if (archivoPdf) multipart.set("archivo_pdf", archivoPdf);
        if (quitarPdf) multipart.set("quitar_pdf", "true");
      }
      const response = await fetch(
        `/api/panel/${tarea.id}/${editando ? `${edicion.id}/` : ""}${!editando && base ? `?base=${base.id}` : ""}`,
        {
          method: editando ? "PUT" : "POST",
          credentials: "same-origin",
          headers: {
            ...(!multipart && { "Content-Type": "application/json" }),
            "X-CSRFToken": leerTokenCsrf(),
            ...(editando ? { "If-Match": edicion.version } : {}),
          },
          body: multipart ?? JSON.stringify(datos),
        },
      );
      comprobarRespuestaEdicion(response);
      const result = (await response.json()) as {
        errores?: Record<string, string[]>;
        detail?: string;
        registro?: Registro;
      };
      if (!response.ok) {
        setErrores(
          result.errores || {
            __all__: [
              response.status === 403
                ? "Tu sesión o tus permisos no permiten guardar. Vuelve a iniciar sesión."
                : result.detail || "No se pudo guardar.",
            ],
          },
        );
        return;
      }
      if (personas && !contexto && origen !== "todas") {
        setOrigen(String(result.registro?.datos.procedencia || "local"));
      }
      setMensaje(
        baja ? "Anuncio dado de baja."
        : tarea.id === "lugares" ? `Lugar guardado · ${etiquetaUsoLugar(valores.uso)}.`
        : base
          ? "Nuevo borrador creado. Revisa temas, partes y asignaciones antes de publicarlo."
          : estado === "publicado"
            ? "Guardado y publicado en la cartelera."
            : "Cambios guardados.",
      );
      if (!contexto) {
        const id =
          result.registro?.id ?? (edicion !== "nuevo" ? edicion.id : null);
        focoRetorno.current = {
          desde: lista,
          tarea: tarea.id,
          selector:
            id !== null
              ? `#registro-panel-${tarea.id}-${id} .admin-lapiz`
              : `#panel-tarea-${tarea.id} #panel-crear-registro`,
        };
      }

      setEdicion(null);
      setBase(null);
      setRevision((r) => r + 1);
      onGuardado?.();
      if (contexto && !contexto.soloBorradores && !contexto.soloBajas) onCerrar?.();
    } catch (e) {
      setErrores({
        __all__: [mensajeErrorEdicion(e)],
      });
    } finally {
      setGuardando(false);
    }
  }
  if (tarea?.id === "exhibidores" && lista && edicion === "nuevo") {
    const opciones = (nombre: string) => lista.campos.find(c => c.nombre === nombre)?.opciones?.filter(o => !o.inactiva) ?? [];
    function volverLista() {
      setEdicion(null);
      setFiltrosTurnos(filtrosIniciales);
      setPagina(1);
      setBuscar("");
      setFiltro("");
      setRevision(r => r + 1);
    }
    return <NuevoTurno horario={contexto?.horario} puedePublicar={puedePublicar}
      personas={opciones("participantes")} lugares={opciones("lugar")}
      puedeCrearLugar={!!tareas?.some(t => t.id === "lugares" && accesosLugar(t).puedeCrear("exhibidores"))}
      volver={contexto?.nuevo && onCerrar ? onCerrar : volverLista}
      verBorradores={onVerBorradores ?? (!contexto && tarea.editar ? volverLista : undefined)}
      onGuardado={onGuardado} />;
  }
  const formularioEdicion =
    tarea && lista && edicion ? (
      <form
        className="panel-formulario"
        onSubmit={(e) => {
          e.preventDefault();
          if (!puedePublicar) void guardar("borrador");
          else if (tareasPublicables.has(tarea.id) && valores.estado === "publicado")
            confirmarPublicacion("individual");
          else void guardar();
        }}
      >
        <h3>{personas
          ? edicion === "nuevo" ? "Agregar persona" : "Editar persona"
          : tarea.id === "nombramientos"
          ? edicion === "nuevo" ? "Crear nombramiento" : "Editar nombramiento"
          : tarea.id === "grupos"
          ? edicion === "nuevo" ? "Crear grupo" : "Editar grupo"
          : usoFijo ? `${edicion === "nuevo" ? "Crear" : "Editar"} lugar de ${etiquetaUsoLugar(usoFijo)}`
          : edicion === "nuevo" ? "Crear nuevo" : "Editar registro"}</h3>
        {tarea.id === "nombramientos" && edicion !== "nuevo" && edicion.base && (
          <p className="aviso">Este nombramiento conserva las reglas de «{edicion.base}» aunque cambies su nombre.
            Para una función distinta, creá un nombramiento nuevo.</p>
        )}
        {tarea.id === "lugares" && edicion !== "nuevo" && edicion.datos.uso === "pendiente" && (
          <p className="aviso">Este lugar está por clasificar. Elegí en qué actividad se usará antes de guardar.</p>
        )}
        {tarea?.id === "limpieza" && (
          <div role="status">
            <p>Una semana de lunes a domingo cubre ambas reuniones. Si hay rotación,
              puedes cambiar el grupo sin alterar las semanas siguientes.</p>
            {calculandoRotacion && <p>Calculando grupo de la semana…</p>}
            {errorRotacion && <p role="alert">{errorRotacion}</p>}
            {propuestaLimpieza && <p>
              {propuestaLimpieza.grupo
                ? `Propuesta del ciclo: ${propuestaLimpieza.grupo.nombre}.`
                : "Elige el grupo responsable de esta semana."}
              {propuestaLimpieza.grupo && String(valores.grupo) !== String(propuestaLimpieza.grupo.id) &&
                " Selección manual para esta semana; el ciclo posterior no cambia."}
              {propuestaLimpieza.existentes.length > 0 &&
                " Ya existe una asignación que cruza esta semana. Abre la existente; no se guardará un duplicado."}
            </p>}
            {tarea.editar && propuestaLimpieza?.existentes.map((existente) => (
              <button
                key={existente.id}
                type="button"
                disabled={guardando || (!puedePublicar && existente.estado !== "borrador")}
                onClick={() => void abrirSemanaExistente(existente.id)}
              >
                Abrir semana guardada {fechaLegible(existente.inicio)} ({existente.estado})
              </button>
            ))}
            {lista.grupos_limpieza?.filter((grupo) => String(grupo.id) === String(valores.grupo)).map((grupo) => (
              <p key={grupo.id}>
                Superintendente: {grupo.superintendente || "Por asignar"}. Auxiliar: {grupo.auxiliar || "Por asignar"}.
              </p>
            ))}
          </div>
        )}
        <p role="status">
          {abriendoSemana
            ? "Abriendo semana guardada…"
            : guardando
            ? "Guardando…"
            : cambiado
              ? "Cambios sin guardar"
              : "Edición abierta · sin cambios"}
        </p>
        {base && (
          <p className="aviso">
            Base: {base.titulo}. Completa la nueva fecha y los datos de esta
            semana. Se limpian los temas y notas variables; las personas
            asignadas y los datos privados no se trasladan automáticamente. En
            reuniones se reutilizan el orden y las secciones de sus partes.
          </p>
        )}
        {!!Object.keys(errores).length && (
          <div
            className="aviso error"
            role="alert"
            tabIndex={-1}
            ref={resumenErrores}
          >
            <strong>Revisa el guardado.</strong>
            {Object.entries(errores).map(([name, messages]) => (
              <p key={name}>
                {lista.campos.some((c) => c.nombre === name) ? (
                  <button
                    type="button"
                    className="enlace-boton"
                    onClick={() => {
                      const campo = document.getElementById(`panel-${name}`);
                      (
                        campo?.querySelector<HTMLElement>(
                          "input, select, textarea",
                        ) || campo
                      )?.focus();
                    }}
                  >
                    {lista.campos.find((c) => c.nombre === name)?.etiqueta}:
                  </button>
                ) : name !== "__all__" ? (
                  `${name}: `
                ) : (
                  ""
                )}
                {messages.join(" ")}
              </p>
            ))}
          </div>
        )}
        <fieldset disabled={guardando || calculandoRotacion || importandoPdf}>
          {tarea.id === "anuncios" && (
            <div className="panel-campo">
              <label>
                Adjuntar PDF
                <input type="file" accept="application/pdf,.pdf" onChange={(event) => {
                  const archivo = event.target.files?.[0] ?? null;
                  if (archivo && archivo.size > 3_000_000) {
                    event.target.value = "";
                    setArchivoPdf(null);
                    setErrores({ archivo_pdf: ["El PDF debe pesar como máximo 3 MB."] });
                    return;
                  }
                  setArchivoPdf(archivo);
                  setQuitarPdf(false);
                  setErrores({});
                }} />
              </label>
              <small className="ayuda">Adjunta el archivo (hasta 3 MB) para mostrarlo dentro del anuncio publicado y permitir su descarga.</small>
              {valores.documento && (
                <button type="button" className="boton secundario" onClick={() => void importarPdf()}>
                  {importandoPdf ? "Importando PDF…" : "Importar PDF desde el enlace"}
                </button>
              )}
              {archivoPdf && <p role="status">PDF listo para guardar · {archivoPdf.name}</p>}
              {!archivoPdf && edicion !== "nuevo" && edicion?.pdf_nombre && (
                <label className="casilla">
                  <input type="checkbox" checked={quitarPdf} onChange={(e) => setQuitarPdf(e.target.checked)} />
                  Quitar PDF adjunto ({edicion.pdf_nombre})
                </label>
              )}
            </div>
          )}
          {lista.campos
            .filter((c) => !usoFijo || c.nombre !== "uso")
            .filter((c) => !c.privado && (c.nombre !== "estado" || (tarea.id !== "anuncios" && puedePublicar)))
            .map((campo) => campo.nombre === "miembros" ? (
              <IntegrantesGrupo
                key={campo.nombre}
                campo={campo}
                valores={valores}
                anteriores={edicion === "nuevo" ? [] : edicion.datos.miembros}
                errores={errores.miembros}
                cambiar={cambiar}
              />
            ) : (
              <CampoEditor
                key={campo.nombre}
                campo={campo}
                valor={valores[campo.nombre]}
                errores={errores[campo.nombre]}
                cambiar={cambiar}
              />
            ))}
          {lista.campos.some((c) => c.privado) && (
            <details
              open={lista.campos.some(
                (c) => c.privado && (c.obligatorio || errores[c.nombre]),
              )}
            >
              <summary>
                Información privada
                {lista.campos.some((c) => c.privado && c.obligatorio)
                  ? ""
                  : " (opcional)"}
              </summary>
              <p className="ayuda">
                {tarea.id === "reuniones"
                  ? "El texto completo está restringido. En Reunión Pública, el enlace, ID y contraseña de Zoom son públicos; no incluyas otras credenciales."
                  : "Solo visible para quienes tengan permiso. No se publica en la cartelera."}
              </p>
              {tarea.id === "personas" && edicion && edicion !== "nuevo" &&
                ((edicion.datos.canal_avisos === "whatsapp" && edicion.datos.telefono !== valores.telefono) ||
                 (edicion.datos.canal_avisos === "correo" && edicion.datos.email !== valores.email)) &&
                <p role="status" className="aviso">Al cambiar el destino se retira la autorización anterior. Guardá la ficha y volvé a elegir el canal cuando la persona confirme el nuevo dato.</p>}
              {lista.campos
                .filter((c) => c.privado)
                .map((campo) => (
                  <CampoEditor
                    key={campo.nombre}
                    campo={campo}
                    valor={valores[campo.nombre]}
                    errores={errores[campo.nombre]}
                    cambiar={cambiar}
                  />
                ))}
            </details>
          )}
          <p className="ayuda">
            * Campos obligatorios. Los datos privados no aparecen en la
            cartelera pública.
          </p>
          <div className="acciones">
            <button className="boton" type="submit">
              {abriendoSemana ? "Abriendo…" : guardando ? "Guardando…" :
                !puedePublicar ? "Guardar borrador" : tarea.id === "grupos" ? "Guardar grupo" : "Guardar cambios"}
            </button>
            {puedePublicar && lista.campos.some((c) => c.nombre === "estado") && (
              <>
                {(tarea.id !== "anuncios" || valores.estado === "borrador") && <button
                  className="boton secundario"
                  type="button"
                  onClick={() => void guardar("borrador")}
                >
                  Guardar borrador
                </button>}
                <button
                  className="boton"
                  type="button"
                  disabled={!!base}
                  onClick={() => {
                    if (tareasPublicables.has(tarea.id)) {
                      confirmarPublicacion("individual");
                      return;
                    }
                    if (
                      window.confirm(
                        "¿Publicar este programa para que aparezca en la cartelera pública?",
                      )
                    )
                      void guardar("publicado");
                  }}
                >
                  {tarea.id === "anuncios" ? "Publicar anuncio" : "Publicar"}
                </button>
              </>
            )}
            {puedePublicar && tarea.id === "anuncios" && edicion !== "nuevo" && edicion.datos.estado === "publicado" && (
              <button className="boton secundario" type="button" onClick={() => confirmarPublicacion("baja")}>
                Dar de baja
              </button>
            )}
            <button
              className="boton secundario"
              type="button"
              onClick={() => {
                if (descartar()) {
                  if (!contexto)
                    focoRetorno.current = {
                      desde: lista,
                      tarea: tarea.id,
                      selector:
                        edicion !== "nuevo"
                          ? `#registro-panel-${tarea.id}-${edicion.id} .admin-lapiz`
                          : `#panel-tarea-${tarea.id} #panel-crear-registro`,
                    };
                  setEdicion(null);
                  setBase(null);

                  setErrores({});
                  setRevision((r) => r + 1);
                  if (contexto) onCerrar?.();
                }
              }}
            >
              Cancelar
            </button>
          </div>
        </fieldset>
      </form>
    ) : null;
  if (!tareas)
    return (
      <section>
        {contexto ? <h2>Editar información</h2> : <h1>Administración</h1>}
        {contexto?.desdePendientes && <button type="button" className="enlace-boton" onClick={onCerrar}>
          ← Volver a pendientes
        </button>}
        {error ? (
          <p role="alert">
            {error}{" "}
            <button
              type="button"
              className="enlace-boton"
              onClick={() => setRevisionTareas((r) => r + 1)}
            >
              Reintentar carga
            </button>{" "}
            <a href="/cuenta/ingresar/?next=/panel/">Iniciar sesión</a>
          </p>
        ) : (
          <p role="status">Cargando tareas…</p>
        )}
      </section>
    );
  const panel = (
    <section
      hidden={!!pendiente}
      id={`panel-tarea-${tarea?.id || contexto?.tarea || "inicio"}`}
      className={`panel-trabajo admin-figma no-imprimir ${contexto ? "edicion-contextual" : ""}`}
    >
      {tarea && puedePublicar && tareasPublicables.has(tarea.id) && (
        <dialog ref={dialogoPublicacion} className="historial-asignaciones anuncio-visor" aria-labelledby="titulo-confirmacion-panel">
          <h2 id="titulo-confirmacion-panel">{confirmacionPublicacion === "baja" ? "Confirmar baja" : "Confirmar publicación"}</h2>
          <p>{confirmacionPublicacion === "baja"
            ? "El anuncio dejará de verse en público. Podrás volver a publicarlo desde Ver bajas. Los cambios sin guardar se descartarán."
            : "Los registros quedarán visibles en la cartelera pública durante las fechas configuradas."}</p>
          {confirmacionPublicacion === "lote" ? (
            <ul>{seleccionados.map((r) => <li key={r.id}>{r.titulo}</li>)}</ul>
          ) : tarea.id === "exhibidores" && lista ? (
            <p><strong>{String(valores.fecha)} · {String(valores.inicio).slice(0, 5)} – {String(valores.fin).slice(0, 5)}
              {" · "}{lista.campos.find(c => c.nombre === "lugar")?.opciones?.find(o => o.valor === String(valores.lugar))?.etiqueta}</strong></p>
          ) : (
            <p><strong>{String(valores.titulo || "Registro seleccionado")}</strong></p>
          )}
          <div className="acciones">
            <button type="button" className="boton secundario" autoFocus onClick={() => dialogoPublicacion.current?.close()}>Cancelar</button>
            <button type="button" className="boton" disabled={guardando} onClick={() => {
              dialogoPublicacion.current?.close();
              if (confirmacionPublicacion === "lote") void publicarSeleccion();
              else void guardar(confirmacionPublicacion === "baja" ? "cancelado" : "publicado");
            }}>{confirmacionPublicacion === "baja" ? "Confirmar baja" : "Confirmar publicación"}</button>
          </div>
        </dialog>
      )}
      {contexto ? (
        <>
          <h2>
            {contexto.soloBajas ? "Anuncios dados de baja" : contexto.soloBorradores ? "Borradores" : contexto.nuevo ? "Agregar información" : "Editar información"}
          </h2>
          <button
            className="enlace-boton"
            onClick={() => {
              if (descartar()) onCerrar?.();
            }}
          >
            {contexto.desdePendientes ? "← Volver a pendientes" : "Volver a esta sección"}
          </button>
        </>
      ) : (
        <>
          <div hidden={!!tarea}>
            <InicioAdministracion tareas={tareas} permisos={permisos} abrirTarea={abrirTarea} onGuardado={onGuardado}
              abrirPendiente={abrirPendiente} activo={!tarea && !pendiente} />
          </div>
          {tarea && (
            <button className="enlace-boton" type="button" disabled={guardando} onClick={() => abrirTarea(null)}>
              ← Volver a Administración
            </button>
          )}
        </>
      )}
      {mensaje && (
        <p id="panel-resultado" tabIndex={-1} className="aviso" role="status">
          {mensaje}
        </p>
      )}
      {error && (
        <p className="aviso error" role="alert">
          {error}{" "}
          <button
            className="enlace-boton"
            onClick={() => setRevision((r) => r + 1)}
          >
            Reintentar
          </button>
        </p>
      )}
      {tarea && (contexto ? <h2>{tarea.titulo}</h2> : (
        <h1 id="titulo-tarea-administracion" tabIndex={-1}>
          {lugares?.visibles.length === 1 ? `Lugares de ${lugares.visibles[0][1]}` : tarea.titulo}
        </h1>
      ))}
      {lugares && <>
        <div className="filtros-lugares" role="group" aria-label="Filtrar por uso">
          {lugares.filtros.map(([codigo, titulo]) => (
            <button type="button" key={codigo} aria-pressed={usoLugar === codigo}
              disabled={!!edicion} onClick={() => {
                setUsoLugar(codigo);
                setPagina(1);
                setMensaje("");
              }}>{titulo}</button>
          ))}
        </div>
        <p className="ayuda">
          {usoLugar === "pendiente"
            ? "Estos lugares necesitan un uso antes de aparecer en nuevas salidas o turnos."
            : "Los lugares compartidos aparecen tanto en Predicación como en Exhibidores."}{" "}
          {lugares.puedeEditar("ambos")
            ? "Cambiar el uso conserva las salidas y los turnos anteriores."
            : "Para cambiar su uso necesitás permiso de edición en ambas actividades."}
        </p>
      </>}
      {!contexto && permisos?.administracion && tarea?.crear && !edicion && !seleccionBorradores.length &&
        (tarea.id === "exhibidores" || tarea.id === "salidas") &&
        <ImportarPlanilla seccion={tarea.id === "salidas" ? "predicacion" : "exhibidores"}
          actualizar={() => { setRevision(r => r + 1); onGuardado?.(); }} />}
      {tarea?.id === "congregaciones" && (
        <p className="ayuda">Registrá la congregación de origen de los participantes de exhibidores. Cada entrada agrupa sus fichas en este directorio. Crear una entrada no activa otra cartelera ni comparte contactos.</p>
      )}
      {tarea?.id === "campanias" && (
        <p className="ayuda">Elegí las dos fechas. La campaña abarca todos los territorios y todas las salidas del período, incluidos el primer y el último día. El nombre es opcional.</p>
      )}
      {tarea?.id === "trabajos" && !edicion && (
        <ExportarTrabajo privado={!!permisos?.predicacion_privada} />
      )}
      {tarea?.id === "habilitados" && (
        <p className="ayuda">Creá una lista para cada función que quieras limitar. Sin lista, se puede elegir entre las personas activas. Los cambios se aplican a nuevas asignaciones.</p>
      )}
      {tarea?.id === "nombramientos" && (
        <p className="ayuda">Estos nombramientos son propios de esta congregación. Al desmarcar «Disponible para nuevas asignaciones»,
          las fichas y los requisitos existentes se conservan. Los permisos de las cuentas se administran por separado.</p>
      )}
      {tarea?.id === "requisitos-puestos" && (
        <p className="ayuda">Elegí la reunión, escribí el nombre del puesto tal como aparece en el programa y seleccioná quién puede ocuparlo. Para quitar una restricción de nombramiento, elegí «Cualquier persona activa».</p>
      )}
      {tarea?.id === "territorios" && permisos?.edicion?.territorios && permisos.edicion.manzanas &&
        <>
          <EditorLimites territorio={contexto?.registro} onGuardado={onGuardado} />
          <TrasladoManzanas onGuardado={onGuardado} />
        </>}
      {tarea && !lista && !error && <p role="status">Cargando registros…</p>}
      {vistaTurnos && tarea && lista && edicion !== "nuevo" && (
        <ListaTurnos lista={lista} filtros={filtrosTurnos} filtrar={setFiltrosTurnos}
          soloBorradores={!!contexto?.soloBorradores}
          seleccion={seleccionBorradores} seleccionar={setSeleccionBorradores}
          crear={tarea.crear ? () => (onEditarBorrador ?? abrir)("nuevo") : undefined}
          editar={tarea.editar ? onEditarBorrador ?? abrir : undefined}
          editando={edicion?.id} bloqueado={guardando || !!edicion}
          publicar={puedePublicar ? () => confirmarPublicacion("lote") : undefined}
          terminar={texto => {
            setMensaje(texto);
            setRevision(r => r + 1);
            if (texto) onGuardado?.();
            devolverFocoEdicion("#panel-resultado", "#titulo-tarea-administracion");
          }}>
          {formularioEdicion}
        </ListaTurnos>
      )}
      {!vistaTurnos && tarea && (lista || personas) && edicion !== "nuevo" && (
          <div className={personas ? "acciones controles-personas" : "acciones"}>
            <form
              className="acciones"
              onSubmit={(e) => {
                e.preventDefault();
                if (edicion) return;
                setFiltro(buscar);
                setPagina(1);
              }}
            >
              <label>
                Buscar
                <input
                  placeholder={personas ? "Nombre o apellido" : undefined}
                  disabled={personas && !!edicion}
                  value={buscar}
                  onChange={(e) => setBuscar(e.target.value)}
                />
              </label>
              <button className="boton secundario" disabled={!!edicion}>
                Buscar
              </button>
              {personas && filtro && (
                <button type="button" className="enlace-boton" disabled={!!edicion}
                  onClick={() => { setBuscar(""); setFiltro(""); setPagina(1); }}>
                  Ver todas
                </button>
              )}
            </form>
            {personas && !contexto && congregaciones && (
              <label>Congregación
                <select value={origen} disabled={!!edicion || enLote} onChange={e => {
                  setOrigen(e.target.value);
                  setPagina(1);
                  setMensaje("");
                }}>
                  {congregaciones.map(c => <option key={c.valor} value={c.valor || "local"}>{c.etiqueta}</option>)}
                  <option value="todas">Todas las congregaciones</option>
                </select>
              </label>
            )}
            {personas && (
              <label>Ordenar por
                <select value={ordenPersonas} disabled={!!edicion} onChange={e => {
                  setOrdenPersonas(e.target.value);
                  setPagina(1);
                }}>
                  <option value="nombre">Nombre · A a Z</option>
                  <option value="-nombre">Nombre · Z a A</option>
                  <option value="nombramiento">Nombramiento</option>
                  <option value="activas">Activas primero</option>
                  <option value="inactivas">Inactivas primero</option>
                  <option value="recientes">Más recientes</option>
                </select>
              </label>
            )}
            {puedeCrear && !contexto?.soloBajas && (
              <button
                className="boton"
                disabled={!!edicion || !lista || enLote}
                id="panel-crear-registro"
                onClick={() => onEditarBorrador ? onEditarBorrador("nuevo") : abrir("nuevo")}
              >
                {personas ? "Agregar persona" : tarea.id === "congregaciones" ? "Agregar congregación" : tarea.id === "nombramientos" ? "Crear nombramiento" : tarea.id === "exhibidores" ? "Nuevo turno" : "Crear nuevo"}
              </button>
            )}
            {personas && !contexto && directorio && (
              <button className="enlace-boton" disabled={!!edicion || enLote}
                onClick={() => abrirTarea(directorio)}>Otras congregaciones</button>
            )}
            {admiteLote && lista?.registros.some((r) => r.datos.estado === "borrador") && (
              <button type="button" className="boton" disabled={guardando || !!edicion || !seleccionados.length}
                onClick={() => confirmarPublicacion("lote")}>
                Publicar seleccionados{seleccionados.length ? ` (${seleccionados.length})` : ""}
              </button>
            )}
          </div>
      )}
      {!vistaTurnos && tarea && lista && edicion !== "nuevo" && (
        <>
          {personas ? (
            <div className="resumen-personas">
              <span role="status">{lista.total} {lista.total === 1 ? "persona" : "personas"} · Página {lista.pagina}</span>
              {nombramientos && !enLote && !edicion && !!lista.total && (
                <span>Marcá varias personas para asignarles un nombramiento.</span>
              )}
              {(lista.pagina > 1 || lista.hay_mas) && (
                <div className="acciones">
                  <button className="enlace-boton" disabled={!!edicion || lista.pagina === 1} onClick={() => setPagina(lista.pagina - 1)}>← Anterior</button>
                  <button className="enlace-boton" disabled={!!edicion || !lista.hay_mas} onClick={() => setPagina(lista.pagina + 1)}>Siguiente →</button>
                </div>
              )}
            </div>
          ) : (
          <p>
            {lista.total} {lista.total === 1 ? "registro" : "registros"} · Página {lista.pagina}
          </p>
          )}
          {nombramientos && enLote && (
            <AsignarNombramiento fichas={fichas} opciones={nombramientos} cambiar={setFichas}
              terminar={texto => {
                setFichas([]);
                setMensaje(texto);
                setRevision(r => r + 1);
                if (texto) onGuardado?.();
                devolverFocoEdicion("#panel-resultado", "#titulo-tarea-administracion");
              }} />
          )}
          {!lista.registros.length && (
            <p>{personas && filtro ? "No hay personas que coincidan con la búsqueda." :
              "No hay registros." + (puedeCrear ? " Puedes crear el primero." : "")}</p>
          )}
          {personas ? (
            <ListaPersonas lista={lista} edicion={edicion} bloqueada={guardando || !!edicion}
                accesos={!contexto && permisos?.accesos}
              fichas={fichas} seleccionar={nombramientos ? (r, marcada) => {
                setMensaje("");
                setFichas(actuales => marcada
                  ? [...actuales, { id: r.id, titulo: r.titulo, version: r.version, nombramiento: String(r.datos.nombramiento ?? "") }]
                  : actuales.filter(f => f.id !== r.id));
              } : undefined}
              editar={tarea.editar ? (r) => onEditarBorrador ? onEditarBorrador(r) : abrir(r) : undefined}>
              {formularioEdicion}
            </ListaPersonas>
          ) : (
          <div className="lista-programas">
            {lista.registros.map((r) => (
              <RenglonAdministrativo
                key={r.id}
                id={`registro-panel-${tarea.id}-${r.id}`}
                titulo={tarea.id === "lugares" ? (
                  <>{r.titulo} <small className="uso-lugar" data-uso={r.datos.uso}>{etiquetaUsoLugar(r.datos.uso)}</small></>
                ) : tarea.id === "nombramientos" ? (
                  <>{r.titulo} <small>{r.datos.activo ? "Activo" : "Inactivo"}</small></>
                ) : admiteLote && r.datos.estado === "borrador" ? (
                  <label className="borrador-seleccion">
                    <input type="checkbox" checked={seleccionBorradores.includes(r.id)} disabled={guardando || !!edicion}
                      aria-label={`Seleccionar para publicar: ${r.titulo}`}
                      onChange={(e) => {
                        const marcado = e.target.checked;
                        setSeleccionBorradores((ids) => marcado ? [...ids, r.id] : ids.filter((id) => id !== r.id));
                      }} />
                    <span>{tituloBorrador(r)}</span>
                  </label>
                ) : tituloBorrador(r)}
                editando={edicion !== null && edicion.id === r.id}
                acciones={
                  (lugares ? lugares.puedeEditar(r.datos.uso) : tarea.editar) && (puedePublicar || r.datos.estado === "borrador") && (tarea.id === "anuncios" || tarea.id === "nombramientos" ? (
                    <button className="boton secundario admin-lapiz editar-anuncio" type="button"
                      aria-label={`Editar ${r.titulo}`} disabled={guardando || !!edicion}
                      onClick={() => onEditarBorrador ? onEditarBorrador(r) : abrir(r)}>Editar</button>
                  ) : (
                    <BotonEditar
                      etiqueta={`Editar ${r.titulo}`}
                      disabled={guardando || !!edicion}
                      onClick={() => onEditarBorrador ? onEditarBorrador(r) : abrir(r)}
                    />
                  ))
                }
                lectura={tarea.id === "congregaciones" && fichasPersonas ?
                  <button type="button" className="enlace-boton" disabled={!!edicion}
                    onClick={() => { abrirTarea(fichasPersonas); setOrigen(String(r.id)); }}>
                    Ver personas de {r.titulo}
                  </button> : tarea.id === "nombramientos" ? null :
                  <>
                    {r.contexto && !r.avance && <p className="ayuda">{r.contexto}</p>}
                    <AvanceReunion avance={r.avance} disabled={guardando || !!edicion}
                      completar={tarea.editar && onEditarBorrador ? () => onEditarBorrador(r, true) : undefined}>
                      <dl className="admin-valores">
                        {lista.campos
                          .filter((c) => !c.privado && (tarea.id !== "lugares" || c.nombre !== "uso"))
                          .map((c) => (
                            <div key={c.nombre}>
                              <dt>{c.etiqueta}</dt>
                              <dd>{tarea.id === "anuncios" && c.nombre === "documento" && r.pdf_nombre
                                ? `PDF adjunto: ${r.pdf_nombre}` : mostrarValor(c, r.datos[c.nombre])}</dd>
                            </div>
                          ))}
                      </dl>
                      {tarea.reutilizar && (
                        <button
                          type="button"
                          disabled={!!edicion}
                          className="enlace-boton"
                          onClick={() => usarBase(r)}
                        >
                          Usar como base
                        </button>
                      )}
                    </AvanceReunion>
                  </>
                }
              >
                {formularioEdicion}
              </RenglonAdministrativo>
            ))}
          </div>
          )}
          {(pagina > 1 || lista.hay_mas) && (
            <div className="acciones">
              <button
                className="boton secundario"
                disabled={!!edicion || pagina === 1}
                onClick={() => setPagina((p) => p - 1)}
              >
                Anterior
              </button>
              <button
                className="boton secundario"
                disabled={!!edicion || !lista.hay_mas}
                onClick={() => setPagina((p) => p + 1)}
              >
                Siguiente
              </button>
            </div>
          )}
        </>
      )}
      {edicion === "nuevo" && formularioEdicion}
    </section>
  );
  return <>
    {panel}
    {pendiente && (
      <div id="editor-pendiente" tabIndex={-1}>
        {pendiente.tarea === "reuniones" && pendiente.tipo ? (
          <EditorReunion tipo={pendiente.tipo} registroInicial={pendiente.id}
            completarPendientes={pendiente.vacantes > 0} claveRecuperacion={permisos?.clave_recuperacion}
            puedePublicar={!!permisos?.publicacion?.reuniones} puedeRetirar={!!permisos?.retiro?.reuniones}
            puedeAvisar={permisos?.avisos_reuniones} volver={volverAPendientes} onGuardado={onGuardado} />
        ) : pendiente.tarea === "salidas" ? (
          <EditorPredicacion fechaInicial={pendiente.fecha} registroInicial={pendiente.id}
            claveRecuperacion={permisos?.clave_recuperacion_salidas}
            puedePublicar={!!permisos?.publicacion?.salidas} puedeRetirar={!!permisos?.retiro?.salidas}
            puedeAvisar={permisos?.avisos_salidas} volver={volverAPendientes} onGuardado={onGuardado} />
        ) : (
          <Panel contexto={{ tarea: pendiente.tarea, registro: pendiente.id, desdePendientes: true }}
            permisos={permisos} onCerrar={volverAPendientes} onGuardado={onGuardado} />
        )}
      </div>
    )}
  </>;
}

function ListaPersonas({ lista, edicion, bloqueada, editar, children, fichas, seleccionar, accesos }: {
  accesos?: boolean;
  lista: Lista;
  edicion: Registro | null;
  bloqueada: boolean;
  editar?: (persona: Registro) => void;
  fichas: FichaSeleccionada[];
  seleccionar?: (persona: Registro, marcada: boolean) => void;
  children: ReactNode;
}) {
  const { registros, campos } = lista;
  const marcadas = new Set(fichas.map(f => f.id));
  if (!registros.length) return null;
  const cargo = campos.find(c => c.nombre === "nombramiento" && !c.privado);
  const origenes = campos.find(c => c.nombre === "procedencia");
  const estado = campos.some(c => c.nombre === "activo" && !c.privado);
  const mitad = Math.ceil(registros.length / 2);
  const bloques = registros.length >= 8
    ? [registros.slice(0, mitad), registros.slice(mitad)]
    : [registros];
  return (
    <div className="lista-personas">
      {bloques.map((filas, i) => (
        <table key={i} aria-label={bloques.length === 1 ? "Personas" : `Personas, bloque ${i + 1} de 2`}>
          <thead>
            <tr>
              <th scope="col">Nombre</th>
              {cargo && <th scope="col">Nombramiento</th>}
              {estado && <th scope="col">Estado</th>}
              {editar && <th scope="col"><span className="solo-lectores">Acciones</span></th>}
            </tr>
          </thead>
          <tbody>
            {filas.map(r => (
              <tr key={r.id} id={`registro-panel-personas-${r.id}`} className="admin-renglon">
                {edicion?.id === r.id ? (
                  <td className="persona-abierta" colSpan={1 + Number(!!cargo) + Number(estado) + Number(!!editar)}>
                    {children}
                  </td>
                ) : (
                  <>
                    <th scope="row"><h3>
                      {seleccionar && !r.trasladada ? (
                        <label className="marcar-persona">
                          <input type="checkbox" aria-label={`Seleccionar a ${r.titulo}`}
                            checked={marcadas.has(r.id)} disabled={bloqueada || (!marcadas.has(r.id) && fichas.length >= 200)}
                            onChange={e => seleccionar(r, e.target.checked)} />
                          {r.titulo}
                        </label>
                      ) : r.titulo}
                      {origenes && r.datos.procedencia && <small> · {mostrarValor(origenes, r.datos.procedencia)}</small>}
                    </h3></th>
                    {cargo && <td className="persona-nombramiento">
                      {mostrarValor(cargo, r.datos.nombramiento)}
                    </td>}
                    {estado && <td className="persona-estado">
                      <span className={r.datos.activo ? "activa" : ""}>{r.datos.activo ? "Activa" : "Inactiva"}</span>
                    </td>}
                    {editar && <td className="persona-acciones">
                      <button type="button" className="admin-lapiz" aria-label={`Editar ${r.titulo}`}
                        disabled={bloqueada || !!fichas.length} onClick={() => editar(r)}>Editar</button>
                      {accesos && !r.trasladada && !r.datos.procedencia && !bloqueada && !fichas.length &&
                        (r.datos.activo || r.cuenta_vinculada) &&
                        <a className="vinculo-cuenta" href={`/panel/?accesos=usuarios&persona=${r.id}`}
                          aria-label={`Gestionar cuenta de ${r.titulo}`}>Cuenta</a>}
                    </td>}
                  </>
                )}
              </tr>
            ))}
          </tbody>
        </table>
      ))}
    </div>
  );
}

function IntegrantesGrupo({ campo, valores, anteriores, errores, cambiar }: {
  campo: Campo;
  valores: Valores;
  anteriores: Valor;
  errores?: string[];
  cambiar: (nombre: string, valor: Valor) => void;
}) {
  const opciones = campo.opciones ?? [];
  const ids = Array.isArray(valores.miembros) ? valores.miembros.map(String) : [];
  const previos = Array.isArray(anteriores) ? anteriores.map(String) : [];
  const responsables = [valores.superintendente, valores.auxiliar].map(String);
  const faltan = opciones.filter(o => responsables.includes(o.valor) && !ids.includes(o.valor));
  const bajas = opciones.filter(o => previos.includes(o.valor) && !ids.includes(o.valor));
  return (
    <div className="grupo-integrantes">
      <div className="acciones">
        <strong role="status">Integrantes seleccionados · {ids.length}</strong>
        {!!faltan.length && (
          <button type="button" className="boton secundario"
            onClick={() => cambiar("miembros", [...ids, ...faltan.map(o => o.valor)])}>
            Incluir a los responsables
          </button>
        )}
      </div>
      {!!faltan.length && (
        <p className="ayuda">Responsables fuera de la lista de integrantes: {faltan.map(o => o.etiqueta).join(", ")}.</p>
      )}
      {opciones.length ? (
        <CampoEditor campo={campo} valor={ids} errores={errores} cambiar={cambiar} />
      ) : (
        <p>Todavía no hay personas activas. Puedes guardar el grupo y agregar fichas desde Administración → Personas.</p>
      )}
      {!!bajas.length && (
        <p className="aviso" role="status">Bajas al guardar el grupo: {bajas.map(o => o.etiqueta).join(", ")}.</p>
      )}
      {valores.activo && <p className="ayuda">Al guardar, el grupo, los responsables y los integrantes serán visibles en la cartelera pública.</p>}
    </div>
  );
}

function CampoEditor({
  campo,
  valor,
  errores,
  cambiar,
}: {
  campo: Campo;
  valor: Valor;
  errores?: string[];
  cambiar: (nombre: string, valor: Valor) => void;
}) {
  const id = `panel-${campo.nombre}`;
  const idError = errores?.length ? `${id}-error` : undefined;
  const descripcion = [campo.ayuda ? `${id}-ayuda` : undefined, idError]
    .filter(Boolean)
    .join(" ");
  const accesibilidad = {
    "aria-invalid": Boolean(errores?.length),
    "aria-describedby": descripcion || undefined,
  };
  return (
    <div className="panel-campo">
      {campo.nombre !== "miembros" && (
        <label htmlFor={id}>
          {campo.etiqueta}
          {campo.obligatorio ? " *" : ""}
        </label>
      )}
      {campo.tipo === "checkbox" ? (
        <input
          id={id}
          type="checkbox"
          {...accesibilidad}
          checked={Boolean(valor)}
          onChange={(e) => cambiar(campo.nombre, e.target.checked)}
        />
      ) : campo.tipo === "multiple" || campo.tipo === "select" ? (
        <SelectorOpciones
          id={id}
          etiqueta={campo.etiqueta}
          opciones={(campo.opciones || []).filter(o => !o.inactiva ||
            (Array.isArray(valor) ? valor.map(String).includes(o.valor) : String(valor) === o.valor))}
          valor={
            campo.tipo === "multiple"
              ? Array.isArray(valor)
                ? valor.map(String)
                : []
              : String(valor ?? "")
          }
          multiple={campo.tipo === "multiple"}
          soloCoincidencias={campo.nombre === "miembros"}
          obligatorio={campo.obligatorio}
          invalido={!!errores?.length}
          descripcion={descripcion || undefined}
          cambiar={(v) => cambiar(campo.nombre, v)}
        />
      ) : campo.tipo === "textarea" ? (
        <textarea
          id={id}
          rows={4}
          {...accesibilidad}
          value={String(valor ?? "")}
          onChange={(e) => cambiar(campo.nombre, e.target.value)}
        />
      ) : (
        <input
          id={id}
          type={campo.tipo}
          step={campo.tipo === "number" ? "any" : undefined}
          value={String(valor ?? "")}
          required={campo.obligatorio}
          {...accesibilidad}
          onChange={(e) => cambiar(campo.nombre, e.target.value)}
        />
      )}
      {campo.ayuda && (
        <p className="ayuda" id={`${id}-ayuda`}>
          {campo.ayuda}
        </p>
      )}
      {idError && (
        <p className="error" id={idError}>
          {errores?.join(" ")}
        </p>
      )}
    </div>
  );
}

function tituloBorrador(r: Registro) {
  if (!r.avance) return r.titulo;
  const titulo = String(r.datos.titulo || "");
  return <>{fechaLegible(String(r.datos.fecha))} · {String(r.datos.hora).slice(0, 5)}
    {titulo && titulo !== "Vida y Ministerio Cristianos" && <small className="titulo-borrador">{titulo}</small>}
  </>;
}

function AvanceReunion({ avance, completar, disabled, children }: {
  avance?: Avance;
  completar?: () => void;
  disabled: boolean;
  children: ReactNode;
}) {
  if (!avance) return children;
  const { estado, pendientes } = resumenAvance(avance);
  return (
    <>
      <div className="avance-reunion">
        <div>
          <strong>{estado}</strong>
          {avance.total > 0 && <> · {avance.asignados} de {avance.total} puestos asignados</>}
          {pendientes && <div className="ayuda">Por asignar · {pendientes}</div>}
        </div>
        {pendientes && completar && (
          <button type="button" className="boton secundario" disabled={disabled} onClick={completar}>
            Completar pendientes
          </button>
        )}
      </div>
      <details>
        <summary>Datos de la reunión</summary>
        {children}
      </details>
    </>
  );
}

function mostrarValor(campo: Campo, valor: Valor | undefined) {
  if (campo.tipo === "checkbox") return valor ? "Sí" : "No";
  const etiqueta = (v: string) =>
    campo.opciones?.find((o) => o.valor === v)?.etiqueta || v;
  if (Array.isArray(valor))
    return (
      valor.map((v) => etiqueta(String(v))).join(", ") || "Sin seleccionar"
    );
  if (valor == null || valor === "") return "Sin completar";
  return etiqueta(String(valor));
}
