import type { DatosAcceso, UsuarioAcceso } from "../lib/accesos";
import { accionesPrograma, etiquetaPermiso, origenesPermisos, resumenProgramas, type CuentaResumen } from "../lib/resumenAccesos";

type Cuenta = CuentaResumen & Pick<UsuarioAcceso, "personal" | "persona">;

export function ResumenUsuario({ datos, cuenta, vistaPrevia = false }: {
  datos: DatosAcceso;
  cuenta: Cuenta;
  vistaPrevia?: boolean;
}) {
  const origenes = origenesPermisos(datos, cuenta);
  const programas = resumenProgramas(datos, cuenta, origenes);
  const disponibles = programas.filter(p => p.crear || p.editar);
  const revisar = programas.filter(p => p.faltantes.length || p.soloPublicar || p.soloRetirar);
  return (
    <section className="resumen-usuario" aria-label="Qué puede hacer">
      <div className="resumen-encabezado">
        <strong>Qué puede hacer</strong>
        {vistaPrevia && <small>Vista previa · Sin guardar</small>}
      </div>
      {!cuenta.activo ? <p role="status">Cuenta inactiva. No puede iniciar sesión.</p> : <>
        <p>{cuenta.persona ? "Puede consultar Mi ficha." : "Sin ficha vinculada."}
          {cuenta.personal && (cuenta.superusuario
            ? " Puede administrar usuarios y roles."
            : " Puede entrar a Administración con sus permisos.")}
        </p>
        <div aria-live="polite" aria-atomic="true">
          {!disponibles.length
            ? <p>No puede preparar programas desde la cartelera.</p>
            : <dl className="acciones-programas">
              {disponibles.map(p => (
                <div key={p.id}><dt>{p.nombre}</dt><dd>{accionesPrograma(p).join(" · ")}</dd></div>
              ))}
            </dl>}
        </div>
        {revisar.map(p => (
          <details key={p.id} className="acceso-incompleto">
            <summary>{p.nombre} · Faltan permisos</summary>
            {p.soloPublicar && <p>Para publicar necesita poder crear o editar el programa.</p>}
            {p.soloRetirar && <p>Para retirar un programa publicado necesita poder editarlo.</p>}
            {!!p.faltantes.length && <>
              <p>Revisá estos permisos en «Roles y permisos».</p>
              {p.faltantes.map(codigo => <div key={codigo}>{etiquetaPermiso(datos, codigo)}</div>)}
            </>}
          </details>
        ))}
      </>}
      {!cuenta.superusuario && origenes.size > 0 && (
        <details>
          <summary>Permisos asignados y su origen ({origenes.size})</summary>
          <p>Se suman los roles y los permisos individuales. Algunas tareas necesitan varios permisos.</p>
          <dl className="origen-permisos">
            {Array.from(origenes, ([codigo, vias]) => ({ codigo, nombre: etiquetaPermiso(datos, codigo), vias }))
              .sort((a, b) => a.nombre.localeCompare(b.nombre, "es"))
              .map(({ codigo, nombre, vias }) => (
                <div key={codigo}><dt>{nombre}</dt><dd>{vias.join(" · ")}</dd></div>
              ))}
          </dl>
        </details>
      )}
    </section>
  );
}
