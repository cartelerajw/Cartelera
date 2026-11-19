import { useId, useMemo, useRef } from "react";
import type { Documento } from "./EditorReunion";
import { CampoContextual } from "./CampoContextual";
import {
  prepararPersonas,
  SelectorPersonaIntegrado,
} from "./SelectorPersonaIntegrado";
import { BotonEditar, BotonSeleccion } from "./RenglonAdministrativo";
import type { useRenglonPrograma } from "../lib/useRenglonPrograma";
import { colorSeccion } from "../lib/presentacionReunion";
import { errorFormulario } from "../lib/api";

type Parte = Documento["partes"][number];
type Persona = { id: number; nombre: string; activo: boolean };
const secciones = [
  "Encabezado",
  "Apertura",
  "Tesoros de la Biblia",
  "Seamos mejores maestros",
  "Nuestra vida cristiana",
  "Cierre",
];

export function HojaVidaMinisterio({
  doc,
  personas,
  tipos,
  funciones,
  horarios,
  cambiar,
  renglon,
  error,
  onError,
  erroresCampos,
  semana,
  puedePrivado,
}: {
  doc: Documento;
  personas: Persona[];
  tipos: [string, string][];
  funciones: [string, string][];
  horarios: string[];
  cambiar: (doc: Documento) => void;
  renglon: ReturnType<typeof useRenglonPrograma<Parte>>;
  error: string;
  onError: (mensaje: string) => void;
  erroresCampos: unknown;
  semana: string;
  puedePrivado: boolean;
}) {
  const id = useId();
  const revision = useRef<HTMLDetailsElement>(null);
  const indice = useMemo(() => prepararPersonas(personas), [personas]);
  const publicado = doc.estado === "publicado";
  function errorCampo(actividad: number, campo: string) {
    if (
      !erroresCampos ||
      typeof erroresCampos !== "object" ||
      !("partes" in erroresCampos) ||
      !Array.isArray(erroresCampos.partes)
    )
      return "";
    const registro: unknown = erroresCampos.partes[actividad];
    if (!registro || typeof registro !== "object") return "";
    const valor = (registro as Record<string, unknown>)[campo];
    return valor ? errorFormulario(valor) : "";
  }
  const puestos = doc.partes.flatMap((p, actividad) =>
    p.asignaciones.map((a, puesto) => ({
      ...a,
      actividad,
      puesto,
      titulo: p.titulo || p.seccion,
    })),
  );
  const pendientes = puestos.filter(
    (a) => a.requerido == null || (a.requerido && a.persona === null),
  );
  function parte(i: number, nuevo: Parte) {
    cambiar({
      ...doc,
      partes: doc.partes.map((p, n) => (n === i ? nuevo : p)),
    });
  }
  function asignar(i: number, j: number, persona: number | null) {
    const p = doc.partes[i];
    parte(i, {
      ...p,
      asignaciones: p.asignaciones.map((a, n) =>
        n === j ? { ...a, persona } : a,
      ),
    });
  }
  function mover(i: number, paso: number) {
    if (i + paso < 0 || i + paso >= doc.partes.length) return;
    const partes = [...doc.partes];
    [partes[i], partes[i + paso]] = [partes[i + paso], partes[i]];
    cambiar({ ...doc, partes });
    renglon.posicionar(i + paso);
  }
  function localizar(i: number, j: number) {
    if (renglon.activo !== null && renglon.activo !== i) {
      onError("Guarda o cancela la actividad en edición antes de abrir otra.");
      return;
    }
    if (renglon.activo === null) renglon.abrir(i);
    requestAnimationFrame(() => {
      const bloque = document.getElementById(`puesto-editor-${i}-${j}`);
      bloque?.scrollIntoView({ block: "center" });
      const selector = bloque?.querySelector<HTMLInputElement>(
        'input[role="combobox"]',
      );
      selector?.focus({ preventScroll: true });
      selector?.click();
    });
  }
  const referencia = doc.partes.find(
    (p) => p.seccion === "Encabezado" && p.tipo_actividad === "informativa",
  );
  function editarReferencia(texto: string) {
    // Al cancelar la primera referencia se conserva el documento anterior,
    // sin dejar una actividad informativa vacía que no existía al empezar.
    if (!referencia && texto === "") {
      cambiar(doc);
      return;
    }
    cambiar({
      ...doc,
      partes: referencia
        ? doc.partes.map((p) => (p === referencia ? { ...p, texto } : p))
        : [
            {
              seccion: "Encabezado",
              tipo_actividad: "informativa",
              titulo: "Referencia semanal",
              texto,
              duracion_minutos: null,
              asignaciones: [],
            },
            ...doc.partes,
          ],
    });
  }
  return (
    <div className="hoja-vida">
      <div className="hoja-cinta" aria-hidden="true" />
      <section
        id="datos-programa-editor"
        tabIndex={-1}
        className="hoja-encabezado"
        aria-label="Datos del programa"
      >
        <p className="hoja-semana">Semana: {semana}</p>
        <CampoContextual
          etiqueta="título del programa"
          valor={doc.titulo}
          cambiar={(titulo) => cambiar({ ...doc, titulo })}
        />
        <div className="hoja-fecha">
          <label>
            Fecha de reunión
            <input
              type="date"
              value={doc.fecha}
              onChange={(e) => cambiar({ ...doc, fecha: e.target.value })}
            />
          </label>
          <label>
            Hora de inicio
            <input
              type="time"
              value={doc.hora.slice(0, 5)}
              onChange={(e) => cambiar({ ...doc, hora: e.target.value })}
            />
          </label>
          <div>
            <span className="etiqueta-hoja">Referencia semanal</span>
            <CampoContextual
              etiqueta="referencia semanal"
              valor={referencia?.texto || ""}
              cambiar={editarReferencia}
            />
          </div>
        </div>
      </section>
      <div className="hoja-resumen">
        <p>
          Pulsa el lápiz para editar una actividad, o el desplegable para
          asignar participantes. Guarda explícitamente el programa o cancela la
          edición del renglón.
        </p>
        <button
          type="button"
          aria-controls={`${id}-revision`}
          onClick={() => {
            if (revision.current) {
              revision.current.open = true;
              revision.current.focus({ preventScroll: true });
              revision.current.scrollIntoView({ block: "start" });
            }
          }}
        >
          {pendientes.length
            ? `${pendientes.length} puestos pendientes de revisión`
            : "Revisar clasificación de puestos"}
        </button>
      </div>
      <div className="hoja-columnas" aria-hidden="true">
        <span>Actividad</span>
        <span>Minutos</span>
        <span>Participantes</span>
      </div>
      {doc.partes.map((p, i) => (
        <section
          className={`hoja-parte seccion-${colorSeccion(p.seccion)}`}
          id={`actividad-editor-${i}`}
          tabIndex={-1}
          key={p.id || `nuevo-${i}`}
        >
          {(i === 0 || p.seccion !== doc.partes[i - 1].seccion) && (
            <h3 className="hoja-banda">{p.seccion || "Sin sección"}</h3>
          )}
          {renglon.activo !== i ? (
            <div className="hoja-fila admin-actividad-lectura">
              <div className="hoja-tema">
                <h4>{p.titulo || "Tema pendiente"}</h4>
                <p className="texto-multilinea">{p.texto}</p>
                <small>{horarios[i]}</small>
              </div>
              <div className="hoja-minutos">
                {p.tipo_actividad === "informativa"
                  ? "Sin tiempo"
                  : p.duracion_minutos == null
                    ? "Pendiente"
                    : `${p.duracion_minutos} min`}
              </div>
              <div className="hoja-personas">
                {p.asignaciones.map((a, j) => (
                  <div
                    key={a.id || j}
                    id={`puesto-editor-${i}-${j}`}
                    tabIndex={-1}
                  >
                    <small>{a.rol}</small>
                    <BotonSeleccion
                      etiqueta={`Seleccionar ${a.rol} de actividad ${i + 1}`}
                      disabled={renglon.activo !== null}
                      valor={
                        personas.find((v) => v.id === a.persona)?.nombre ||
                        "Sin asignar"
                      }
                      onClick={() => localizar(i, j)}
                    />
                    <p className="estado-puesto">
                      {a.requerido == null
                        ? "Por definir"
                        : a.requerido
                          ? "Necesario"
                          : "Opcional"}
                    </p>
                  </div>
                ))}
              </div>
              <BotonEditar
                etiqueta={`Editar actividad ${i + 1}`}
                disabled={renglon.activo !== null}
                onClick={() => renglon.abrir(i)}
              />
            </div>
          ) : (
            <>
              <div className="hoja-fila">
                <div className="hoja-tema">
                  <CampoContextual
                    etiqueta={`tema de actividad ${i + 1}`}
                    valor={p.titulo}
                    error={errorCampo(i, "titulo")}
                    cambiar={(titulo) => parte(i, { ...p, titulo })}
                  />
                  <CampoContextual
                    etiqueta={`detalle de actividad ${i + 1}`}
                    valor={p.texto}
                    error={errorCampo(i, "texto")}
                    tipo="detalle"
                    vacio="Añadir referencia o detalle"
                    cambiar={(texto) => parte(i, { ...p, texto })}
                  />
                  <small>{horarios[i]}</small>
                </div>
                <div className="hoja-minutos">
                  {p.tipo_actividad === "informativa" ? (
                    <span>Sin tiempo</span>
                  ) : (
                    <CampoContextual
                      etiqueta={`minutos de actividad ${i + 1}`}
                      valor={p.duracion_minutos?.toString() ?? ""}
                      tipo="minutos"
                      vacio="Pendiente"
                      error={errorCampo(i, "duracion_minutos")}
                      cambiar={(valor) =>
                        parte(i, {
                          ...p,
                          duracion_minutos: valor === "" ? null : Number(valor),
                        })
                      }
                    />
                  )}
                </div>
                <div className="hoja-personas">
                  {p.asignaciones.map((a, j) => {
                    const mensaje =
                      a.requerido == null
                        ? "Por definir: clasifica este puesto antes de publicar"
                        : a.requerido
                          ? a.persona === null
                            ? "Necesario: falta participante"
                            : "Necesario"
                          : "Opcional";
                    const invalido =
                      a.requerido == null ||
                      (a.requerido && a.persona === null);
                    return (
                      <div
                        key={a.id || `puesto-${j}`}
                        id={`puesto-editor-${i}-${j}`}
                        tabIndex={-1}
                      >
                        <SelectorPersonaIntegrado
                          etiqueta={a.rol || "Rol pendiente"}
                          contexto={`Actividad ${i + 1} · ${p.titulo || p.seccion}`}
                          personas={personas}
                          indice={indice}
                          valor={a.persona}
                          fechaReferencia={doc.fecha}
                          descripcion={`${id}-${i}-${j}-estado`}
                          invalido={Boolean(error && invalido)}
                          onChange={(persona) => asignar(i, j, persona)}
                        />
                        <p
                          className={`estado-puesto ${invalido ? "pendiente" : ""}`}
                          id={`${id}-${i}-${j}-estado`}
                        >
                          {mensaje}
                        </p>
                      </div>
                    );
                  })}
                  {p.asignaciones.length === 0 && (
                    <span className="ayuda">Sin puestos en esta actividad</span>
                  )}
                </div>
              </div>
              <details className="hoja-ajustes">
                <summary>Ajustar actividad {i + 1}</summary>
                <div className="hoja-configuracion">
                  <label>
                    Sección
                    <input
                      list={`${id}-secciones`}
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
                      {tipos.map(([v, texto]) => (
                        <option key={v} value={v}>
                          {texto}
                        </option>
                      ))}
                    </select>
                  </label>
                </div>
                {p.asignaciones.map((a, j) => (
                  <div className="hoja-configuracion" key={a.id || j}>
                    <label>
                      Rol del puesto {j + 1}
                      <input
                        value={a.rol}
                        onChange={(e) =>
                          parte(i, {
                            ...p,
                            asignaciones: p.asignaciones.map((x, n) =>
                              n === j ? { ...x, rol: e.target.value } : x,
                            ),
                          })
                        }
                      />
                    </label>
                    {!publicado && (
                      <button
                        type="button"
                        onClick={() => {
                          if (
                            window.confirm("¿Quitar este puesto del borrador?")
                          )
                            parte(i, {
                              ...p,
                              asignaciones: p.asignaciones.filter(
                                (_, n) => n !== j,
                              ),
                            });
                        }}
                      >
                        Quitar puesto {j + 1}
                      </button>
                    )}
                  </div>
                ))}
                <div className="acciones">
                  <button
                    type="button"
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
                  {(p.tipo_actividad === "demostracion"
                    ? ["Estudiante", "Ayudante"]
                    : p.tipo_actividad === "estudio"
                      ? ["Conductor", "Lector"]
                      : p.tipo_actividad === "oracion"
                        ? ["Oración"]
                        : p.tipo_actividad === "expositiva"
                          ? ["Encargado"]
                          : []
                  )
                    .filter((rol) => !p.asignaciones.some((a) => a.rol === rol))
                    .map((rol) => (
                      <button
                        type="button"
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
                    type="button"
                    disabled={i === 0}
                    onClick={() => mover(i, -1)}
                  >
                    Subir actividad
                  </button>
                  <button
                    type="button"
                    disabled={i === doc.partes.length - 1}
                    onClick={() => mover(i, 1)}
                  >
                    Bajar actividad
                  </button>
                  {!publicado && (
                    <button
                      type="button"
                      onClick={() => {
                        if (
                          window.confirm(
                            "¿Quitar esta actividad y sus puestos del borrador?",
                          )
                        )
                          cambiar({
                            ...doc,
                            partes: doc.partes.filter((_, n) => n !== i),
                          });
                      }}
                    >
                      Quitar actividad
                    </button>
                  )}
                </div>
              </details>
              <p className="ayuda">
                Se guardará el programa completo, incluyendo otros cambios
                pendientes. La publicación mantiene su confirmación.
              </p>
              <div className="acciones">
                <button
                  type="button"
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
        </section>
      ))}
      <fieldset
        className="admin-controles-complementarios"
        disabled={renglon.activo !== null}
      >
        <section className="hoja-agregar" aria-label="Agregar actividades">
          <details>
            <summary>Agregar una actividad o excepción</summary>
            <p>No hay cantidades ni duraciones obligatorias predeterminadas.</p>
            <div className="acciones">
              {secciones.map((seccion) => (
                <button
                  type="button"
                  key={seccion}
                  onClick={() =>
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
                    })
                  }
                >
                  Agregar en {seccion}
                </button>
              ))}
            </div>
          </details>
        </section>
        <details
          className="hoja-revision"
          ref={revision}
          id={`${id}-revision`}
          tabIndex={-1}
          open={Boolean(error && pendientes.length)}
        >
          <summary>
            Clasificación de puestos · {pendientes.length} pendientes
          </summary>
          <p>
            Por definir bloquea la publicación. Necesario requiere persona.
            Opcional puede quedar vacío. El servidor valida al publicar.
          </p>
          {puestos.length === 0 && <p>No hay puestos para clasificar.</p>}
          {puestos.map((a) => (
            <div
              className="hoja-puesto-revision"
              key={`${a.actividad}-${a.puesto}`}
            >
              <div>
                <strong>
                  Actividad {a.actividad + 1} · {a.titulo}
                </strong>
                <p>{a.rol || "Rol pendiente"}</p>
              </div>
              <label>
                Necesario para publicar
                <span className="solo-lectores">
                  {" "}
                  · Actividad {a.actividad + 1} · {a.rol}
                </span>
                <select
                  value={a.requerido == null ? "unknown" : String(a.requerido)}
                  onChange={(e) => {
                    const p = doc.partes[a.actividad];
                    parte(a.actividad, {
                      ...p,
                      asignaciones: p.asignaciones.map((x, j) =>
                        j === a.puesto
                          ? {
                              ...x,
                              requerido:
                                e.target.value === "unknown"
                                  ? null
                                  : e.target.value === "true",
                            }
                          : x,
                      ),
                    });
                  }}
                >
                  <option value="unknown">Por definir</option>
                  <option value="true">Necesario</option>
                  <option value="false">Opcional</option>
                </select>
              </label>
              <button
                type="button"
                onClick={() => localizar(a.actividad, a.puesto)}
              >
                Ir al puesto
              </button>
            </div>
          ))}
        </details>
        <section
          id="apoyo-programa-editor"
          tabIndex={-1}
          className="hoja-apoyo"
          aria-label="Asignaciones de apoyo"
        >
          <h3>Apoyo</h3>
          <p className="ayuda">
            Revisa las funciones que correspondan; no todas son obligatorias.
          </p>
          <label className="hoja-checkbox">
            <input
              type="checkbox"
              checked={doc.usa_imagenes}
              onChange={(e) =>
                cambiar({ ...doc, usa_imagenes: e.target.checked })
              }
            />
            Usa imágenes
          </label>
          <div className="hoja-apoyo-grid">
            {funciones.map(([funcion, titulo]) => (
              <SelectorPersonaIntegrado
                key={funcion}
                etiqueta={titulo}
                contexto="Apoyo"
                personas={personas}
                indice={indice}
                valor={
                  doc.apoyos.find((a) => a.funcion === funcion)?.persona ?? null
                }
                fechaReferencia={doc.fecha}
                onChange={(persona) => {
                  if (persona === null && publicado) {
                    onError(
                      "No se puede quitar apoyo de un publicado; retíralo explícitamente a borrador primero.",
                    );
                    return;
                  }
                  cambiar({
                    ...doc,
                    apoyos: [
                      ...doc.apoyos.filter((a) => a.funcion !== funcion),
                      ...(persona === null ? [] : [{ funcion, persona }]),
                    ],
                  });
                }}
              />
            ))}
          </div>
        </section>
        <section className="hoja-notas">
          <h3>Notas públicas</h3>
          <CampoContextual
            etiqueta="notas públicas"
            valor={doc.notas}
            tipo="detalle"
            vacio="Añadir notas públicas"
            cambiar={(notas) => cambiar({ ...doc, notas })}
          />
        </section>
        {puedePrivado && (
          <details className="hoja-privado">
            <summary>Información restringida · nunca pública</summary>
            <label>
              Acceso virtual
              <textarea
                value={doc.acceso_virtual ?? ""}
                onChange={(e) =>
                  cambiar({ ...doc, acceso_virtual: e.target.value })
                }
              />
            </label>
          </details>
        )}
        <datalist id={`${id}-secciones`}>
          {secciones.map((s) => (
            <option key={s} value={s} />
          ))}
        </datalist>
      </fieldset>
    </div>
  );
}
