import { useEffect, useRef, useState } from "react";
import type { CambioRol, DatosAcceso, FilaAcceso, RolAcceso } from "../lib/accesos";
import "./RolesAcceso.css";

type Props = {
  datos: DatosAcceso;
  guardar: (rol: CambioRol) => Promise<number>;
  ocupado: boolean;
  alModificar: (hayCambios: boolean) => void;
};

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
  const [edicion, setEdicion] = useState<RolAcceso | "nuevo" | null>(null);
  const [mensaje, setMensaje] = useState("");
  const volverA = useRef<number | "nuevo" | null>(null);
  useEffect(() => {
    if (!edicion && volverA.current !== null) {
      document.getElementById(`roles-abrir-${volverA.current}`)?.focus();
      volverA.current = null;
    }
  }, [edicion]);

  if (edicion) return (
    <EditorRol {...props} inicial={edicion === "nuevo" ? null : edicion}
      cerrar={(id, guardado) => {
        props.alModificar(false);
        volverA.current = id ?? "nuevo";
        setMensaje(guardado ?? "");
        setEdicion(null);
      }} />
  );

  return <section className="roles-directorio" aria-labelledby="roles-titulo">
    <div className="roles-cabecera">
      <h2 id="roles-titulo">Roles</h2>
      <button type="button" className="boton" id="roles-abrir-nuevo"
        disabled={props.ocupado} onClick={() => setEdicion("nuevo")}>Crear rol</button>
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
            <button type="button" className="enlace-boton" id={`roles-abrir-${rol.id}`}
              aria-label={`Editar rol ${rol.nombre}`} disabled={props.ocupado}
              onClick={() => setEdicion(rol)}>Editar</button>
          </li>;
        })}
      </ul>}
  </section>;
}

function EditorRol({ datos, guardar, ocupado, alModificar, inicial, cerrar }: Props & {
  inicial: RolAcceso | null;
  cerrar: (id: number | null, guardado?: string) => void;
}) {
  const [nombre, setNombre] = useState(inicial?.nombre ?? "");
  const [permisos, setPermisos] = useState(() => new Set(inicial?.permisos));
  const [error, setError] = useState("");
  const aviso = useRef<HTMLParagraphElement>(null);
  const anteriores = inicial?.permisos ?? [];
  const cambios = nombre !== (inicial?.nombre ?? "") || permisos.size !== anteriores.length ||
    anteriores.some(codigo => !permisos.has(codigo));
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
    if (ocupado || !cambios) return;
    if (!nombre.trim()) {
      setError("Escribí un nombre para el rol.");
      return;
    }
    const eliminaciones = datos.matriz.filter(({ acciones: { eliminar } }) =>
      eliminar && permisos.has(eliminar) && !anteriores.includes(eliminar));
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
        <h2 id="roles-editor-titulo">{inicial ? `Editar rol «${inicial.nombre}»` : "Crear rol"}</h2>
        {!!inicial?.usuarios && <span>Los cambios se aplicarán a {usuarios(inicial.usuarios)}.</span>}
      </div>
      <label className="roles-nombre">Nombre del rol
        <input required autoFocus maxLength={150} value={nombre}
          onChange={e => { setError(""); setNombre(e.target.value); }} />
      </label>
      {!!inicial?.adicionales.length && <details className="roles-adicionales">
        <summary>Permisos de configuración avanzada ({inicial.adicionales.length})</summary>
        <p>Estos permisos se conservan al guardar. Podés modificarlos desde <a href="/admin/auth/group/" target="_blank" rel="noreferrer">Configuración avanzada</a>.</p>
        <ul>{inicial.adicionales.map(codigo => <li key={codigo}>{codigo}</li>)}</ul>
      </details>}
      <h3>Matriz de permisos</h3>
      <p className="ayuda">Para publicar se necesitan también los permisos de creación o edición correspondientes. Concedé «Eliminar» solo a quienes deban borrar registros.</p>
      <details className="roles-ayuda">
        <summary>Permisos necesarios para preparar programas</summary>
        <p>Los editores necesitan ver las personas que pueden asignar. Para reuniones también necesitan ver, crear y editar las partes, las asignaciones y los apoyos. Para salidas necesitan ver los lugares de Predicación y los territorios, y editar salidas. Para turnos necesitan ver los lugares de Exhibidores.</p>
        <p>Estos permisos pueden provenir de distintos roles. Revisá cada casilla antes de guardar.</p>
      </details>
      {porArea(datos.matriz).map(([area, filas]) => (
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
      {datos.especiales.length > 0 && <>
        <h3>Permisos especiales</h3>
        <div className="roles-especiales">
          {datos.especiales.map(({ codigo, nombre, area }) => (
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
        <span role="status">{ocupado ? "Guardando…" :
          permisos.size === 1 ? "1 permiso seleccionado" : `${permisos.size} permisos seleccionados`}</span>
        <button type="button" className="boton secundario"
          onClick={() => {
            if (!cambios || window.confirm("¿Descartar los cambios del rol?")) cerrar(inicial?.id ?? null);
          }}>Cancelar</button>
        <button type="submit" className="boton" disabled={!cambios}>Guardar rol</button>
      </div>
    </fieldset>
  </form>;
}
