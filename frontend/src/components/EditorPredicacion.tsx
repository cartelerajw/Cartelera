import { useEffect, useState } from "react";
import { useCambiosPendientes } from "../lib/useCambiosPendientes";
import { leerTokenCsrf, errorFormulario } from "../lib/api";
import { fechaLegible, fechaLocal, obtener, sumarDias } from "../lib/cartelera";
import type { Registro } from "../lib/cartelera";
import { Programa } from "./Programa";
import { SelectorPersona } from "./SelectorPersona";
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
  const [desde, setDesde] = useState(() => lunes(fechaInicial || fechaLocal()));
  const [doc, setDoc] = useState<Documento | null>(null);
  const [catalogos, setCatalogos] = useState<Catalogos | null>(null);
  const [eliminar, setEliminar] = useState<number[]>([]);
  const [dirty, setDirty] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [mensaje, setMensaje] = useState("");
  const [preview, setPreview] = useState<Registro[] | null>(null);
  const [base, setBase] = useState(() => sumarDias(lunes(fechaLocal()), -7));
  const [keepNotas, setKeepNotas] = useState(false);
  const [keepTerritorios, setKeepTerritorios] = useState(false);
  useEffect(() => {
    const controller = new AbortController();
    setDoc(null);
    setError("");
    void obtener<Documento & Catalogos>(
      `/api/editores/predicacion/?desde=${desde}&hasta=${sumarDias(desde, 6)}`,
      controller.signal,
    )
      .then((r) => {
        setDoc(r);
        setCatalogos(r);
        setEliminar([]);
        setDirty(false);
        setPreview(null);
      })
      .catch((e: Error) => {
        if (!controller.signal.aborted) setError(e.message);
      });
    return () => controller.abort();
  }, [desde]);
  useCambiosPendientes(dirty);
  function cambiar(filas: Fila[]) {
    if (doc) {
      setDoc({ ...doc, filas });
      setDirty(true);
      setPreview(null);
      setMensaje("");
    }
  }
  function fila(i: number, datos: Partial<Fila>) {
    if (doc)
      cambiar(doc.filas.map((f, j) => (i === j ? { ...f, ...datos } : f)));
  }
  function nueva() {
    if (doc)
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
      const r = await response.json();
      if (!response.ok)
        throw Error(response.status === 409 ? r.detail : errorFormulario(r));
      if (accion === "previsualizar") setPreview(r.resultados);
      else {
        setDoc(r);
        setEliminar([]);
        setDirty(false);
        setPreview(null);
        setMensaje("Programa del periodo guardado correctamente.");
        onGuardado?.();
      }
    } catch (e) {
      setError((e as Error).message);
    } finally {
      setBusy(false);
    }
  }
  const publicados = doc?.filas.some((f) => f.id && f.estado === "publicado");
  const revisionSalidas = (doc?.filas || []).flatMap((f, indice) => {
    if (f.estado === "cancelado") return [];
    const avisos = [
      ...(!f.fecha ? ["fecha pendiente"] : []),
      ...(!f.hora ? ["hora pendiente"] : []),
      ...(f.conductor === null ? ["conductor sin asignar"] : []),
      ...(f.modalidad === "presencial" && f.lugar === null
        ? ["lugar de encuentro sin seleccionar"] : []),
      ...(f.territorios.length === 0 ? ["sin territorios seleccionados"] : []),
    ];
    return avisos.length ? [{ indice, fecha: f.fecha, hora: f.hora, avisos }] : [];
  });
  function irASalida(indice: number) {
    const salida = document.getElementById(`salida-editor-${indice}`);
    salida?.focus({ preventScroll: true });
    salida?.scrollIntoView({ block: "start", behavior: "auto" });
  }
  return (
    <section
      className={`editor-programa no-imprimir ${integrado ? "edicion-contextual" : ""}`}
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
        <p role="alert" className="aviso error">
          No se guardó: {error}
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
              {doc.filas.filter((f) => f.estado === "borrador").length} borradores
            </p>
            <div className="acciones">
              <button className="boton" onClick={nueva}>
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
                onClick={() => void enviar(publicados ? "corregir" : "publicar")}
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
            <button onClick={() => void copiar()}>
              Agregar salidas desde esa semana
            </button>
          </details>
          {!preview && revisionSalidas.length > 0 && (
            <details className="revision-programa">
              <summary>
                Revisión rápida · {revisionSalidas.length}{" "}
                {revisionSalidas.length === 1 ? "salida" : "salidas"} con datos pendientes
              </summary>
              <p className="ayuda">
                Estos recordatorios ayudan a preparar la semana y no impiden guardar
                borradores. La publicación comprobará el programa completo.
              </p>
              <ul>
                {revisionSalidas.map((r) => (
                  <li key={r.indice}>
                    <button className="enlace-boton" onClick={() => irASalida(r.indice)}>
                      Salida {r.indice + 1} · {r.fecha ? fechaLegible(r.fecha) : "Fecha pendiente"}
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
              <button onClick={() => setPreview(null)}>Volver a editar</button>
            </>
          ) : (
            doc.filas.map((f, i) => (
              <article
                id={`salida-editor-${i}`}
                tabIndex={-1}
                className="programa salida-editor"
                key={f.id || `n${i}`}
              >
                <h2>
                  Salida {i + 1} · {f.estado}
                </h2>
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
                      onChange={(e) => fila(i, { modalidad: e.target.value })}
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
                    <SelectorPersona
                      key={campo}
                      etiqueta={campo === "conductor" ? "Conductor" : "Auxiliar"}
                      personas={catalogos.personas}
                      valor={f[campo]}
                      fechaReferencia={f.fecha}
                      onChange={(persona) => fila(i, { [campo]: persona })}
                    />
                  ))}
                  <label>
                    Notas públicas
                    <textarea
                      value={f.notas}
                      onChange={(e) => fila(i, { notas: e.target.value })}
                    />
                  </label>
                </div>
                <SelectorTerritorios
                  territorios={catalogos.territorios}
                  seleccionados={f.territorios}
                  onChange={(territorios) => fila(i, { territorios })}
                />
                {f.modalidad === "telefonica" && (
                  <p>
                    Los números no se incluyen aquí: solo los podrá consultar el
                    conductor asignado durante el día de esta salida, desde Mi
                    ficha.
                  </p>
                )}
                {catalogos.puede_privado && <details>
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
                        onChange={(e) => fila(i, { [campo]: e.target.value })}
                      />
                    </label>
                  ))}
                </details>}
                <div className="acciones">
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
                          window.confirm("¿Quitar esta salida del borrador?")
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
                      <button onClick={() => void enviar("retirar", [f.id!])}>
                        Retirar a borrador
                      </button>
                      <button onClick={() => void enviar("cancelar", [f.id!])}>
                        Cancelar salida
                      </button>
                    </>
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
