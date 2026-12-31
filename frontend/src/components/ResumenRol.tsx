import { useMemo } from "react";
import type { DatosAcceso, RolAcceso, UsuarioAcceso } from "../lib/accesos";
import { etiquetaPermiso, impactoRol } from "../lib/resumenAccesos";

type Props = { datos: DatosAcceso; rol: RolAcceso; fichas: Map<number, string> };

function Cuenta({ usuario, fichas }: { usuario: UsuarioAcceso; fichas: Props["fichas"] }) {
  const persona = usuario.persona !== null && fichas.get(usuario.persona);
  return <>
    <strong>{usuario.usuario}</strong> · {persona || "Sin ficha vinculada"}
    {!usuario.activo && " · Cuenta inactiva"}
    {usuario.superusuario && " · Superusuario"}
  </>;
}

export function UsuariosDelRol({ datos, rol, fichas }: Props) {
  const miembros = datos.usuarios.filter(u => u.roles.includes(rol.id));
  if (!miembros.length) return <p className="ayuda">Este rol todavía no tiene usuarios.</p>;
  return <details className="roles-miembros">
    <summary>Usuarios con este rol ({miembros.length})</summary>
    <ul>
      {miembros.map(u => <li key={u.id}><Cuenta usuario={u} fichas={fichas} /></li>)}
    </ul>
  </details>;
}

export function CambiosDelRol({ datos, rol, permisos, fichas }: Props & { permisos: Set<string> }) {
  const agregados = Array.from(permisos).filter(p => !rol.permisos.includes(p));
  const quitados = rol.permisos.filter(p => !permisos.has(p));
  const afectados = useMemo(() => impactoRol(datos, rol, permisos)
    .filter(c => c.gana.length || c.pierde.length), [datos, rol, permisos]);
  const resumen = [
    agregados.length && (agregados.length === 1 ? "1 agregado" : `${agregados.length} agregados`),
    quitados.length && (quitados.length === 1 ? "1 quitado" : `${quitados.length} quitados`),
  ].filter(Boolean).join(" · ");

  return <details className="roles-cambios">
    <summary><span role="status">Revisar permisos · {resumen}</span></summary>
    <div className="roles-cambios-detalle" tabIndex={0} role="region" aria-label="Cambios del rol">
      {!!agregados.length && <>
        <strong>Permisos que se agregan al rol</strong>
        <ul>{agregados.map(p => <li key={p}>{etiquetaPermiso(datos, p)}</li>)}</ul>
      </>}
      {!!quitados.length && <>
        <strong>Permisos que se quitan del rol</strong>
        <ul>{quitados.map(p => <li key={p}>{etiquetaPermiso(datos, p)}</li>)}</ul>
      </>}
      {rol.usuarios > 0 && <>
        <strong>Cambios en la edición de programas</strong>
        {!afectados.length ? <p className="ayuda">Los usuarios de este rol mantienen sus acciones en los editores de programas.</p> :
          <ul>{afectados.map(({ usuario, gana, pierde }) => (
            <li key={usuario.id}>
              <Cuenta usuario={usuario} fichas={fichas} />
              {!!gana.length && <div>Se habilita · {gana.join(", ")}</div>}
              {!!pierde.length && <div>Se deshabilita · {pierde.join(", ")}</div>}
            </li>
          ))}</ul>}
        <small>Se tienen en cuenta los demás roles y los permisos individuales de cada usuario.</small>
      </>}
    </div>
  </details>;
}
