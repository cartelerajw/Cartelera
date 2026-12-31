import { useEffect, useRef, useState } from "react";
import type { CambioUsuario, DatosAcceso, PersonaAcceso, UsuarioAcceso } from "../lib/accesos";
import { SelectorOpciones } from "./SelectorOpciones";
import { ResumenUsuario } from "./ResumenUsuario";
import { etiquetaPermiso, resumenProgramas, type AccionPrograma } from "../lib/resumenAccesos";

type Props = {
  datos: DatosAcceso;
  guardar: (usuario: CambioUsuario) => Promise<number>;
  ocupado: boolean;
  alModificar: (hayCambios: boolean) => void;
  personaId: number | null;
};

const normalizar = (texto: string) => texto.toLowerCase().normalize("NFD").replace(/[\u0300-\u036f]/g, "");
const etiqueta = (p: PersonaAcceso) => `${p.nombre} · ficha ${p.id}${p.activo ? "" : " (inactiva)"}`;

export function UsuariosAcceso(props: Props) {
  const { datos, personaId } = props;
  const { usuarios, roles, personas } = datos;
  const [filtro, setFiltro] = useState("");
  const [programa, setPrograma] = useState("");
  const [accion, setAccion] = useState<AccionPrograma | "">("");
  const [detalle, setDetalle] = useState<number | null>(null);
  const [mensaje, setMensaje] = useState("");
  const [edicion, setEdicion] = useState<UsuarioAcceso | "nuevo" | null>(() =>
    personaId !== null ? usuarios.find(u => u.persona === personaId) ?? null : null);
  const [desdeFicha, setDesdeFicha] = useState(personaId !== null);
  const volverA = useRef<number | "nuevo" | null>(null);
  useEffect(() => {
    if (!edicion && !desdeFicha && volverA.current !== null) {
      document.getElementById(`cuenta-${volverA.current}`)?.focus();
      volverA.current = null;
    }
  }, [edicion, desdeFicha]);

  function cerrar(id: number | null, confirmacion = "") {
    props.alModificar(false);
    if (desdeFicha) history.replaceState(null, "", "/panel/?accesos=usuarios");
    setDesdeFicha(false);
    setEdicion(null);
    volverA.current = id ?? "nuevo";
    setMensaje(confirmacion);
    if (confirmacion) limpiarFiltros();
  }

  function limpiarFiltros() {
    setFiltro("");
    setPrograma("");
    setAccion("");
    setDetalle(null);
  }

  const fichas = new Map(personas.map(p => [p.id, p]));
  const elegida = desdeFicha && personaId !== null ? fichas.get(personaId) : null;
  if (edicion) return <EditorUsuario {...props}
    inicial={edicion === "nuevo" ? null : edicion} elegida={elegida ?? null} cerrar={cerrar} />;

  if (desdeFicha) {
    const libres = usuarios.filter(u => !u.persona && !u.superusuario);
    return <section className="usuarios-directorio">
      {!elegida?.activo ? <p role="alert">La ficha no está disponible para una cuenta nueva.</p> : <>
        <h2>{etiqueta(elegida)}</h2>
        <p>Esta persona todavía no tiene una cuenta vinculada.</p>
        {libres.length > 0 && <div className="usuarios-vincular">
          <label>Vincular una cuenta existente
            <select value="" onChange={e => setEdicion(libres.find(u => u.id === Number(e.target.value)) ?? null)}>
              <option value="">Elegí una cuenta sin ficha…</option>
              {libres.map(u => <option value={u.id} key={u.id}>{u.usuario}{!u.activo && " (inactiva)"}</option>)}
            </select>
          </label>
        </div>}
        <button type="button" className="boton" onClick={() => setEdicion("nuevo")}>Crear usuario para esta persona</button>
      </>}
      <p><button type="button" className="enlace-boton" onClick={() => cerrar(null)}>Ver todos los usuarios</button></p>
    </section>;
  }

  const consulta = normalizar(filtro.trim());
  const admiteRetiro = !programa || datos.programas.some(p => p.id === programa && p.retirar);
  const filas = usuarios.map(u => ({
    u, persona: u.persona ? fichas.get(u.persona) : null,
    nombres: u.superusuario ? "Superusuario" : roles.filter(r => u.roles.includes(r.id)).map(r => r.nombre).join(", "),
  })).filter(({ u, persona, nombres }) =>
    normalizar([u.usuario, persona?.nombre, nombres].join(" ")).includes(consulta) &&
    ((!programa && !accion) || resumenProgramas(datos, u).some(p =>
      (!programa || p.id === programa) && (accion ? p[accion] : p.crear || p.editar)
    )));

  return <section className="usuarios-directorio" aria-labelledby="cuentas-titulo">
    <div className="usuarios-cabecera">
      <h2 id="cuentas-titulo">Usuarios</h2>
      <button type="button" id="cuenta-nuevo" className="boton" onClick={() => setEdicion("nuevo")}>Crear usuario</button>
    </div>
    <p className="ayuda">Cada cuenta puede vincularse con una sola ficha de Personas. Los roles definen qué puede hacer en la cartelera.</p>
    {mensaje && <p className="aviso" role="status">{mensaje}</p>}
    <div className="usuarios-busqueda">
      <input type="search" aria-label="Buscar usuario, persona o rol" placeholder="Usuario, persona o rol…"
        value={filtro} onChange={e => setFiltro(e.target.value)} />
      <select aria-label="Filtrar por programa" value={programa} onChange={e => {
        const elegido = e.target.value;
        setPrograma(elegido);
        if (elegido && accion === "retirar" && !datos.programas.find(p => p.id === elegido)?.retirar) setAccion("");
      }}>
        <option value="">Todos los programas</option>
        {datos.programas.map(p => <option key={p.id} value={p.id}>{p.nombre}</option>)}
      </select>
      <select aria-label="Filtrar por acción" value={accion} onChange={e => setAccion(e.target.value as AccionPrograma | "")}>
        <option value="">Todas las acciones</option>
        <option value="crear">Puede crear</option>
        <option value="editar">Puede editar</option>
        <option value="publicar">Puede publicar</option>
        {admiteRetiro && <option value="retirar">Puede retirar</option>}
      </select>
      <span role="status">{filas.length} de {usuarios.length}</span>
      {(filtro || programa || accion) && <button type="button" className="enlace-boton" onClick={limpiarFiltros}>Limpiar filtros</button>}
    </div>
    {!filas.length ? <p>No se encontraron usuarios.</p> :
      <ul className="usuarios-lista">
        {filas.map(({u, persona, nombres}) => <li key={u.id}>
          <div><strong>{u.usuario}{u.id === datos.actual && " (vos)"}</strong>
            <small>{persona ? etiqueta(persona) : "Sin ficha vinculada"}</small></div>
          <div>{nombres || "Sin roles"}
            {u.activo && u.personal && !u.superusuario && <small>Acceso a Administración</small>}
            {!!u.directos.length && <small>Con permisos individuales</small>}</div>
          <span className={u.activo ? "usuario-activo" : ""}>{u.activo ? "Activo" : "Inactivo"}</span>
          <div className="acciones-cuenta">
            <button type="button" className="enlace-boton" aria-expanded={detalle === u.id}
              aria-label={`Permisos de ${u.usuario}`}
              onClick={() => setDetalle(detalle === u.id ? null : u.id)}>Permisos</button>
            <button type="button" className="enlace-boton" id={`cuenta-${u.id}`}
              aria-label={`${u.superusuario ? "Ver" : "Editar"} usuario ${u.usuario}`}
              onClick={() => setEdicion(u)}>{u.superusuario ? "Ver" : "Editar"}</button>
          </div>
          {detalle === u.id && <ResumenUsuario datos={datos} cuenta={u} />}
        </li>)}
      </ul>}
  </section>;
}

function EditorUsuario({ datos, guardar, ocupado, alModificar, inicial, elegida, cerrar }: Props & {
  inicial: UsuarioAcceso | null;
  elegida: PersonaAcceso | null;
  cerrar: (id: number | null, mensaje?: string) => void;
}) {
  const [usuario, setUsuario] = useState(inicial?.usuario ?? "");
  const [activo, setActivo] = useState(inicial?.activo ?? true);
  const [personal, setPersonal] = useState(inicial?.personal ?? false);
  const [persona, setPersona] = useState(elegida?.id ?? inicial?.persona ?? null);
  const [roles, setRoles] = useState<number[]>(inicial?.roles ?? []);
  const [clave, setClave] = useState("");
  const [repetir, setRepetir] = useState("");
  const [error, setError] = useState("");
  const aviso = useRef<HTMLParagraphElement>(null);
  const cambios = usuario !== (inicial?.usuario ?? "") || activo !== (inicial?.activo ?? true) ||
    personal !== (inicial?.personal ?? false) || !!clave || !!repetir || persona !== (inicial?.persona ?? null) ||
    roles.length !== (inicial?.roles.length ?? 0) || roles.some(id => !inicial?.roles.includes(id));
  useEffect(() => { alModificar(cambios); }, [alModificar, cambios]);
  useEffect(() => { if (error) aviso.current?.focus(); }, [error]);

  if (inicial?.superusuario) return <section className="usuarios-directorio">
    <h2>Superusuario · {inicial.usuario}</h2>
    <p>Los superusuarios se gestionan desde Configuración avanzada.</p>
    <ResumenUsuario datos={datos} cuenta={inicial} />
    <p><a href={`/admin/auth/user/${inicial.id}/change/`}>Administrar esta cuenta</a> ·{" "}
      <a href={inicial.persona ? `/admin/congregacion/persona/${inicial.persona}/change/` : "/admin/congregacion/persona/"}>Gestionar vínculo con Personas</a></p>
    <button type="button" className="enlace-boton" onClick={() => cerrar(inicial.id)}>Volver a Usuarios</button>
  </section>;

  const ocupadas = new Set(datos.usuarios.filter(u => u.id !== inicial?.id).map(u => u.persona));
  const opciones = datos.personas.filter(p => !ocupadas.has(p.id) && (p.activo || p.id === inicial?.persona))
    .map(p => ({valor: String(p.id), etiqueta: etiqueta(p)}));

  async function enviar() {
    if (ocupado) return;
    if (clave !== repetir) {
      setError("Las contraseñas no coinciden.");
      return;
    }
    if (inicial?.persona && persona !== inicial.persona &&
        !window.confirm("La cuenta perderá acceso a la ficha anterior. ¿Confirmás el cambio de vínculo?")) return;
    if (inicial?.activo && !activo && !window.confirm("La persona ya no podrá ingresar con esta cuenta. ¿Desactivar el usuario?")) return;
    setError("");
    try {
      const id = await guardar({id: inicial?.id ?? null, version: inicial?.version ?? "",
        usuario: usuario.trim(), activo, personal, persona, roles, clave,
        versiones: Object.fromEntries(datos.roles.filter(r => roles.includes(r.id)).map(r => [r.id, r.version])),
      });
      cerrar(id, `Se ${inicial ? "guardó" : "creó"} el usuario «${usuario.trim()}».`);
    } catch (e) {
      setError(e instanceof Error ? e.message : "No se pudo guardar la cuenta.");
    }
  }

  return <form className="usuario-editor" aria-labelledby="usuario-titulo" onSubmit={e => {e.preventDefault(); void enviar();}}>
    <h2 id="usuario-titulo">{inicial ? `Editar usuario «${inicial.usuario}»` : "Crear usuario"}</h2>
    <fieldset disabled={ocupado}>
      <div className="usuario-campos">
        <div>
          <label>Nombre de usuario
            <input value={usuario} required autoFocus maxLength={150} autoComplete="off" autoCapitalize="none"
              onChange={e => setUsuario(e.target.value)} />
          </label>
          <p className="ayuda">Es el nombre que usará para ingresar. Usá letras, números o los signos @, punto, +, - y _ sin espacios.</p>
        </div>
        <div>
          <label htmlFor="usuario-persona">Persona vinculada</label>
          <SelectorOpciones id="usuario-persona" etiqueta="Personas" valor={persona ? String(persona) : ""}
            opciones={[{valor: "", etiqueta: "Sin ficha vinculada"}, ...opciones]}
            cambiar={v => setPersona(v ? Number(v) : null)} descripcion="usuario-vinculo" />
          <p id="usuario-vinculo" className="ayuda">La cuenta podrá consultar esta ficha y sus asignaciones en «Mi ficha». Solo se ofrecen fichas locales disponibles.</p>
        </div>
        <label>{inicial ? "Nueva contraseña (opcional)" : "Contraseña"}
          <input type="password" autoComplete="new-password" required={!inicial} maxLength={256} minLength={8}
            value={clave} onChange={e => setClave(e.target.value)} />
        </label>
        <label>Repetir contraseña
          <input type="password" autoComplete="new-password" required={!inicial || !!clave} maxLength={256}
            value={repetir} onChange={e => setRepetir(e.target.value)} />
        </label>
      </div>
      <p className="ayuda">Usá al menos 8 caracteres y evitá contraseñas comunes o solo numéricas.
        {inicial && " Dejá ambos campos vacíos para conservar la contraseña actual."}</p>
      <div className="usuario-opciones">
        <label><input type="checkbox" checked={activo} onChange={e => setActivo(e.target.checked)} />Cuenta activa</label>
        <label><input type="checkbox" checked={personal} onChange={e => setPersonal(e.target.checked)} />Acceso a Administración</label>
      </div>
      <p className="ayuda">Administración habilita el panel y la configuración avanzada según los permisos de esta cuenta. Los editores de programas pueden trabajar desde la cartelera.</p>
      <h3>Roles</h3>
      {!datos.roles.length && <p>Todavía no hay roles. Podés crearlos desde «Roles y permisos».</p>}
      <div className="usuario-opciones">
        {datos.roles.map(r => <label key={r.id}>
          <input type="checkbox" checked={roles.includes(r.id)}
            onChange={e => setRoles(e.target.checked ? [...roles, r.id] : roles.filter(id => id !== r.id))} />
          <span>{r.nombre}{!!r.adicionales.length && <small>Incluye permisos avanzados</small>}</span>
        </label>)}
      </div>
      <ResumenUsuario datos={datos} vistaPrevia={!inicial || cambios} cuenta={{
        activo, personal, persona, roles, superusuario: false, directos: inicial?.directos ?? [],
      }} />
      {!!inicial?.directos.length && <details>
        <summary>Permisos individuales ({inicial.directos.length})</summary>
        <p>Se conservan aunque quites los roles. Para cambiarlos, abrí la <a href={`/admin/auth/user/${inicial.id}/change/`}>configuración avanzada de esta cuenta</a>.</p>
        <ul>{inicial.directos.map(p => <li key={p}>{etiquetaPermiso(datos, p)}</li>)}</ul>
      </details>}
      {error && <p role="alert" className="aviso error" tabIndex={-1} ref={aviso}>{error}</p>}
      <div className="usuario-botones">
        <button type="button" className="boton secundario" onClick={() => {
          if (!cambios || window.confirm("¿Descartar los cambios del usuario?")) cerrar(inicial?.id ?? null);
        }}>Cancelar</button>
        <button type="submit" className="boton" disabled={!cambios}>{ocupado ? "Guardando…" : "Guardar usuario"}</button>
      </div>
    </fieldset>
  </form>;
}
