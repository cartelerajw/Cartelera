import { useEffect, useRef, useState } from "react";
import { useCambiosPendientes } from "../lib/useCambiosPendientes";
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
import { BotonEditar, BotonSeleccion } from "./RenglonAdministrativo";
import { SelectorTerritorios } from "./SelectorTerritorios";
type Fila = {
  id?: number | null;
  fecha: string;
  hora: string;
  modalidad: string;
  lugar: number | null;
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
type Documento = {
  desde: string;
  hasta: string;
  version: string;
  filas: Fila[];
};
type Catalogos = {
  puede_privado: boolean;
  personas: { id: number; nombre: string; activo: boolean }[];
  lugares: { id: number; nombre: string }[];
  territorios: { id: number; codigo: string }[];
};
function lunes(fecha: string) {
  const d = new Date(`${fecha}T00:00:00Z`);
  return sumarDias(fecha, -((d.getUTCDay() + 6) % 7));
}
export function EditorPredicacion({
  volver,
  integrado = false,
  fechaInicial,
  onGuardado,
}: {
  volver: () => void;
  integrado?: boolean;
  fechaInicial?: string;
  onGuardado?: () => void;
}) {
  const [editando, setEditando] = useState<number | null>(null);
  const copiaRenglon = useRef<{ fila: Fila | null } | null>(null);
  function editarRenglon(i: number, campo?: string) {
    if (!doc || editando !== null) return;
    copiaRenglon.current = { fila: structuredClone(doc.filas[i]) };
    setEditando(i);
    requestAnimationFrame(() => {
      const bloque = document.getElementById(`salida-editor-${i}`);
      const control = campo
        ? bloque?.querySelector<HTMLInputElement>(
            `[data-campo="${campo}"] input, [data-campo="${campo}"] select, [data-campo="${campo}"] summary`,
          )
        : bloque?.querySelector<HTMLInputElement>("input");
      control?.focus();
      if (campo) control?.click();
    });
  }
  function cancelarRenglon() {
    if (doc && editando !== null && copiaRenglon.current) {
      const copia = copiaRenglon.current;
      setDoc({
        ...doc,
        filas: copia.fila
          ? doc.filas.map((f, i) => (i === editando ? copia.fila! : f))
          : doc.filas.filter((_, i) => i !== editando),
      });

      setPreview(null);
      setError("");
      setEditando(null);
      setDestinoFoco(
        copia.fila
          ? `#salida-editor-${editando} .admin-lapiz`
          : "#agregar-salida-editor",
      );
    }
  }
  const [desde, setDesde] = useState(() => lunes(fechaInicial || fechaLocal()));
  const [doc, setDoc] = useState<Documento | null>(null);
  const [revisionCarga, setRevisionCarga] = useState(0);
  const [catalogos, setCatalogos] = useState<Catalogos | null>(null);
  const [eliminar, setEliminar] = useState<number[]>([]);
  const firmaGuardada = useRef<string | null>(null);
  const dirty = Boolean(
    doc &&
      (eliminar.length || firmaSalidas(doc.filas) !== firmaGuardada.current),
  );
  const [busy, setBusy] = useState(false);
  const [destinoFoco, setDestinoFoco] = useState<string | null>(null);
  const [error, setError] = useState("");
  const [mensaje, setMensaje] = useState("");
  const [preview, setPreview] = useState<Registro[] | null>(null);
  const [base, setBase] = useState(() => sumarDias(lunes(fechaLocal()), -7));
  const [keepNotas, setKeepNotas] = useState(false);
  const [keepTerritorios, setKeepTerritorios] = useState(false);
  useEffect(() => {
    if (busy || !destinoFoco) return;
    if (editando !== null && !destinoFoco.includes("role=alert")) return;
    devolverFocoEdicion(destinoFoco);
    setDestinoFoco(null);
  }, [busy, destinoFoco, editando, doc]);
  useEffect(() => {
    const controller = new AbortController();
    setDoc(null);
    setError("");
    void obtener<Documento & Catalogos>(
      `/api/editores/predicacion/?desde=${desde}&hasta=${sumarDias(desde, 6)}`,
      controller.signal,
    )
      .then((r) => {
        firmaGuardada.current = firmaSalidas(r.filas);
        setDoc(r);
        setEditando(null);
        setCatalogos(r);
        setEliminar([]);

        setPreview(null);
      })
      .catch((e: Error) => {
        if (!controller.signal.aborted) setError(e.message);
      });
    return () => controller.abort();
  }, [desde, revisionCarga]);
  useCambiosPendientes(dirty);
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
  function nueva() {
    if (doc) {
      copiaRenglon.current = { fila: null };
      setEditando(doc.filas.length);
      cambiar([
        ...doc.filas,
        {
          fecha: desde,
          hora: "",
          modalidad: "presencial",
          lugar: null,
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
  async function copiar() {
    if (!doc || !base) return;
    if (lunes(base) === desde) {
      setError("Selecciona una semana anterior distinta.");
      return;
    }
    setBusy(true);
    setError("");
    try {
      const origen = lunes(base);
      const r = await obtener<Documento>(
        `/api/editores/predicacion/?desde=${origen}&hasta=${sumarDias(origen, 6)}`,
      );
      const filas = r.filas.map((f) => ({
        ...f,
        id: null,
        fecha: sumarDias(
          desde,
          Math.round((Date.parse(f.fecha) - Date.parse(origen)) / 86400000),
        ),
        conductor: null,
        auxiliar: null,
        territorios: keepTerritorios ? f.territorios : [],
        notas: keepNotas ? f.notas : "",
        notas_privadas: "",
        telefono_conductor: "",
        telefono_auxiliar: "",
        acceso_virtual: "",
        estado: "borrador",
      }));
      cambiar([...doc.filas, ...filas]);
      setMensaje(
        `Se agregaron ${filas.length} salidas como base. Revisa fechas, participantes y territorios; el origen permanece intacto.`,
      );
    } catch (e) {
      setError((e as Error).message);
    } finally {
      setBusy(false);
    }
  }
  async function enviar(accion: string, objetivos: number[] = []) {
    if (!doc) return;
    if (
      ["publicar", "corregir", "retirar", "cancelar"].includes(accion) &&
      !window.confirm(
        accion === "corregir"
          ? "¿Sustituir las salidas publicadas por esta corrección y publicar los borradores completos?"
          : accion === "retirar"
            ? "¿Retirar la salida seleccionada a borrador sin guardar otros cambios pendientes?"
            : accion === "cancelar"
              ? "¿Cancelar la salida seleccionada sin guardar otros cambios pendientes?"
              : "¿Publicar las salidas revisadas de este periodo?",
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
          filas: doc.filas.map((f) =>
            catalogos?.puede_privado
              ? f
              : Object.fromEntries(
                  Object.entries(f).filter(
                    ([k]) =>
                      ![
                        "notas_privadas",
                        "telefono_conductor",
                        "telefono_auxiliar",
                        "acceso_virtual",
                      ].includes(k),
                  ),
                ),
          ),
          eliminar,
          accion,
          objetivos,
        }),
      });
      comprobarRespuestaEdicion(response);
      const r = await response.json();
      if (!response.ok)
        throw Error(response.status === 409 ? r.detail : errorFormulario(r));
      if (accion === "previsualizar") setPreview(r.resultados);
      else {
        firmaGuardada.current = firmaSalidas(r.filas);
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
              ? `#salida-editor-${indice} .admin-lapiz`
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
    requestAnimationFrame(() => {
      const bloque =
        editando === null
          ? document.querySelector<HTMLElement>(
              ".admin-predicacion .barra-editor",
            )
          : document.getElementById(`salida-editor-${editando}`);
      const control = bloque?.querySelector<HTMLElement>(
        'input:not([type="hidden"]), select, textarea, button:not(:disabled)',
      );
      control?.focus({ preventScroll: true });
      bloque?.scrollIntoView({ block: "nearest" });
    });
  }
  const publicados = doc?.filas.some((f) => f.id && f.estado === "publicado");
  const revisionSalidas = (doc?.filas || []).flatMap((f, indice) => {
    if (f.estado === "cancelado") return [];
    const avisos = [
      ...(!f.fecha ? ["fecha pendiente"] : []),
      ...(!f.hora ? ["hora pendiente"] : []),
      ...(f.conductor === null ? ["conductor sin asignar"] : []),
      ...(f.modalidad === "presencial" && f.lugar === null
        ? ["lugar de encuentro sin seleccionar"]
        : []),
      ...(f.territorios.length === 0 ? ["sin territorios seleccionados"] : []),
    ];
    return avisos.length
      ? [{ indice, fecha: f.fecha, hora: f.hora, avisos }]
      : [];
  });
  function irASalida(indice: number) {
    const salida = document.getElementById(`salida-editor-${indice}`);
    salida?.focus({ preventScroll: true });
    salida?.scrollIntoView({ block: "start", behavior: "auto" });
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
        onClick={() => {
          if (!dirty || window.confirm("¿Descartar cambios sin guardar?"))
            volver();
        }}
      >
        {integrado ? "Volver al programa de predicación" : "← Volver al panel"}
      </button>
      <label>
        Semana (elige un día)
        <input
          type="date"
          value={desde}
          onChange={(e) => {
            if (
              e.target.value &&
              (!dirty ||
                window.confirm("¿Descartar cambios y abrir otra semana?"))
            )
              setDesde(lunes(e.target.value));
          }}
        />
      </label>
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
            </p>
            <div className="acciones">
              <button
                className="boton"
                disabled={editando !== null}
                id="agregar-salida-editor"
                onClick={nueva}
              >
                Agregar salida
              </button>
              <button onClick={() => void enviar("previsualizar")}>
                Vista previa
              </button>
              {!publicados && (
                <button onClick={() => void enviar("guardar")}>
                  Guardar borradores
                </button>
              )}
              <button
                className="boton"
                onClick={() =>
                  void enviar(publicados ? "corregir" : "publicar")
                }
              >
                {publicados ? "Publicar corrección" : "Publicar periodo"}
              </button>
            </div>
          </div>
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
            <button disabled={editando !== null} onClick={() => void copiar()}>
              Agregar salidas desde esa semana
            </button>
          </details>
          {!preview && revisionSalidas.length > 0 && (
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
            doc.filas.map((f, i) => (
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
                    <BotonEditar
                      etiqueta={`Editar salida ${i + 1}`}
                      disabled={editando !== null}
                      onClick={() => editarRenglon(i)}
                    />
                  </header>
                  {editando !== i ? (
                    <>
                      <p>
                        {f.modalidad === "telefonica"
                          ? "Predicación telefónica / virtual"
                          : catalogos.lugares.find((l) => l.id === f.lugar)
                              ?.nombre || "Lugar pendiente"}
                      </p>
                      <dl className="admin-datos-salida">
                        {(["conductor", "auxiliar"] as const).map((c) => (
                          <div key={c}>
                            <dt>
                              {c === "conductor" ? "Conductor" : "Auxiliar"}
                            </dt>
                            <dd>
                              <BotonSeleccion
                                etiqueta={`Seleccionar ${c} de salida ${i + 1}`}
                                disabled={editando !== null}
                                valor={
                                  catalogos.personas.find((p) => p.id === f[c])
                                    ?.nombre || "Sin asignar"
                                }
                                onClick={() => editarRenglon(i, c)}
                              />
                            </dd>
                          </div>
                        ))}
                        <div>
                          <dt>Notas públicas</dt>
                          <dd className="texto-multilinea">{f.notas || "—"}</dd>
                        </div>
                        <div>
                          <dt>Territorios</dt>
                          <dd>
                            <BotonSeleccion
                              etiqueta={`Seleccionar territorios de salida ${i + 1}`}
                              disabled={editando !== null}
                              valor={
                                f.territorios
                                  .map(
                                    (t) =>
                                      catalogos.territorios.find(
                                        (v) => v.id === t,
                                      )?.codigo || `ID ${t}`,
                                  )
                                  .join(", ") || "Sin seleccionar"
                              }
                              onClick={() => editarRenglon(i, "territorios")}
                            />
                          </dd>
                        </div>
                      </dl>
                    </>
                  ) : (
                    <div className="admin-edicion-salida">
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
                        <label>
                          Hora
                          <input
                            type="time"
                            value={f.hora.slice(0, 5)}
                            onChange={(e) => fila(i, { hora: e.target.value })}
                          />
                        </label>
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
                          <label>
                            Esquina/lugar de encuentro
                            <select
                              value={f.lugar || ""}
                              onChange={(e) =>
                                fila(i, {
                                  lugar: e.target.value
                                    ? Number(e.target.value)
                                    : null,
                                })
                              }
                            >
                              <option value="">Pendiente</option>
                              {catalogos.lugares.map((l) => (
                                <option key={l.id} value={l.id}>
                                  {l.nombre}
                                </option>
                              ))}
                            </select>
                          </label>
                        )}
                        {(["conductor", "auxiliar"] as const).map((campo) => (
                          <div key={campo} data-campo={campo}>
                            <SelectorPersona
                              key={campo}
                              etiqueta={
                                campo === "conductor" ? "Conductor" : "Auxiliar"
                              }
                              personas={catalogos.personas}
                              valor={f[campo]}
                              fechaReferencia={f.fecha}
                              onChange={(persona) =>
                                fila(i, { [campo]: persona })
                              }
                            />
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
                          {(
                            [
                              "notas_privadas",
                              "telefono_conductor",
                              "telefono_auxiliar",
                              "acceso_virtual",
                            ] as const
                          ).map((campo) => (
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
                      <p className="ayuda">
                        El servidor guarda la semana completa de forma atómica.
                        No se publica automáticamente.
                      </p>
                      <div className="acciones">
                        <button
                          className="boton"
                          onClick={() =>
                            void enviar(publicados ? "corregir" : "guardar")
                          }
                        >
                          {publicados
                            ? "Publicar corrección de la semana"
                            : "Guardar semana"}
                        </button>
                        <button type="button" onClick={cancelarRenglon}>
                          Cancelar edición
                        </button>
                      </div>
                    </div>
                  )}
                  {editando === null && (
                    <div className="acciones admin-acciones-secundarias">
                      <button
                        onClick={() =>
                          cambiar([
                            ...doc.filas,
                            {
                              ...f,
                              id: null,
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
                      {f.estado === "borrador" && (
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
                      {f.id && (
                        <>
                          <button
                            onClick={() => void enviar("retirar", [f.id!])}
                          >
                            Retirar a borrador
                          </button>
                          <button
                            onClick={() => void enviar("cancelar", [f.id!])}
                          >
                            Cancelar salida
                          </button>
                        </>
                      )}
                    </div>
                  )}
                </div>
              </article>
            ))
          )}
        </fieldset>
      )}
    </section>
  );
}
