import { HojaPreparacionPredicacion } from "./HojaPreparacionPredicacion";
import { AvisosHorarioSalidas, AvisoHorarioSalida } from "./AvisosHorarioSalidas";
import { SemanaAnterior } from "./RecuperacionPredicacion";
import { BotonAvisos } from "./BotonAvisos";
import { PieEdicionPrograma } from "./PieEdicionPrograma";
import { RevisionPublicacion, type Revision } from "./RevisionPublicacion";
import { useEffect, useMemo, useRef, useState } from "react";
import { useCambiosPendientes } from "../lib/useCambiosPendientes";
import { useCopiaLocal } from "../lib/useCopiaLocal";
import {
  borrarCopia, firmaPublica, guardarCopia, restaurarPredicacion, type CopiaPredicacion,
} from "../lib/copiasPredicacion";
import {
  leerTokenCsrf,
  errorFormulario,
  comprobarRespuestaEdicion,
  mensajeErrorEdicion,
} from "../lib/api";
import { fechaLegible, fechaLocal, obtener, sumarDias } from "../lib/cartelera";
import type { Registro } from "../lib/cartelera";
import { devolverFocoEdicion } from "../lib/focoEdicion";
import { firmaSalidas } from "../lib/cambiosEdicion";
import { Programa } from "./Programa";
import { SelectorPersonaIntegrado as SelectorPersona } from "./SelectorPersonaIntegrado";
import { SelectorTerritorios } from "./SelectorTerritorios";
import { CampoEncuentro } from "./CampoEncuentro";
import { SelectorHoraSalida } from "./SelectorHoraSalida";
import { personasParaSalida } from "../lib/predicacion";
export type Fila = {
  id?: number | null;
  fecha: string;
  hora: string;
  modalidad: string;
  lugar: number | null;
  encuentro: string;
  conductor: number | null;
  auxiliar: number | null;
  territorios: number[];
  notas: string;
  notas_privadas: string;
  telefono_conductor: string;
  telefono_auxiliar: string;
  acceso_virtual: string;
  estado: string;
};
export type Documento = {
  desde: string;
  hasta: string;
  version: string;
  filas: Fila[];
  retiros_con_avisos?: number[];
};
export type Catalogos = {
  puede_privado: boolean;
  personas: { id: number; nombre: string; activo: boolean }[];
  habilitados?: Partial<Record<"conductor" | "auxiliar", number[]>>;
  lugares: { id: number; nombre: string; direccion?: string }[];
  territorios: { id: number; codigo: string }[];
};
const privados = ["notas_privadas", "telefono_conductor", "telefono_auxiliar", "acceso_virtual"] as const;
function firmaPeriodo(filas: Fila[]) {
  return firmaSalidas([...filas].sort((a, b) => (a.id ?? 0) - (b.id ?? 0)));
}
function huella(filas: Fila[]) {
  return {
    completa: firmaPeriodo(filas),
    recuperable: firmaPublica(filas),
    originales: new Map(filas.map(f => [f.id, f])),
  };
}
function lunes(fecha: string) {
  const d = new Date(`${fecha}T00:00:00Z`);
  return sumarDias(fecha, -((d.getUTCDay() + 6) % 7));
}
export function EditorPredicacion({
  volver,
  integrado = false,
  puedePublicar = true,
  puedeRetirar = true,
  puedeAvisar = false,
  fechaInicial,
  registroInicial,
  claveRecuperacion,
  copiaInicial,
  onGuardado,
}: {
  volver: () => void;
  integrado?: boolean;
  puedePublicar?: boolean;
  puedeRetirar?: boolean;
  puedeAvisar?: boolean;
  fechaInicial?: string;
  registroInicial?: number;
  claveRecuperacion?: string;
  copiaInicial?: CopiaPredicacion;
  onGuardado?: () => void;
}) {
  const [masOpciones, setMasOpciones] = useState(false);
  const [editando, setEditando] = useState<number | null>(null);

  const [desde, setDesde] = useState(() => lunes(fechaInicial || fechaLocal()));
  const semanaActual = lunes(fechaLocal());
  const [doc, setDoc] = useState<Documento | null>(null);
  const [revisionCarga, setRevisionCarga] = useState(0);
  const [catalogos, setCatalogos] = useState<Catalogos | null>(null);
  const [eliminar, setEliminar] = useState<number[]>([]);
  const firmaGuardada = useRef<ReturnType<typeof huella> | null>(null);
  const dirty = Boolean(
    doc &&
      (eliminar.length || firmaPeriodo(doc.filas) !== firmaGuardada.current?.completa),
  );
  const [copiaAnterior, setCopiaAnterior] = useState(false);
  const pendiente = useRef(copiaInicial);
  const cambios = useMemo(() => doc && dirty && (eliminar.length ||
    firmaPublica(doc.filas) !== firmaGuardada.current?.recuperable)
    ? { doc, eliminar } : null, [doc, dirty, eliminar]);
  const copia = useCopiaLocal(claveRecuperacion, "predicacion", cambios, guardarCopia, borrarCopia);
  const privadosPendientes = dirty && catalogos?.puede_privado && doc?.filas.some(f => {
    const antes = firmaGuardada.current?.originales.get(f.id);
    return privados.some(campo => (f[campo] ?? "") !== (antes?.[campo] ?? ""));
  });
  const [revisionPublicacion, setRevisionPublicacion] = useState<Revision | null>(null);
  const [busy, setBusy] = useState(false);
  const [destinoFoco, setDestinoFoco] = useState<string | null>(null);
  const salidaInicial = useRef(registroInicial);
  const [error, setError] = useState("");
  const [mensaje, setMensaje] = useState("");
  const [preview, setPreview] = useState<Registro[] | null>(null);
  const [base, setBase] = useState(() => sumarDias(lunes(fechaLocal()), -7));
  const [keepNotas, setKeepNotas] = useState(false);
  const [keepTerritorios, setKeepTerritorios] = useState(false);
  useEffect(() => {
    if (busy || !destinoFoco) return;
    devolverFocoEdicion(destinoFoco);
    setDestinoFoco(null);
  }, [busy, destinoFoco, doc]);
  useEffect(() => {
    const controller = new AbortController();
    setDoc(null);
    setCopiaAnterior(false);
    setError("");
    setMensaje("");
    void obtener<Documento & Catalogos>(
      `/api/editores/predicacion/?desde=${desde}&hasta=${sumarDias(desde, 6)}`,
      controller.signal,
    )
      .then((r) => {
        if (controller.signal.aborted) return;
        firmaGuardada.current = huella(r.filas);
        const inicial = pendiente.current;
        pendiente.current = undefined;
        const recuperada = inicial && restaurarPredicacion(inicial, r);
        if (inicial && recuperada) {
          copia.origen.current = inicial;
          setMensaje("Cambios recuperados. Revisá la semana antes de guardar.");
        } else if (inicial) {
          setCopiaAnterior(true);
        }
        setDoc(recuperada || r);
        setEditando(null);
        setCatalogos(r);
        setEliminar(recuperada && inicial ? inicial.eliminar : []);

        setPreview(null);
        if (salidaInicial.current) {
          const indice = r.filas.findIndex(f => f.id === salidaInicial.current);
          salidaInicial.current = undefined;
          if (indice < 0) setError("La salida ya no figura en esta semana. Volvé a consultar los pendientes.");
          else setDestinoFoco(`#salida-editor-${indice}`);
        }
      })
      .catch((e: Error) => {
        if (!controller.signal.aborted) setError(e.message);
      });
    return () => controller.abort();
  }, [desde, revisionCarga, copia.origen]);
  useCambiosPendientes(dirty, copia.limpiar);
  function cambiar(filas: Fila[]) {
    if (doc) {
      setDoc({ ...doc, filas });

      setPreview(null);
      setMensaje("");
    }
  }
  function fila(i: number, datos: Partial<Fila>) {
    if (doc)
      cambiar(doc.filas.map((f, j) => (i === j ? { ...f, ...datos } : f)));
  }
  function quitarSalidaNueva(indice: number) {
    const salida = doc?.filas[indice];
    if (!doc || !salida || salida.id != null) return;
    setEditando(null);
    cambiar(doc.filas.filter((_, i) => i !== indice));
  }
  function nueva() {
    if (doc) {
      setEditando(doc.filas.length);
      setDestinoFoco(`#salida-editor-${doc.filas.length} [data-hora-salida]`);
      cambiar([
        ...doc.filas,
        {
          fecha: desde,
          hora: "",
          modalidad: "presencial",
          lugar: null,
          encuentro: "",
          conductor: null,
          auxiliar: null,
          territorios: [],
          notas: "",
          notas_privadas: "",
          telefono_conductor: "",
          telefono_auxiliar: "",
          acceso_virtual: "",
          estado: "borrador",
        },
      ]);
    }
  }
  function lugarParaNuevaSalida(id: number | null) {
    return catalogos?.lugares.some(l => l.id === id) ? id : null;
  }
  async function copiar(fecha: string, opciones: {
    conservarNotas?: boolean;
    conservarTerritorios?: boolean;
    desdeHoja?: boolean;
  } = {}) {
    if (!doc || !fecha || busy) return;
    const origen = lunes(fecha);
    if (origen === desde) {
      setError("Selecciona una semana anterior distinta.");
      return;
    }
    setBusy(true);
    setError("");
    try {
      const r = await obtener<Documento>(
        `/api/editores/predicacion/?desde=${origen}&hasta=${sumarDias(origen, 6)}`,
      );
      const elegibles = opciones.desdeHoja ? r.filas.filter(f => f.estado !== "cancelado") : r.filas;
      if (elegibles.length === 0) {
        setMensaje("La semana elegida no tiene salidas para usar como base.");
        return;
      }
      const filas: Fila[] = elegibles.map((f) => ({
        fecha: sumarDias(
          desde,
          Math.round((Date.parse(f.fecha) - Date.parse(origen)) / 86400000),
        ),
        hora: f.hora,
        modalidad: f.modalidad,
        lugar: lugarParaNuevaSalida(f.lugar),
        encuentro: f.encuentro,
        conductor: null,
        auxiliar: null,
        territorios: opciones.conservarTerritorios ? f.territorios : [],
        notas: opciones.conservarNotas ? f.notas : "",
        notas_privadas: "",
        telefono_conductor: "",
        telefono_auxiliar: "",
        acceso_virtual: "",
        estado: "borrador",
      }));
      cambiar([...doc.filas, ...filas]);
      setMensaje(
        `${filas.length === 1 ? "Se agregó 1 salida" : `Se agregaron ${filas.length} salidas`} para completar. Guardá los cambios cuando estén listos.` +
        (filas.some((fila, i) => elegibles[i].lugar && !fila.lugar)
          ? " Revisá los lugares pendientes. Algunos ya no están disponibles para Predicación." : ""),
      );
      if (opciones.desdeHoja) setDestinoFoco('#salida-editor-0 input[role="combobox"]');
    } catch (e) {
      setError((e as Error).message);
    } finally {
      setBusy(false);
    }
  }
  async function enviar(accion: string, objetivos: number[] = [], indiceSalida?: number) {
    if (!doc) return;
    const salida = indiceSalida === undefined ? null : doc.filas[indiceSalida];
    if (accion === "guardar_salida" && !salida) return;
    if (
      ["retirar", "cancelar"].includes(accion) &&
      !window.confirm(
        (accion === "retirar" ? "¿Retirar esta salida a borrador?" : "¿Cancelar esta salida?") +
          (dirty ? " Se descartarán los cambios sin guardar de esta salida. Las demás mantendrán sus cambios." : ""),
      )
    )
      return;
    setBusy(true);
    setError("");
    try {
      const response = await fetch("/api/editores/predicacion/", {
        method: "POST",
        credentials: "same-origin",
        headers: {
          "Content-Type": "application/json",
          "X-CSRFToken": leerTokenCsrf(),
          "If-Match": doc.version,
        },
        body: JSON.stringify({
          desde: doc.desde,
          hasta: doc.hasta,
          filas: (salida ? [salida] : doc.filas).map((f) =>
            catalogos?.puede_privado
              ? f
              : Object.fromEntries(
                  Object.entries(f).filter(([k]) => !privados.some(campo => campo === k)),
                ),
          ),
          eliminar: salida ? [] : eliminar,
          accion,
          objetivos,
        }),
      });
      comprobarRespuestaEdicion(response);
      const r = await response.json();
      if (!response.ok)
        throw Error(response.status === 409 ? r.detail : errorFormulario(r));
      if (accion === "previsualizar") { setPreview(r.resultados); setRevisionPublicacion(r.revision_publicacion ?? null); }
      else if (salida) {
        const actualizado = r as Documento & { salida_guardada: number };
        const guardada = actualizado.filas.find(f => f.id === actualizado.salida_guardada);
        if (!guardada) throw Error("No se pudo confirmar cuál salida se guardó. Volvé a abrir la semana.");
        firmaGuardada.current = huella(actualizado.filas);
        setDoc({ ...actualizado, filas: doc.filas.map((f, i) => i === indiceSalida ? guardada : f) });
        setPreview(null);
        setRevisionPublicacion(null);
        setMensaje("Salida guardada como borrador.");
        setDestinoFoco(`#salida-editor-${indiceSalida} [data-guardar-salida]`);
        onGuardado?.();
      } else if (accion === "retirar" || accion === "cancelar") {
        // El servidor solo modificó los objetivos. Conservar el trabajo de las demás filas.
        const actualizado = r as Documento;
        firmaGuardada.current = huella(actualizado.filas);
        setDoc({ ...actualizado, filas: doc.filas.map(f => f.id && objetivos.includes(f.id)
          ? actualizado.filas.find(s => s.id === f.id) ?? f : f) });
        setPreview(null);
        setRevisionPublicacion(null);
        setMensaje(accion === "retirar" ? "Salida retirada a borrador." : "Salida cancelada.");
        onGuardado?.();
      } else {
        firmaGuardada.current = huella(r.filas);
        setDoc(r);
        setEditando(null);
        setEliminar([]);

        setPreview(null);
        if (
          editando !== null &&
          ["guardar", "publicar", "corregir"].includes(accion)
        ) {
          const actualizado = r as Documento;
          const anterior = doc.filas[editando]?.id;
          const ids = new Set(
            doc.filas.map((f) => f.id).filter((id) => id != null),
          );
          const nuevas = actualizado.filas.filter(
            (f) => f.id && !ids.has(f.id),
          );
          const destino =
            anterior ?? (nuevas.length === 1 ? nuevas[0].id : null);
          const indice = destino
            ? actualizado.filas.findIndex((f) => f.id === destino)
            : -1;
          setDestinoFoco(
            indice >= 0
              ? `#salida-editor-${indice} input`
              : "#agregar-salida-editor",
          );
        }
        setMensaje("Programa del periodo guardado correctamente.");
        onGuardado?.();
      }
    } catch (e) {
      setError(mensajeErrorEdicion(e));
      setDestinoFoco(".admin-predicacion .aviso.error[role=alert]");
    } finally {
      setBusy(false);
    }
  }
  function volverDeVistaPrevia() {
    setPreview(null);
    devolverFocoEdicion(editando === null ? "#revisar-publicacion-predicacion" :
      `#salida-editor-${editando} [data-hora-salida]`, "#revisar-publicacion-predicacion");
  }
  const publicados = doc?.filas.some((f) => f.id && f.estado === "publicado");
  const soloIndividual = !puedePublicar && doc?.filas.some(f => f.estado !== "borrador");
  const guardarSemana = !publicados && !soloIndividual;
  const revisionSalidas = (doc?.filas || []).flatMap((f, indice) => {
    if (f.estado === "cancelado") return [];
    const avisos = [
      ...(!f.fecha ? ["fecha pendiente"] : []),
      ...(!f.hora ? ["hora pendiente"] : []),
      ...(f.conductor === null ? ["conductor sin asignar"] : []),
      ...(f.modalidad === "presencial" && f.lugar === null && !f.encuentro?.trim()
        ? ["punto de encuentro pendiente"]
        : []),
      ...(f.territorios.length === 0 ? ["sin territorios seleccionados"] : []),
    ];
    return avisos.length
      ? [{ indice, fecha: f.fecha, hora: f.hora, avisos }]
      : [];
  });
  function irASalida(indice: number) {
    setPreview(null);
    devolverFocoEdicion(`#salida-editor-${indice}`, "#revisar-publicacion-predicacion");
  }
  function botonAvisos({ id, estado }: Fila) {
    if (!puedeAvisar || !id || dirty || busy || preview || doc?.desde !== desde) return null;
    const retirada = estado === "borrador" && doc.retiros_con_avisos?.includes(id);
    if (estado !== "publicado" && estado !== "cancelado" && !retirada) return null;
    return <BotonAvisos id={id} seccion="predicacion" />;
  }
  function abrirSemana(fecha: string) {
    if (busy || !fecha) return;
    const siguiente = lunes(fecha);
    if (siguiente === desde) return;
    if (dirty && !window.confirm("¿Descartar cambios y abrir otra semana?")) return;
    copia.limpiar();
    pendiente.current = undefined;
    setDesde(siguiente);
  }
  return (
    <section
      className={`editor-programa admin-figma admin-predicacion no-imprimir ${integrado ? "edicion-contextual" : ""}`}
    >
      {integrado ? (
        <h2>Editar programa semanal</h2>
      ) : (
        <h1>Programa de Predicación</h1>
      )}
      <button
        className="enlace-boton"
        disabled={busy}
        onClick={() => {
          if (!dirty || window.confirm("¿Descartar cambios sin guardar?")) {
            copia.limpiar();
            volver();
          }
        }}
      >
        {integrado ? "Volver al programa de predicación" : "← Volver al panel"}
      </button>
      <div className="navegacion-semana-editor" role="group" aria-label="Elegir semana de predicación">
        <label>
          Semana (elige un día)
          <input type="date" value={desde} disabled={busy} onChange={e => abrirSemana(e.target.value)} />
        </label>
        <div className="acciones">
          <button type="button" disabled={busy} aria-label="Semana anterior" onClick={() => abrirSemana(sumarDias(desde, -7))}>
            ← Anterior
          </button>
          <button type="button" disabled={busy || desde === semanaActual} onClick={() => abrirSemana(semanaActual)}>
            Esta semana
          </button>
          <button type="button" disabled={busy} aria-label="Semana siguiente" onClick={() => abrirSemana(sumarDias(desde, 7))}>
            Siguiente →
          </button>
        </div>
      </div>
      {error && (
        <p role="alert" tabIndex={-1} className="aviso error">
          Hay un problema: {error}
          {!doc && (
            <button
              type="button"
              className="enlace-boton"
              onClick={() => setRevisionCarga((r) => r + 1)}
            >
              Reintentar carga
            </button>
          )}
        </p>
      )}
      {mensaje && <p role="status">{mensaje}</p>}
      {!doc && !error && <p>Cargando semana…</p>}
      {doc && catalogos && (
        <fieldset disabled={busy}>
          <div
            className="barra-editor"
            role="group"
            aria-label="Guardar y revisar el programa"
          >
            <p role="status">
              {doc.desde} a {doc.hasta} ·{" "}
              {dirty ? "Cambios sin guardar" : "Guardado"} ·{" "}
              {doc.filas.filter((f) => f.estado === "publicado").length}{" "}
              publicadas ·{" "}
              {doc.filas.filter((f) => f.estado === "borrador").length}{" "}
              borradores
              {cambios && copia.estado === "lista" && " · Copia en este dispositivo"}
              {privadosPendientes && " · La información restringida no se copia"}
            </p>
            {cambios && copia.estado === "error" && (
              <p role="alert">No se pudo guardar la copia en este dispositivo. Guardá los cambios antes de salir.</p>
            )}
            <div className="acciones">
              <button
                className="boton"
                disabled={false}
                id="agregar-salida-editor"
                onClick={nueva}
              >
                Agregar salida
              </button>
              <button id="revisar-publicacion-predicacion" onClick={() => void enviar("previsualizar")}>
                {puedePublicar ? "Revisar para publicar" : "Vista previa"}
              </button>
              {guardarSemana && (
                <button onClick={() => void enviar("guardar")}>
                  Guardar cambios
                </button>
              )}
              {dirty && <button type="button" onClick={() => {
                if (window.confirm("¿Descartar los cambios sin guardar?")) {
                  copia.limpiar();
                  setDoc(null);
                  setEliminar([]);
                  setRevisionCarga(n => n + 1);
                }
              }}>Descartar cambios</button>}
            </div>
          </div>
          {copiaAnterior && copiaInicial && !preview && <SemanaAnterior copia={copiaInicial} catalogos={catalogos} />}
          {eliminar.length > 0 && <p className="aviso" role="status">
            {eliminar.length === 1 ? "Se quitará 1 borrador" : "Se quitarán " + eliminar.length + " borradores"} al guardar la semana.
          </p>}
          {soloIndividual && <p className="ayuda">En esta semana solo podés editar borradores. Guardá cada uno con «Guardar salida».
            {puedeRetirar && " Para retirar o cancelar una salida, abrí «Más opciones de la semana»."}</p>}
          {preview && <RevisionPublicacion revision={revisionPublicacion} corregir={Boolean(publicados)}
            publicar={puedePublicar ? () => void enviar(publicados ? "corregir" : "publicar") : undefined}
            volver={volverDeVistaPrevia} ir={irASalida} />}
          {!preview && <div className="acciones modo-preparacion"><button type="button" aria-pressed={!masOpciones} onClick={() => setMasOpciones(false)}>Preparar semana</button><button type="button" aria-pressed={masOpciones} onClick={() => setMasOpciones(true)}>Más opciones de la semana</button></div>}
          <div hidden={!masOpciones}>
          <details>
            <summary>Vacío, plantilla y semana anterior</summary>
            <p>
              Un periodo sin salidas es un programa vacío. La plantilla flexible
              permite agregar tantas salidas como necesites, sin horarios ni
              cantidades obligatorias.
            </p>
            <label>
              Semana de base
              <input
                type="date"
                value={base}
                onChange={(e) => setBase(e.target.value)}
              />
            </label>
            <label>
              <input
                type="checkbox"
                checked={keepNotas}
                onChange={(e) => setKeepNotas(e.target.checked)}
              />
              Conservar notas públicas
            </label>
            <label>
              <input
                type="checkbox"
                checked={keepTerritorios}
                onChange={(e) => setKeepTerritorios(e.target.checked)}
              />
              Conservar territorios
            </label>
            <button type="button" onClick={() => void copiar(base, { conservarNotas: keepNotas, conservarTerritorios: keepTerritorios })}>
              Agregar salidas desde esa semana
            </button>
          </details>
          </div>
          {!preview && masOpciones && revisionSalidas.length > 0 && (
            <details className="revision-programa">
              <summary>
                Revisión rápida · {revisionSalidas.length}{" "}
                {revisionSalidas.length === 1 ? "salida" : "salidas"} con datos
                pendientes
              </summary>
              <p className="ayuda">
                Estos recordatorios ayudan a preparar la semana y no impiden
                guardar borradores. La publicación comprobará el programa
                completo.
              </p>
              <ul>
                {revisionSalidas.map((r) => (
                  <li key={r.indice}>
                    <button
                      className="enlace-boton"
                      onClick={() => irASalida(r.indice)}
                    >
                      Salida {r.indice + 1} ·{" "}
                      {r.fecha ? fechaLegible(r.fecha) : "Fecha pendiente"}
                      {r.hora && ` · ${r.hora.slice(0, 5)}`}
                    </button>
                    <span className="ayuda"> — {r.avisos.join("; ")}</span>
                  </li>
                ))}
              </ul>
            </details>
          )}
          <AvisosHorarioSalidas doc={preview ? null : doc} personas={catalogos.personas} irASalida={irASalida}>
          {!preview && !masOpciones && <HojaPreparacionPredicacion doc={doc} catalogos={catalogos} cambiar={cambiar}
            puedePublicar={puedePublicar}
            botonAvisos={botonAvisos}
            guardarSalida={i => void enviar("guardar_salida", [], i)}
            usarSemanaAnterior={() => void copiar(sumarDias(desde, -7), { desdeHoja: true })} quitarSalidaNueva={quitarSalidaNueva} />}
          {preview ? (
            <>
              <h2>Vista previa · sin guardar</h2>
              {preview.map((r) => (
                <Programa
                  key={r.id}
                  registro={r}
                  seccion="predicacion"
                  permisos={null}
                />
              ))}
              <button onClick={volverDeVistaPrevia}>Volver a editar</button>
            </>
          ) : (
            masOpciones && doc.filas.map((f, i) => (
              <article
                id={`salida-editor-${i}`}
                tabIndex={-1}
                className="programa salida-editor"
                key={f.id || `n${i}`}
              >
                <div className="admin-salida-fecha">
                  <span>{f.fecha ? Number(f.fecha.slice(-2)) : "—"}</span>
                  <small>
                    {f.fecha
                      ? new Date(`${f.fecha}T12:00:00Z`).toLocaleDateString(
                          "es-UY",
                          { weekday: "long", timeZone: "UTC" },
                        )
                      : "Fecha pendiente"}
                  </small>
                </div>
                <div className="admin-salida-cuerpo">
                  <header className="admin-renglon-cabecera">
                    <h2>
                      {f.hora.slice(0, 5) || "Hora pendiente"}{" "}
                      <small>· {f.estado}</small>
                    </h2>

                  </header>
                    <fieldset className="admin-edicion-salida admin-controles-complementarios"
                      disabled={!puedePublicar && f.estado !== "borrador"}>
                      <div className="editor-cabecera">
                        <label>
                          Fecha
                          <input
                            type="date"
                            min={doc.desde}
                            max={doc.hasta}
                            value={f.fecha}
                            onChange={(e) => fila(i, { fecha: e.target.value })}
                          />
                        </label>
                        <SelectorHoraSalida hora={f.hora} cambiar={hora => fila(i, { hora })} />
                        <label>
                          Modalidad
                          <select
                            value={f.modalidad}
                            onChange={(e) =>
                              fila(i, { modalidad: e.target.value })
                            }
                          >
                            <option value="presencial">Presencial</option>
                            <option value="telefonica">Telefónica</option>
                          </select>
                        </label>
                        {f.modalidad === "presencial" && (
                          <CampoEncuentro salida={f} lugares={catalogos.lugares} numero={i + 1}
                            cambiar={valores => fila(i, valores)} />
                        )}
                        {(["conductor", "auxiliar"] as const).map((campo) => (
                          <div key={campo} data-campo={campo}>
                            <SelectorPersona
                              key={campo}
                              etiqueta={
                                campo === "conductor" ? "Conductor" : "Auxiliar"
                              }
                              personas={personasParaSalida(catalogos, campo, f[campo])}
                              valor={f[campo]}
                              descripcion={`horario-salida-${i}-${campo}`}
                              fechaReferencia={f.fecha}
                              onChange={(persona) =>
                                fila(i, { [campo]: persona })
                              }
                            />
                            <AvisoHorarioSalida fila={i} persona={f[campo]} campo={campo} />
                          </div>
                        ))}
                        <label>
                          Notas públicas
                          <textarea
                            value={f.notas}
                            onChange={(e) => fila(i, { notas: e.target.value })}
                          />
                        </label>
                      </div>
                      <div data-campo="territorios">
                        <SelectorTerritorios
                          territorios={catalogos.territorios}
                          seleccionados={f.territorios}
                          encuentro={f.modalidad === "presencial" ? f.encuentro : ""}
                          onChange={(territorios) => fila(i, { territorios })}
                        />
                      </div>
                      {f.modalidad === "telefonica" && (
                        <p>
                          Los números no se incluyen aquí: solo los podrá
                          consultar el conductor asignado durante el día de esta
                          salida, desde Mi ficha.
                        </p>
                      )}
                      {catalogos.puede_privado && (
                        <details>
                          <summary>Información restringida</summary>
                          <p className="ayuda">Estos datos quedan fuera de la copia de recuperación.</p>
                          {privados.map((campo) => (
                            <label key={campo}>
                              {
                                {
                                  notas_privadas: "Notas privadas",
                                  telefono_conductor: "Teléfono del conductor",
                                  telefono_auxiliar: "Teléfono del auxiliar",
                                  acceso_virtual: "Acceso virtual",
                                }[campo]
                              }
                              <input
                                value={f[campo]}
                                onChange={(e) =>
                                  fila(i, { [campo]: e.target.value })
                                }
                              />
                            </label>
                          ))}
                        </details>
                      )}

                    </fieldset>
                  {(
                    <div className="acciones admin-acciones-secundarias">
                      {botonAvisos(f)}
                      {f.estado === "borrador" && <button type="button" data-guardar-salida
                        onClick={() => void enviar("guardar_salida", [], i)}>Guardar salida</button>}
                      <button
                        onClick={() =>
                          cambiar([
                            ...doc.filas,
                            {
                              ...f,
                              id: null,
                              lugar: lugarParaNuevaSalida(f.lugar),
                              conductor: null,
                              auxiliar: null,
                              territorios: [],
                              notas: "",
                              notas_privadas: "",
                              telefono_conductor: "",
                              telefono_auxiliar: "",
                              acceso_virtual: "",
                              estado: "borrador",
                            },
                          ])
                        }
                      >
                        Duplicar estructura de salida
                      </button>
                      {f.estado === "borrador" && (!soloIndividual || !f.id) && (
                        <button
                          onClick={() => {
                            if (
                              window.confirm(
                                "¿Quitar esta salida del borrador?",
                              )
                            ) {
                              if (f.id) setEliminar([...eliminar, f.id]);
                              cambiar(doc.filas.filter((_, j) => j !== i));
                            }
                          }}
                        >
                          Quitar salida
                        </button>
                      )}
                      {f.id && puedeRetirar && (puedePublicar || f.estado !== "borrador") && (
                        <>
                          <button
                            onClick={() => void enviar("retirar", [f.id!])}
                          >
                            Retirar a borrador
                          </button>
                          {f.estado !== "cancelado" && <button
                            onClick={() => void enviar("cancelar", [f.id!])}
                          >
                            Cancelar salida
                          </button>}
                        </>
                      )}
                    </div>
                  )}
                </div>
              </article>
            ))
          )}
          </AvisosHorarioSalidas>
          {!preview && (
            <PieEdicionPrograma
              puedePublicar={puedePublicar}
              estado={dirty ? "Cambios sin guardar" : "Guardado"}
              guardar={guardarSemana ? () => void enviar("guardar") : undefined}
              revisar={() => void enviar("previsualizar")}
            />
          )}
        </fieldset>
      )}
    </section>
  );
}
