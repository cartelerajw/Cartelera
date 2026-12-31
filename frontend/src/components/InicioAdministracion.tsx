import { useState } from "react";
import type { Permisos } from "../lib/cartelera";
import { accesosLugar } from "../lib/lugares";
import type { Tarea } from "./Panel";
import { imagenes } from "./Portada";
import { EditorLimites } from "./EditorLimites";
import { ResumenPendientes } from "./ResumenPendientes";
import type { Pendiente } from "../lib/pendientes";

const programas = [
  { seccion: "entre-semana", tarea: "reuniones", titulo: "Vida y Ministerio", detalle: "Partes y participantes", claves: "entre semana" },
  { seccion: "reunion-publica", tarea: "reuniones", titulo: "Reunión Pública", detalle: "Discurso y Atalaya", claves: "domingo fin de semana orador cantico" },
  { seccion: "predicacion", tarea: "salidas", titulo: "Predicación", detalle: "Salidas y conductores", claves: "horarios territorios" },
  { seccion: "limpieza", tarea: "limpieza", titulo: "Limpieza", detalle: "Turnos por grupo", claves: "rotacion semanal" },
] as const;

const grupos = [
  {
    titulo: "Congregación",
    icono: "M15 21v-2a6 6 0 0 0-12 0v2 M9 3a4 4 0 1 0 0 8 4 4 0 1 0 0-8 M16 4a4 4 0 0 1 0 7 M17 14q5 1 5 7",
    ids: ["personas", "usuarios", "roles", "historial", "congregaciones", "nombramientos", "grupos", "integrantes", "precursores", "anuncios", "traslados"],
  },
  {
    titulo: "Asignaciones",
    icono: "M8 5H5v16h14V5h-3 M8 3h8v4H8z M8 14l3 3 5-6",
    ids: ["apoyos", "agasajo", "responsabilidades", "habilitados", "requisitos-puestos"],
  },
  {
    titulo: "Predicación y mapa",
    icono: "M2 6l7-3 6 3 7-3v15l-7 3-6-3-7 3z M9 3v15 M15 6v15",
    ids: ["exhibidores", "lugares-predicacion", "lugares-exhibidores", "editar-mapa", "campanias", "trabajos", "restricciones"],
  },
];

const claves: Record<string, string> = {
  personas: "fichas nombres publicadores roles miembros hermanos contactos exhibidores",
  usuarios: "crear editar cuentas accesos contraseña clave vincular persona permisos roles",
  roles: "crear editar matriz accesos autorizaciones permisos por rol grupos usuarios",
  historial: "auditoría usuario modificaciones permisos registro actividad",
  congregaciones: "directorio procedencia participantes externos",
  nombramientos: "roles cargos ancianos siervos ministeriales",
  integrantes: "cambiar grupo miembros",
  apoyos: "microfonos plataforma entrada auditorio sonido",
  agasajo: "turnos grupos rotacion",
  anuncios: "avisos publicar pdf documentos borradores",
  habilitados: "quienes pueden conducir auxiliares conductores permisos",
  "requisitos-puestos": "roles ancianos siervos nombramientos",
  "lugares-predicacion": "encuentro esquinas calles cruces domicilios salidas compartidos por clasificar",
  "lugares-exhibidores": "encuentro puntos ubicaciones turnos compartidos por clasificar",
  exhibidores: "predicacion publica horarios participantes ubicaciones",
  "editar-mapa": "territorios manzanas limites vertices puntos simplificar cambiar trasladar",
  territorios: "manzanas limites trasladar editar mapa",
  trabajos: "historial exportar descargar csv excel manzanas",
  restricciones: "visitas",
  avanzada: "cuentas permisos usuarios geometria",
};

function normalizar(texto: string) {
  return texto.normalize("NFD").replace(/[\u0300-\u036f]/g, "").toLowerCase().trim();
}

type Acceso = { id: string; titulo: string } & ({ tarea: Tarea } | { href: string } | { editorMapa: true });

export function InicioAdministracion({ tareas, permisos, abrirTarea, onGuardado, abrirPendiente, activo }: {
  tareas: Tarea[];
  activo: boolean;
  abrirPendiente: (fila: Pendiente) => void;
  permisos?: Permisos | null;
  abrirTarea: (tarea: Tarea) => void;
  onGuardado?: () => void;
}) {
  const [busqueda, setBusqueda] = useState("");
  const consulta = normalizar(busqueda);
  const palabras = consulta.split(/\s+/);
  function coincide(texto: string) {
    const contenido = normalizar(texto);
    return palabras.every(palabra => contenido.includes(palabra));
  }

  const palabrasCSV = "importar csv excel xlsx planilla plantilla carga masiva";
  const editores = programas.filter(({ seccion, tarea, titulo, detalle, claves }) =>
    (permisos?.edicion?.[tarea] || permisos?.creacion?.[tarea]) &&
    coincide(`${titulo} ${detalle} ${claves} preparar editar programa borradores ` +
      (seccion === "entre-semana" && permisos.creacion?.reuniones ? "importar guia de actividades pdf semanas carga masiva " : "") +
      (tarea !== "limpieza" && permisos?.administracion && permisos.creacion?.[tarea] ? palabrasCSV : "")),
  );
  const accesos: Acceso[] = tareas.flatMap<Acceso>(tarea => {
    if (tarea.id !== "lugares") return [{ id: tarea.id, titulo: tarea.titulo, tarea }];
    const { visibles, usos } = accesosLugar(tarea);
    return visibles.map(([uso, nombre]) => ({
      id: `lugares-${uso}`, titulo: `Lugares de ${nombre}`,
      tarea: { ...tarea, ...usos[uso], usoInicial: uso },
    }));
  });
  if (permisos?.accesos) accesos.push(
    { id: "usuarios", titulo: "Usuarios", href: "/panel/?accesos=usuarios" },
    { id: "roles", titulo: "Roles y permisos", href: "/panel/?accesos=roles" },
    { id: "historial", titulo: "Historial de cambios", href: "/panel/?historial=cambios" },
  );
  if (permisos?.traslados) accesos.push({ id: "traslados", titulo: "Traslados de personas", href: "/admin/traslados/" });
  if (permisos?.edicion?.territorios && permisos.edicion.manzanas) {
    accesos.push({ id: "editar-mapa", titulo: "Editar mapa", editorMapa: true });
  }

  const visibles = accesos.filter(a => {
    const opciones = [a.titulo, claves[a.id], "ver consultar"];
    if ("tarea" in a) {
      if (a.tarea.crear) opciones.push("crear agregar");
      if (a.id === "exhibidores" && a.tarea.crear && permisos?.administracion) opciones.push(palabrasCSV);
      if (a.tarea.editar) opciones.push("editar modificar cambiar");
    }
    return coincide(opciones.join(" "));
  });
  const secciones = grupos.map(grupo => ({
    ...grupo,
    opciones: grupo.ids.flatMap(id => visibles.filter(a =>
      a.id === id && (!("tarea" in a) || a.tarea.crear || a.tarea.editar),
    )),
  })).filter(grupo => grupo.opciones.length);
  const adicionales = visibles.filter(a => !secciones.some(g => g.opciones.includes(a)));
  const avanzada = coincide(`Configuración avanzada ${claves.avanzada}`);
  const mostrarPendientes = permisos?.administracion && coincide(
    "resumen pendientes borradores puestos sin cubrir vacantes avisos por avisar contactos por revisar " +
      "necesitan reemplazos por confirmar confirmaciones respuestas de participación asignaciones próximas 48 horas",
  );
  const total = visibles.length + editores.length + Number(avanzada) + Number(!!mostrarPendientes);

  function fila(a: Acceso) {
    const contenido = (
      <>
        <span>{a.titulo}</span>
        {"tarea" in a && !a.tarea.crear && !a.tarea.editar && <small>Solo lectura</small>}
        <span aria-hidden="true" className="flecha-tarea">›</span>
      </>
    );
    if ("editorMapa" in a) return <EditorLimites key={a.id} onGuardado={onGuardado}>{contenido}</EditorLimites>;
    return "href" in a ? (
      <a className="acceso-tarea" key={a.id} href={a.href}>{contenido}</a>
    ) : (
      <button type="button" className="acceso-tarea" key={a.id} id={`acceso-panel-${a.id}`}
        aria-label={a.titulo} onClick={() => abrirTarea(a.tarea)}>{contenido}</button>
    );
  }
  const otras = (
    <nav className="otras-tareas" aria-label="Herramientas adicionales">
      {adicionales.map(fila)}
    </nav>
  );

  return (
    <div className="inicio-administracion">
      <a href="/#inicio">← Volver a la cartelera</a>
      <div className="cabecera-administracion">
        <h1>Administración</h1>
        <label className="buscar-tarea">
          <svg aria-hidden="true" viewBox="0 0 24 24"><circle cx="10" cy="10" r="7" /><path d="m15 15 6 6" /></svg>
          <input id="buscar-tarea" type="search" aria-label="Buscar una tarea" placeholder="Buscar una tarea…"
            value={busqueda} onChange={e => setBusqueda(e.target.value)} />
        </label>
      </div>
      <div role="status">
        {consulta && (total ? `${total} ${total === 1 ? "resultado" : "resultados"}` :
          "No se encontraron tareas. Probá con otra palabra.")}
      </div>
      {mostrarPendientes && <ResumenPendientes activo={activo} permisos={permisos} abrir={abrirPendiente} />}
      {editores.length > 0 && (
        <nav aria-labelledby="editores-cartelera">
          <h2 id="editores-cartelera">Preparar programas</h2>
          <div className="accesos-programas">
            {editores.map(({ seccion, titulo, detalle }) => (
              <a key={seccion} href={`/#${seccion}`} aria-label={titulo}>
                <img src={imagenes[seccion]} alt="" />
                <span><strong>{titulo}</strong><small>{detalle}</small></span>
                <span aria-hidden="true">→</span>
              </a>
            ))}
          </div>
        </nav>
      )}
      {secciones.length > 0 && (
        <nav className="grupos-tareas" aria-label="Tareas de edición">
          {secciones.map(({ titulo, icono, opciones }) => (
            <section key={titulo}>
              <h2><svg aria-hidden="true" viewBox="0 0 24 24"><path d={icono} /></svg>{titulo}</h2>
              {opciones.map(fila)}
            </section>
          ))}
        </nav>
      )}
      {adicionales.length > 0 && (consulta ? (
        <section><h2>Más herramientas</h2>{otras}</section>
      ) : (
        <details>
          <summary>Más herramientas</summary>
          {otras}
        </details>
      ))}
      {!consulta && !accesos.length && !editores.length && (
        <p className="aviso">Tu cuenta no tiene tareas asignadas en este panel.</p>
      )}
      {avanzada && <p className="ayuda"><a href="/admin/">Configuración avanzada</a> · Cuentas, permisos y geometrías avanzadas.</p>}
    </div>
  );
}
