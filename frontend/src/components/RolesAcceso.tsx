import { useEffect, useMemo, useRef, useState } from "react";
import { MAX_NOMBRE_ROL, nombreCopiaRol, type CambioRol, type DatosAcceso, type FilaAcceso, type RolAcceso } from "../lib/accesos";
import { UsuariosDelRol, CambiosDelRol } from "./ResumenRol";
import { filtrarPermisos } from "../lib/resumenAccesos";
import "./RolesAcceso.css";

type Props = {
  datos: DatosAcceso;
  guardar: (rol: CambioRol) => Promise<number>;
  ocupado: boolean;
  alModificar: (hayCambios: boolean) => void;
};

type Edicion = { tipo: "nuevo" } | { tipo: "editar" | "duplicar"; rol: RolAcceso };

const acciones = [
  ["ver", "Ver"], ["crear", "Crear"], ["editar", "Editar"],
  ["publicar", "Publicar"], ["eliminar", "Eliminar"],
] as const;

function usuarios(n: number) {
  return n === 1 ? "1 usuario" : `${n} usuarios`;
}

function porArea(filas: FilaAcceso[]) {
  const areas = new Map<string, FilaAcceso[]>();
  for (const fila of filas) {
    if (!areas.has(fila.area)) areas.set(fila.area, []);
    areas.get(fila.area)!.push(fila);
  }
  return Array.from(areas);
}

export function RolesAcceso(props: Props) {
  const [edicion, setEdicion] = useState<Edicion | null>(null);
  const [mensaje, setMensaje] = useState("");
  const volverA = useRef<string | null>(null);
  useEffect(() => {
    if (!edicion && volverA.current !== null) {
      document.getElementById(volverA.current)?.focus();
      volverA.current = null;
    }
  }, [edicion]);

  if (edicion) return (
    <EditorRol {...props} edicion={edicion}
      cerrar={(id, guardado) => {
        props.alModificar(false);
        volverA.current = !id && edicion.tipo === "duplicar"
          ? `roles-duplicar-${edicion.rol.id}` : `roles-abrir-${id ?? "nuevo"}`;
        setMensaje(guardado ?? "");
        setEdicion(null);
      }} />
  );

  return <section className="roles-directorio" aria-labelledby="roles-titulo">
    <div className="roles-cabecera">
      <h2 id="roles-titulo">Roles</h2>
      <button type="button" className="boton" id="roles-abrir-nuevo"
        disabled={props.ocupado} onClick={() => setEdicion({ tipo: "nuevo" })}>Crear rol</button>
    </div>
    <p className="ayuda">Cada usuario reúne los permisos de todos sus roles y los que tenga asignados individualmente.</p>
    {mensaje && <p className="aviso" role="status">{mensaje}</p>}
    {!props.datos.roles.length ? <p>Todavía no hay roles. Creá uno para asignárselo a tus usuarios.</p> :
      <ul className="roles-lista">
        {props.datos.roles.map(rol => {
          const total = rol.permisos.length + rol.adicionales.length;
          return <li key={rol.id}>
            <strong>{rol.nombre}</strong>
            <span>{usuarios(rol.usuarios)}</span>
            <span>{total === 1 ? "1 permiso" : `${total} permisos`}</span>
            <div className="roles-acciones">
              <button type="button" className="enlace-boton" id={`roles-abrir-${rol.id}`}
                aria-label={`Editar rol ${rol.nombre}`} disabled={props.ocupado}
                onClick={() => setEdicion({ tipo: "editar", rol })}>Editar</button>
              <button type="button" className="enlace-boton" id={`roles-duplicar-${rol.id}`}
                aria-label={`Duplicar rol ${rol.nombre}`} disabled={props.ocupado}
                onClick={() => setEdicion({ tipo: "duplicar", rol })}>Duplicar</button>
            </div>
          </li>;
        })}
      </ul>}
  </section>;
}

function EditorRol({ datos, guardar, ocupado, alModificar, edicion, cerrar }: Props & {
  edicion: Edicion;
  cerrar: (id: number | null, guardado?: string) => void;
}) {
  // Solo la edición conserva el ID y la versión. Duplicar usa el alta normal.
  const inicial = edicion.tipo === "editar" ? edicion.rol : null;
  const copiaDe = edicion.tipo === "duplicar" ? edicion.rol : null;
  const base = inicial ?? copiaDe;
  const [nombreInicial] = useState(() => copiaDe ? nombreCopiaRol(copiaDe.nombre, datos.roles) : inicial?.nombre ?? "");
  const [nombre, setNombre] = useState(nombreInicial);
  const [permisos, setPermisos] = useState(() => new Set(base?.permisos));
  const [busqueda, setBusqueda] = useState("");
  const [soloMarcados, setSoloMarcados] = useState(false);
  const visibles = filtrarPermisos(datos, busqueda, soloMarcados ? permisos : null);
  const campoNombre = useRef<HTMLInputElement>(null);
  const [error, setError] = useState("");
  const aviso = useRef<HTMLParagraphElement>(null);
  const originales = base?.permisos ?? [];
  const cambioPermisos = permisos.size !== originales.length ||
    originales.some(codigo => !permisos.has(codigo));
  const cambios = nombre !== nombreInicial || cambioPermisos;
  const fichas = useMemo(() => new Map(datos.personas.map(p => [p.id, p.nombre])), [datos.personas]);
  const repetido = copiaDe && datos.roles.some(r => r.nombre.toLowerCase() === nombre.trim().toLowerCase());
  const puedeGuardar = copiaDe ? !!nombre.trim() && !repetido : cambios;
  useEffect(() => { if (copiaDe) campoNombre.current?.select(); }, [copiaDe]);
  useEffect(() => { alModificar(cambios); }, [cambios, alModificar]);
  useEffect(() => { if (error) aviso.current?.focus(); }, [error]);

  function marcar(codigo: string, activo: boolean, fila?: FilaAcceso) {
    setError("");
    const nuevos = new Set(permisos);
    if (activo) nuevos.add(codigo);
    else nuevos.delete(codigo);
    const lectura = fila?.acciones.ver;
    if (fila && lectura?.startsWith("predicacion.view_lugar_")) {
      if (activo) nuevos.add(lectura);
      else if (codigo === lectura) Object.values(fila.acciones).forEach(permiso => nuevos.delete(permiso));
    }
    setPermisos(nuevos);
  }

  async function enviar() {
    if (ocupado || !puedeGuardar) return;
    if (!nombre.trim()) {
      setError("Escribí un nombre para el rol.");
      return;
    }
    const eliminaciones = datos.matriz.filter(({ acciones: { eliminar } }) =>
      eliminar && permisos.has(eliminar) && !inicial?.permisos.includes(eliminar));
    if (eliminaciones.length && !window.confirm(
      `El rol «${nombre.trim()}» podrá eliminar registros de ${eliminaciones.map(f => f.nombre).join(", ")}. ¿Querés darle ese permiso?`
    )) return;
    setError("");
    try {
      const id = await guardar({
        id: inicial?.id ?? null, nombre: nombre.trim(),
        permisos: Array.from(permisos), version: inicial?.version ?? "",
      });
      cerrar(id, `Se ${inicial ? "guardó" : "creó"} el rol «${nombre.trim()}».`);
    } catch (e) {
      setError(e instanceof Error ? e.message : "No se pudo guardar el rol.");
    }
  }

  return <form className="roles-editor" aria-labelledby="roles-editor-titulo"
    onSubmit={e => { e.preventDefault(); void enviar(); }}>
    <fieldset disabled={ocupado}>
      <div className="roles-cabecera">
        <h2 id="roles-editor-titulo">{copiaDe ? `Duplicar rol «${copiaDe.nombre}»` :
          inicial ? `Editar rol «${inicial.nombre}»` : "Crear rol"}</h2>
      </div>
      {inicial && <UsuariosDelRol datos={datos} rol={inicial} fichas={fichas} />}
      {copiaDe && <p className="ayuda">Revisá el nombre y los permisos. El nuevo rol se creará sin usuarios y el original quedará igual.</p>}
      <label className="roles-nombre">Nombre del rol
        <input required autoFocus ref={campoNombre} maxLength={MAX_NOMBRE_ROL} value={nombre}
          aria-invalid={!!repetido} aria-describedby={repetido ? "rol-nombre-error" : undefined}
          onChange={e => { setError(""); setNombre(e.target.value); }} />
      </label>
      {repetido && <p className="error" id="rol-nombre-error" role="alert">Ya existe un rol con ese nombre. Elegí otro.</p>}
      {!!base?.adicionales.length && <details className="roles-adicionales">
        <summary>{copiaDe ? "Permisos avanzados que no se copiarán" : "Permisos de configuración avanzada"} ({base.adicionales.length})</summary>
        <p>{inicial && "Estos permisos se conservan al guardar. "}Podés modificarlos desde <a href="/admin/auth/group/" target="_blank" rel="noreferrer">Configuración avanzada</a>.</p>
        <ul>{base.adicionales.map(codigo => <li key={codigo}>{codigo}</li>)}</ul>
      </details>}
      <h3>Matriz de permisos</h3>
      <p className="ayuda">Para publicar se necesitan también los permisos de creación o edición correspondientes. Concedé «Eliminar» solo a quienes deban borrar registros.</p>
      <details className="roles-ayuda">
        <summary>Permisos necesarios para preparar programas</summary>
        <p>Los editores necesitan ver las personas que pueden asignar. Para reuniones también necesitan ver, crear y editar las partes, las asignaciones y los apoyos. Para salidas necesitan ver los lugares de Predicación y los territorios, y editar salidas. Para turnos necesitan ver los lugares de Exhibidores.</p>
        <p>Estos permisos pueden provenir de distintos roles. Revisá cada casilla antes de guardar.</p>
      </details>
      <div className="roles-filtros">
        <input type="search" aria-label="Buscar permiso" placeholder="Buscar permiso, tarea o área…"
          value={busqueda} onChange={e => setBusqueda(e.target.value)}
          onKeyDown={e => { if (e.key === "Enter") e.preventDefault(); }} />
        <label><input type="checkbox" checked={soloMarcados} onChange={e => setSoloMarcados(e.target.checked)} />
          Solo filas con permisos marcados</label>
        {(busqueda || soloMarcados) && <button type="button" className="enlace-boton"
          onClick={() => { setBusqueda(""); setSoloMarcados(false); }}>Limpiar filtros</button>}
      </div>
      {!visibles.matriz.length && !visibles.especiales.length &&
        <p role="status">No hay permisos que coincidan con estos filtros.</p>}
      {porArea(visibles.matriz).map(([area, filas]) => (
        <table key={area} className="roles-matriz" aria-label={area}>
          {filas.some(f => f.acciones.ver?.startsWith("predicacion.view_lugar_")) && (
            <caption className="ayuda">Para editar lugares compartidos, marcá «Editar» en ambas actividades. En las filas de lugares, quitar «Ver» desmarca la fila.</caption>
          )}
          <thead>
            <tr>
              <th scope="col">{area}</th>
              {acciones.map(([accion, titulo]) => <th key={accion} scope="col">{titulo}</th>)}
            </tr>
          </thead>
          <tbody>
            {filas.map(fila => <tr key={fila.nombre}>
              <th scope="row">{fila.nombre}</th>
              {acciones.map(([accion, titulo]) => {
                const codigo = fila.acciones[accion];
                return <td key={accion} className={codigo ? undefined : "roles-inaplicable"}>
                  {codigo ? <label>
                    <input type="checkbox" checked={permisos.has(codigo)}
                      aria-label={`${titulo} · ${fila.nombre}`}
                      onChange={e => marcar(codigo, e.target.checked, fila)} />
                    <span>{titulo}</span>
                  </label> : <span aria-label="No corresponde">—</span>}
                </td>;
              })}
            </tr>)}
          </tbody>
        </table>
      ))}
      {visibles.especiales.length > 0 && <>
        <h3>Permisos especiales</h3>
        <div className="roles-especiales">
          {visibles.especiales.map(({ codigo, nombre, area }) => (
            <label key={codigo}>
              <input type="checkbox" checked={permisos.has(codigo)}
                onChange={e => marcar(codigo, e.target.checked)} />
              <span><small>{area}</small>{nombre}</span>
            </label>
          ))}
        </div>
      </>}
      {error && <p className="aviso error" role="alert" ref={aviso} tabIndex={-1}>{error}</p>}
      <div className="roles-barra">
        {inicial && cambioPermisos ? (
          <CambiosDelRol datos={datos} rol={inicial} permisos={permisos} fichas={fichas} />
        ) : <span role="status">{ocupado ? "Guardando…" :
          permisos.size === 1 ? "1 permiso seleccionado" : `${permisos.size} permisos seleccionados`}</span>}
        <button type="button" className="boton secundario"
          onClick={() => {
            if (!cambios || window.confirm("¿Descartar los cambios del rol?")) cerrar(inicial?.id ?? null);
          }}>Cancelar</button>
        <button type="submit" className="boton" disabled={!puedeGuardar}>{copiaDe ? "Crear copia" :
          inicial && ocupado && cambioPermisos ? "Guardando…" : "Guardar rol"}</button>
      </div>
    </fieldset>
  </form>;
}
