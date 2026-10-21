import { useEffect, useState } from "react";
import { useCambiosPendientes } from "../lib/useCambiosPendientes";
import { leerTokenCsrf } from "../lib/api";
import { obtener } from "../lib/cartelera";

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
}
interface Lista {
  campos: Campo[];
  iniciales: Valores;
  registros: Registro[];
  total: number;
  pagina: number;
  hay_mas: boolean;
}

export function Panel({
  contexto,
  onCerrar,
  onGuardado,
}: {
  contexto?: {
    tarea: string;
    registro?: number;
    nuevo?: boolean;
    grupo?: number;
  };
  onCerrar?: () => void;
  onGuardado?: () => void;
} = {}) {
  const [tareas, setTareas] = useState<Tarea[] | null>(null);
  const [tarea, setTarea] = useState<Tarea | null>(null);
  const [lista, setLista] = useState<Lista | null>(null);
  const [pagina, setPagina] = useState(1);
  const [buscar, setBuscar] = useState("");
  const [filtro, setFiltro] = useState("");
  const [revision, setRevision] = useState(0);
  const [error, setError] = useState("");
  const [mensaje, setMensaje] = useState("");
  const [edicion, setEdicion] = useState<Registro | "nuevo" | null>(null);
  const [valores, setValores] = useState<Valores>({});
  const [errores, setErrores] = useState<Record<string, string[]>>({});
  const [cambiado, setCambiado] = useState(false);
  const [guardando, setGuardando] = useState(false);
  const [menuAbierto, setMenuAbierto] = useState(true);
  const [base, setBase] = useState<Registro | null>(null);

  useEffect(() => {
    const controller = new AbortController();
    void obtener<{ tareas: Tarea[] }>("/api/panel/", controller.signal)
      .then((r) => {
        setTareas(r.tareas);
        if (contexto) {
          const seleccionada = r.tareas.find((t) => t.id === contexto.tarea);
          if (seleccionada) {
            setTarea(seleccionada);
            setMenuAbierto(false);
          } else setError("No tienes permiso para editar esta información.");
        }
      })
      .catch((e: Error) => {
        if (!controller.signal.aborted) setError(e.message);
      });
    return () => controller.abort();
  }, [contexto?.tarea]);
  useEffect(() => {
    if (!tarea) return;
    const controller = new AbortController();
    setLista(null);
    setError("");
    const query = new URLSearchParams({
      pagina: String(pagina),
      buscar: filtro,
    });
    if (contexto?.registro) query.set("registro", String(contexto.registro));
    if (contexto?.grupo) query.set("grupo", String(contexto.grupo));
    void obtener<Lista>(`/api/panel/${tarea.id}/?${query}`, controller.signal)
      .then((r) => {
        setLista(r);
        if (contexto) {
          if (contexto.nuevo) {
            setEdicion("nuevo");
            setValores(r.iniciales);
          } else if (contexto.registro) {
            const registro = r.registros.find(
              (v) => v.id === contexto.registro,
            );
            if (registro) {
              setEdicion(registro);
              setValores(registro.datos);
            } else setError("El registro ya no está disponible.");
          }
        }
      })
      .catch((e: Error) => {
        if (!controller.signal.aborted) setError(e.message);
      });
    return () => controller.abort();
  }, [tarea, pagina, filtro, revision, contexto?.registro, contexto?.nuevo]);
  useCambiosPendientes(cambiado);

  function descartar() {
    return (
      !cambiado ||
      window.confirm("Hay cambios sin guardar. ¿Quieres descartarlos?")
    );
  }
  function abrir(registro: Registro | "nuevo") {
    if (!lista || !descartar()) return;
    setEdicion(registro);
    setValores(registro === "nuevo" ? lista.iniciales : registro.datos);
    setErrores({});
    setCambiado(false);
    setMensaje("");
    setBase(null);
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
    setCambiado(true);
    setMensaje("");
  }
  function cambiar(nombre: string, valor: Valor) {
    setValores((v) => ({ ...v, [nombre]: valor }));
    setCambiado(true);
  }
  async function guardar(estado?: string) {
    if (!tarea || !edicion) return;
    const focoAnterior =
      document.activeElement instanceof HTMLElement ? document.activeElement : null;
    setGuardando(true);
    setErrores({});
    try {
      const editando = edicion !== "nuevo";
      const response = await fetch(
        `/api/panel/${tarea.id}/${editando ? `${edicion.id}/` : ""}${!editando && base ? `?base=${base.id}` : ""}`,
        {
          method: editando ? "PUT" : "POST",
          credentials: "same-origin",
          headers: {
            "Content-Type": "application/json",
            "X-CSRFToken": leerTokenCsrf(),
            ...(editando ? { "If-Match": edicion.version } : {}),
          },
          body: JSON.stringify({ ...valores, ...(estado ? { estado } : {}) }),
        },
      );
      if (!response.headers.get("content-type")?.includes("application/json"))
        throw new Error(
          "No se pudo guardar. Comprueba la conexión e intenta nuevamente.",
        );
      const result = (await response.json()) as {
        errores?: Record<string, string[]>;
        detail?: string;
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
        base
          ? "Nuevo borrador creado. Revisa temas, partes y asignaciones antes de publicarlo."
          : estado === "publicado"
            ? "Guardado y publicado en la cartelera."
            : "Cambios guardados.",
      );
      setCambiado(false);
      setEdicion(null);
      setBase(null);
      setRevision((r) => r + 1);
      onGuardado?.();
      if (contexto) onCerrar?.();
    } catch (e) {
      setErrores({
        __all__: [e instanceof Error ? e.message : "No se pudo guardar."],
      });
    } finally {
      setGuardando(false);
      // El fieldset deshabilitado durante la petición puede retirar el foco.
      // Si el formulario sigue abierto, devolverlo sin mover la página.
      requestAnimationFrame(() => {
        if (focoAnterior?.isConnected) focoAnterior.focus({ preventScroll: true });
      });
    }
  }
  if (!tareas)
    return (
      <section>
        {contexto ? <h2>Editar información</h2> : <h1>Administración</h1>}
        {error ? (
          <p role="alert">
            {error} <a href="/cuenta/ingresar/?next=/panel/">Iniciar sesión</a>
          </p>
        ) : (
          <p role="status">Cargando tareas…</p>
        )}
      </section>
    );
  return (
    <section
      className={`panel-trabajo no-imprimir ${contexto ? "edicion-contextual" : ""}`}
    >
      {contexto ? (
        <>
          <h2>
            {contexto.nuevo ? "Agregar información" : "Editar información"}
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
          <p>
            La edición diaria se realiza en las mismas páginas de la cartelera.
          </p>
          <nav className="acciones">
            <a href="/#entre-semana">Vida y Ministerio</a>
            <a href="/#reunion-publica">Reunión Pública</a>
            <a href="/#predicacion">Predicación</a>
          </nav>
          <p>
            Elige una tarea, crea un registro o edita uno existente. Los cambios
            se guardan al pulsar Guardar.
          </p>
          <details>
            <summary>Cómo organizar el trabajo</summary>
            <p>
              Reuniones: crea la reunión, sus partes, las personas asignadas y
              el apoyo. Grupos: crea el grupo y añade sus integrantes. Prepara
              los programas como borradores y publícalos cuando estén revisados.
            </p>
            <p>
              Los campos privados solo los ven cuentas autorizadas. No incluyas
              teléfonos, direcciones ni claves en notas públicas.
            </p>
          </details>
        </>
      )}
      {!tareas.length && (
        <p className="aviso">
          Tu cuenta no tiene tareas de edición asignadas. Solicita los permisos
          al administrador.
        </p>
      )}
      {!contexto && (
        <details
          open={menuAbierto}
          onToggle={(e) => setMenuAbierto(e.currentTarget.open)}
        >
          <summary>{tarea ? "Cambiar tarea" : "Elegir una tarea"}</summary>
          <nav className="panel-tareas" aria-label="Tareas de edición">
            {[...new Set(tareas.map((t) => t.grupo))].map((grupo) => (
              <div key={grupo}>
                <h2>{grupo}</h2>
                {tareas
                  .filter((t) => t.grupo === grupo)
                  .map((t) => (
                    <button
                      key={t.id}
                      className="boton secundario"
                      disabled={guardando}
                      aria-pressed={tarea?.id === t.id}
                      onClick={() => {
                        if (descartar()) {
                          setTarea(t);
                          setBase(null);
                          setMenuAbierto(false);
                          setEdicion(null);
                          setCambiado(false);
                          setPagina(1);
                          setFiltro("");
                          setBuscar("");
                          setMensaje("");
                        }
                      }}
                    >
                      {t.titulo}
                    </button>
                  ))}
              </div>
            ))}
          </nav>
        </details>
      )}
      {mensaje && (
        <p className="aviso" role="status">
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
      {tarea && <h2>{tarea.titulo}</h2>}
      {tarea && !lista && !error && <p role="status">Cargando registros…</p>}
      {tarea && lista && !edicion && (
        <>
          <div className="acciones">
            <form
              className="acciones"
              onSubmit={(e) => {
                e.preventDefault();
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
              <button className="boton secundario">Buscar</button>
            </form>
            {tarea.crear && (
              <button className="boton" onClick={() => abrir("nuevo")}>
                Crear nuevo
              </button>
            )}
          </div>
          <p>
            {lista.total} registros · Página {lista.pagina}
          </p>
          {!lista.registros.length && (
            <p>No hay registros. Puedes crear el primero.</p>
          )}
          <div className="lista-programas">
            {lista.registros.map((r) => (
              <article className="programa" key={r.id}>
                <h3>{r.titulo}</h3>
                <p>{r.contexto}</p>
                {r.datos.estado && <p>Estado: {String(r.datos.estado)}</p>}
                {tarea.editar && (
                  <button className="boton secundario" onClick={() => abrir(r)}>
                    Editar
                  </button>
                )}
                {tarea.reutilizar && (
                  <button
                    className="boton secundario"
                    onClick={() => usarBase(r)}
                  >
                    Usar como base
                  </button>
                )}
              </article>
            ))}
          </div>
          {(pagina > 1 || lista.hay_mas) && (
            <div className="acciones">
              <button
                className="boton secundario"
                disabled={pagina === 1}
                onClick={() => setPagina((p) => p - 1)}
              >
                Anterior
              </button>
              <button
                className="boton secundario"
                disabled={!lista.hay_mas}
                onClick={() => setPagina((p) => p + 1)}
              >
                Siguiente
              </button>
            </div>
          )}
        </>
      )}
      {tarea && lista && edicion && (
        <form
          className="panel-formulario"
          onSubmit={(e) => {
            e.preventDefault();
            void guardar();
          }}
        >
          <h3>{edicion === "nuevo" ? "Crear nuevo" : "Editar registro"}</h3>
          {base && (
            <p className="aviso">
              Base: {base.titulo}. Completa la nueva fecha y los datos de esta
              semana. Se limpian los temas y notas variables; las personas
              asignadas y los datos privados no se trasladan automáticamente. En
              reuniones se reutilizan el orden y las secciones de sus partes.
            </p>
          )}
          {!!Object.keys(errores).length && (
            <div className="aviso error" role="alert">
              <strong>No se guardaron los cambios.</strong>
              {Object.entries(errores).map(([name, messages]) => (
                <p key={name}>
                  {name !== "__all__"
                    ? `${lista.campos.find((c) => c.nombre === name)?.etiqueta || name}: `
                    : ""}
                  {messages.join(" ")}
                </p>
              ))}
            </div>
          )}
          <fieldset disabled={guardando}>
            {lista.campos
              .filter((c) => !c.privado)
              .map((campo) => (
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
                  Solo visible para quienes tengan permiso. No se publica en la
                  cartelera.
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
                {guardando ? "Guardando…" : "Guardar cambios"}
              </button>
              {lista.campos.some((c) => c.nombre === "estado") && (
                <>
                  <button
                    className="boton secundario"
                    type="button"
                    onClick={() => void guardar("borrador")}
                  >
                    Guardar borrador
                  </button>
                  <button
                    className="boton"
                    type="button"
                    disabled={!!base}
                    onClick={() => {
                      if (
                        window.confirm(
                          "¿Publicar este programa para que aparezca en la cartelera pública?",
                        )
                      )
                        void guardar("publicado");
                    }}
                  >
                    Publicar
                  </button>
                </>
              )}
              <button
                className="boton secundario"
                type="button"
                onClick={() => {
                  if (descartar()) {
                    setEdicion(null);
                    setBase(null);
                    setCambiado(false);
                    setErrores({});
                    setRevision((r) => r + 1);
                  }
                }}
              >
                Volver a la lista
              </button>
            </div>
          </fieldset>
        </form>
      )}
      {!contexto && (
        <p className="ayuda">
          <a href="/admin/">Configuración avanzada</a> · Cuentas, permisos y
          geometrías avanzadas.
        </p>
      )}
    </section>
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
      <label htmlFor={id}>
        {campo.etiqueta}
        {campo.obligatorio ? " *" : ""}
      </label>
      {campo.tipo === "checkbox" ? (
        <input
          id={id}
          type="checkbox"
          {...accesibilidad}
          checked={Boolean(valor)}
          onChange={(e) => cambiar(campo.nombre, e.target.checked)}
        />
      ) : campo.tipo === "multiple" ? (
        <div id={id} role="group" aria-label={campo.etiqueta} {...accesibilidad}>
          {campo.opciones?.map((opcion) => (
            <label className="panel-opcion" key={opcion.valor}>
              <input
                type="checkbox"
                {...accesibilidad}
                checked={
                  Array.isArray(valor) &&
                  valor.map(String).includes(opcion.valor)
                }
                onChange={(e) => {
                  const anteriores = Array.isArray(valor)
                    ? valor.map(String)
                    : [];
                  cambiar(
                    campo.nombre,
                    e.target.checked
                      ? [...anteriores, opcion.valor]
                      : anteriores.filter((v) => v !== opcion.valor),
                  );
                }}
              />
              {opcion.etiqueta}
            </label>
          ))}
        </div>
      ) : campo.tipo === "select" ? (
        <select
          id={id}
          value={valor == null ? "" : String(valor)}
          required={campo.obligatorio}
          {...accesibilidad}
          onChange={(e) => cambiar(campo.nombre, e.target.value)}
        >
          <option value="">Seleccionar…</option>
          {campo.opciones
            ?.filter((o) => o.valor !== "")
            .map((o) => (
              <option key={o.valor} value={o.valor}>
                {o.etiqueta}
              </option>
            ))}
        </select>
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
      {campo.ayuda && <p className="ayuda" id={`${id}-ayuda`}>{campo.ayuda}</p>}
      {idError && <p className="error" id={idError}>{errores?.join(" ")}</p>}
    </div>
  );
}
