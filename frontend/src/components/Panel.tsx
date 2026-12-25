import { useEffect, useRef, useState } from "react";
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

import { BotonEditar, RenglonAdministrativo } from "./RenglonAdministrativo";
import { SelectorOpciones } from "./SelectorOpciones";
import { TrasladoManzanas } from "./TrasladoManzanas";
import { EditorLimites } from "./EditorLimites";

type Valor = string | number | boolean | string[] | number[] | null;
type Valores = Record<string, Valor>;
interface Tarea {
  id: string;
  grupo: string;
  titulo: string;
  crear: boolean;
  editar: boolean;
  reutilizar: boolean;
}
const tareasPublicables = new Set(["anuncios", "reuniones", "salidas", "limpieza", "agasajo", "exhibidores"]);
const tareasHabituales = new Set(["personas", "grupos", "integrantes", "lugares", "habilitados", "requisitos-puestos"]);
const editoresCartelera = [
  { seccion: "entre-semana", tarea: "reuniones", titulo: "Vida y Ministerio" },
  { seccion: "reunion-publica", tarea: "reuniones", titulo: "Reunión Pública" },
  { seccion: "predicacion", tarea: "salidas", titulo: "Predicación" },
  { seccion: "limpieza", tarea: "limpieza", titulo: "Limpieza" },
];

interface Campo {
  nombre: string;
  etiqueta: string;
  tipo: string;
  obligatorio: boolean;
  privado: boolean;
  ayuda: string;
  opciones: { valor: string; etiqueta: string }[] | null;
}
interface Registro {
  id: number;
  titulo: string;
  contexto: string;
  datos: Valores;
  version: string;
  pdf_nombre?: string;
  version_publicacion?: string;
}
interface Lista {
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
  permisos,
}: {
  contexto?: {
    tarea: string;
    registro?: number;
    nuevo?: boolean;
    grupo?: number;
    soloBorradores?: boolean;
    soloBajas?: boolean;
    tipo?: string;
  };
  onCerrar?: () => void;
  onGuardado?: () => void;
  onEditarBorrador?: (registro: Registro | "nuevo") => void;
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
  const [lista, setLista] = useState<Lista | null>(null);
  const [pagina, setPagina] = useState(1);
  const [buscar, setBuscar] = useState("");
  const [filtro, setFiltro] = useState("");
  const [revision, setRevision] = useState(0);
  const [error, setError] = useState("");
  const [mensaje, setMensaje] = useState("");
  const [seleccionBorradores, setSeleccionBorradores] = useState<number[]>([]);
  const [confirmacionPublicacion, setConfirmacionPublicacion] = useState<"individual" | "lote" | "baja">("individual");
  const dialogoPublicacion = useRef<HTMLDialogElement>(null);
  const [edicion, setEdicion] = useState<Registro | "nuevo" | null>(null);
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
    if (contexto?.registro) query.set("registro", String(contexto.registro));
    if (contexto?.grupo) query.set("grupo", String(contexto.grupo));
    if (contexto?.soloBorradores) query.set("estado", "borrador");
    if (contexto?.soloBajas) query.set("estado", "cancelado");
    if (contexto?.tipo) query.set("tipo", contexto.tipo);
    void obtener<Lista>(`/api/panel/${tarea.id}/?${query}`, controller.signal)
      .then((r) => {
        setLista(r);
        if (contexto) {
          if (contexto.nuevo) {
            setEdicion("nuevo");
            setValores(r.iniciales);
            setFirmaInicial(firmaFormulario(r.iniciales, r.campos));
          } else if (contexto.registro) {
            const registro = r.registros.find(
              (v) => v.id === contexto.registro,
            );
            if (registro) {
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
  }, [tarea, pagina, filtro, revision, contexto?.registro, contexto?.nuevo, contexto?.soloBorradores, contexto?.soloBajas, contexto?.tipo]);
  const cambiado = Boolean(
    edicion &&
      lista &&
      (base || archivoPdf || quitarPdf || firmaFormulario(valores, lista.campos) !== firmaInicial),
  );
  useCambiosPendientes(cambiado);
  useEffect(() => {
    setArchivoPdf(null);
    setQuitarPdf(false);
    if (!edicion) return;
    requestAnimationFrame(() =>
      document
        .querySelector<HTMLElement>(
          ".panel-formulario input, .panel-formulario select, .panel-formulario textarea",
        )
        ?.focus(),
    );
  }, [edicion]);

  function descartar() {
    return (
      !cambiado ||
      window.confirm("Hay cambios sin guardar. ¿Quieres descartarlos?")
    );
  }
  function abrirTarea(destino: Tarea) {
    if (destino.id !== tarea?.id) {
      if (!descartar()) return;
      focoRetorno.current = null;
      setTarea(destino);
      setLista(null);
      setBase(null);
      setEdicion(null);
      setErrores({});
      setPagina(1);
      setFiltro("");
      setBuscar("");
      setMensaje("");
    }
    devolverFocoEdicion("#titulo-tarea-administracion");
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
    const iniciales = registro === "nuevo" ? lista.iniciales : registro.datos;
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
    setValores((v) => ({ ...v, [nombre]: valor }));
  }
  const admiteLote = Boolean(tarea?.editar && tareasPublicables.has(tarea.id));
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
      setMensaje(
        baja ? "Anuncio dado de baja."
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
  const formularioEdicion =
    tarea && lista && edicion ? (
      <form
        className="panel-formulario"
        onSubmit={(e) => {
          e.preventDefault();
          if (tareasPublicables.has(tarea.id) && valores.estado === "publicado")
            confirmarPublicacion("individual");
          else void guardar();
        }}
      >
        <h3>{tarea.id === "grupos"
          ? edicion === "nuevo" ? "Crear grupo" : "Editar grupo"
          : edicion === "nuevo" ? "Crear nuevo" : "Editar registro"}</h3>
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
                disabled={guardando}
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
            .filter((c) => !c.privado && (tarea.id !== "anuncios" || c.nombre !== "estado"))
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
                tarea.id === "grupos" ? "Guardar grupo" : "Guardar cambios"}
            </button>
            {lista.campos.some((c) => c.nombre === "estado") && (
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
            {tarea.id === "anuncios" && edicion !== "nuevo" && edicion.datos.estado === "publicado" && (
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
  const herramientas = tareas.filter((t) => t.id !== "exhibidores");
  const principales = herramientas.filter(
    (t) => tareasHabituales.has(t.id) && (t.crear || t.editar),
  );
  const adicionales = herramientas.filter((t) => !principales.includes(t));
  const enlacesCartelera = editoresCartelera.filter(
    ({ tarea }) => permisos?.edicion?.[tarea] || permisos?.creacion?.[tarea],
  );
  function botonTarea(t: Tarea) {
    return (
      <button
        key={t.id}
        type="button"
        className="boton secundario"
        disabled={guardando}
        aria-pressed={tarea?.id === t.id}
        onClick={() => abrirTarea(t)}
      >
        {t.titulo}
      </button>
    );
  }
  return (
    <section
      id={`panel-tarea-${tarea?.id || "inicio"}`}
      className={`panel-trabajo admin-figma no-imprimir ${contexto ? "edicion-contextual" : ""}`}
    >
      {tarea && tareasPublicables.has(tarea.id) && (
        <dialog ref={dialogoPublicacion} className="historial-asignaciones anuncio-visor" aria-labelledby="titulo-confirmacion-panel">
          <h2 id="titulo-confirmacion-panel">{confirmacionPublicacion === "baja" ? "Confirmar baja" : "Confirmar publicación"}</h2>
          <p>{confirmacionPublicacion === "baja"
            ? "El anuncio dejará de verse en público. Podrás volver a publicarlo desde Ver bajas. Los cambios sin guardar se descartarán."
            : "Los registros quedarán visibles en la cartelera pública durante las fechas configuradas."}</p>
          {confirmacionPublicacion === "lote" ? (
            <ul>{seleccionados.map((r) => <li key={r.id}>{r.titulo}</li>)}</ul>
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
            Volver a esta sección
          </button>
        </>
      ) : (
        <h1>Administración</h1>
      )}
      {!contexto && (
        <>
          {enlacesCartelera.length > 0 && (
            <nav className="panel-accesos" aria-labelledby="editores-cartelera">
              <h2 id="editores-cartelera">Editar en la cartelera</h2>
              <div className="acciones">
                {enlacesCartelera.map(({ seccion, titulo }) => (
                  <a key={seccion} href={`/#${seccion}`}>{titulo}</a>
                ))}
              </div>
            </nav>
          )}
          {principales.length > 0 && (
            <nav className="panel-accesos" aria-label="Tareas de edición">
              <h2>Personas, grupos y lugares</h2>
              <div className="acciones">
                {principales.map(botonTarea)}
                {permisos?.traslados && <a href="/admin/traslados/">Traslados de personas</a>}
              </div>
            </nav>
          )}
          {adicionales.length > 0 && (
            <details>
              <summary>Más herramientas</summary>
              <nav className="panel-tareas" aria-label="Herramientas adicionales">
                {[...new Set(adicionales.map((t) => t.grupo))].map((grupo) => (
                  <div key={grupo}>
                    <h2>{grupo}</h2>
                    {adicionales.filter((t) => t.grupo === grupo).map(botonTarea)}
                  </div>
                ))}
              </nav>
            </details>
          )}
          {!herramientas.length && (
            <p className="aviso">Tu cuenta no tiene tareas asignadas en este panel.</p>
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
      {tarea && <h2 id={contexto ? undefined : "titulo-tarea-administracion"} tabIndex={contexto ? undefined : -1}>{tarea.titulo}</h2>}
      {tarea?.id === "habilitados" && (
        <p className="ayuda">Creá una lista para cada función que quieras limitar. Sin lista, se puede elegir entre las personas activas. Los cambios se aplican a nuevas asignaciones.</p>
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
      {tarea && lista && edicion !== "nuevo" && (
        <>
          <div className="acciones">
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
                  value={buscar}
                  onChange={(e) => setBuscar(e.target.value)}
                />
              </label>
              <button className="boton secundario" disabled={!!edicion}>
                Buscar
              </button>
            </form>
            {tarea.crear && !contexto?.soloBajas && (
              <button
                className="boton"
                disabled={!!edicion}
                id="panel-crear-registro"
                onClick={() => onEditarBorrador ? onEditarBorrador("nuevo") : abrir("nuevo")}
              >
                Crear nuevo
              </button>
            )}
            {admiteLote && lista.registros.some((r) => r.datos.estado === "borrador") && (
              <button type="button" className="boton" disabled={guardando || !!edicion || !seleccionados.length}
                onClick={() => confirmarPublicacion("lote")}>
                Publicar seleccionados{seleccionados.length ? ` (${seleccionados.length})` : ""}
              </button>
            )}
          </div>
          <p>
            {lista.total} {lista.total === 1 ? "registro" : "registros"} · Página {lista.pagina}
          </p>
          {!lista.registros.length && (
            <p>No hay registros. Puedes crear el primero.</p>
          )}
          <div className="lista-programas">
            {lista.registros.map((r) => (
              <RenglonAdministrativo
                key={r.id}
                id={`registro-panel-${tarea.id}-${r.id}`}
                titulo={admiteLote && r.datos.estado === "borrador" ? (
                  <label className="borrador-seleccion">
                    <input type="checkbox" checked={seleccionBorradores.includes(r.id)} disabled={guardando || !!edicion}
                      aria-label={`Seleccionar para publicar: ${r.titulo}`}
                      onChange={(e) => {
                        const marcado = e.target.checked;
                        setSeleccionBorradores((ids) => marcado ? [...ids, r.id] : ids.filter((id) => id !== r.id));
                      }} />
                    <span>{r.titulo}</span>
                  </label>
                ) : r.titulo}
                editando={edicion !== null && edicion.id === r.id}
                acciones={
                  tarea.editar && (tarea.id === "anuncios" ? (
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
                lectura={
                  <>
                    <p className="ayuda">{r.contexto}</p>
                    <dl className="admin-valores">
                      {lista.campos
                        .filter((c) => !c.privado)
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
                  </>
                }
              >
                {formularioEdicion}
              </RenglonAdministrativo>
            ))}
          </div>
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
      {!contexto && (
        <p className="ayuda">
          <a href="/admin/">Configuración avanzada</a> · Cuentas, permisos y
          geometrías avanzadas.
        </p>
      )}
    </section>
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
          opciones={campo.opciones || []}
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
