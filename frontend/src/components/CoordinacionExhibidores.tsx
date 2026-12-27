import { useEffect, useRef, useState, type ReactNode } from "react";
import { fechaLegible, fechaLocal, type Registro } from "../lib/cartelera";
import { comprobarRespuestaEdicion, errorFormulario, leerTokenCsrf, mensajeErrorEdicion } from "../lib/api";
import { avisoLluvia, coinciden, faltantes, franja, mensaje, previstos, recordatorio,
  type Contacto, type Coordinacion, type FilaTurno, type PersonaTurno, type Seguimiento } from "../lib/exhibidores";

type Guardado = { guardar: (t: Seguimiento) => Promise<void>; guardando: boolean };
function Ventana({ titulo, cerrar, children, ocupada }: {
  titulo: string; cerrar: () => void; children: ReactNode; ocupada?: boolean;
}) {
  const ref = useRef<HTMLDialogElement>(null);
  useEffect(() => {
    const ventana = ref.current!;
    ventana.showModal();
    return () => ventana.close();
  }, []);
  return <dialog className="historial-asignaciones ex-dialogo no-imprimir" ref={ref} aria-labelledby="ex-titulo"
    onCancel={e => { e.preventDefault(); if (!ocupada) cerrar(); }}>
    <div className="ex-fila"><h2 id="ex-titulo">{titulo}</h2>
      <button className="boton secundario" disabled={ocupada} onClick={cerrar}>Cerrar</button></div>
    {children}
  </dialog>;
}

export function Compartir({ texto, telefono, whatsapp }: { texto: string; telefono?: string; whatsapp?: boolean }) {
  const [estado, set] = useState("");
  const numero = telefono?.replace(/\D/g, "");
  const internacional = numero?.match(/^09\d{7}$/) ? "598" + numero.slice(1) :
    numero && /^[1-9]\d{8,14}$/.test(numero) ? numero : "";
  return <>
    <button className="enlace-boton" onClick={async () => {
      try { await navigator.clipboard.writeText(texto); set("Copiado"); }
      catch { set("Seleccioná y copiá el texto manualmente."); }
    }}>Copiar</button>
    {whatsapp && <a target="_blank" rel="noopener noreferrer" href={"https://wa.me/" +
      internacional + "?text=" + encodeURIComponent(texto)}>
      {internacional ? "Abrir WhatsApp" : "Elegir contacto en WhatsApp"}</a>}
    {estado && <small role="status">{estado}</small>}
  </>;
}

export function Disponibilidad({ turnos, todos, cerrar }: { turnos: Registro[]; todos: Registro[]; cerrar: () => void }) {
  const lineas = new Set(turnos.flatMap(t => faltantes(t, todos).map(v =>
    [fechaLegible(t.fecha!), t.especial, t.lugar, franja({ ...t, ...v }), v.faltan + (v.faltan === 1 ? " lugar" : " lugares")].filter(Boolean).join(" · "))));
  const [texto, set] = useState(["¿Quién puede participar en estos turnos?", ...lineas].join("\n"));
  return <Ventana titulo="Disponibilidad" cerrar={cerrar}>
    {lineas.size ? <>
      <label>Mensaje para los turnos con lugares libres
        <textarea value={texto} rows={9} onChange={e => set(e.target.value)} /></label>
      <div className="acciones"><Compartir texto={texto} whatsapp /></div>
    </> : <p>Sin vacantes en la selección actual.</p>}
  </Ventana>;
}

export function Coordinar({ turno, detalle, personas, guardar, guardando, cerrar }: Guardado & {
  turno: Registro; detalle: Seguimiento; personas: PersonaTurno[]; cerrar: () => void;
}) {
  const [datos, set] = useState(detalle);
  const [error, fallar] = useState("");
  const actualizar = (f: FilaTurno, cambio: Partial<FilaTurno>) =>
    set({ ...datos, filas: datos.filas.map(v => v === f ? { ...f, ...cambio } : v) });
  const reset = { asistencia: null, avisado: false, avisado_lluvia: false };
  const cambioPublico = datos.lluvia !== detalle.lluvia || datos.filas.some((f, i) => previstos(f) !== previstos(detalle.filas[i]));
  return <Ventana titulo={turno.lugar || "Coordinar turno"} cerrar={cerrar} ocupada={guardando}>
    <p>{fechaLegible(turno.fecha!)} · {franja(turno)}</p>
    <fieldset disabled={guardando}>
      <label className="ex-check"><input type="checkbox" checked={datos.lluvia}
        onChange={e => set({ ...datos, lluvia: e.target.checked })} />Mostrar aviso de lluvia en este turno</label>
      {!datos.filas.length && <p>Usá Editar para agregar participantes al turno.</p>}
      {datos.filas.map(f => <div key={f.persona} className="ex-fila">
        <div><strong>{f.nombre}</strong>
          <label className="ex-check"><input type="checkbox" checked={f.ausente}
            onChange={e => actualizar(f, { ...reset, ausente: e.target.checked, sustituto: null })} />No va</label></div>
        {f.ausente && <label>Sustituto
          <select value={f.sustituto ?? ""} onChange={e => actualizar(f, { ...reset, sustituto: Number(e.target.value) || null })}>
            <option value="">Por asignar</option>
            {personas.filter(p => !datos.filas.some(v => v.persona === p.id || (v !== f && v.sustituto === p.id)))
              .map(p => <option key={p.id} value={p.id}>{p.nombre}</option>)}
          </select></label>}
        {turno.fecha! <= fechaLocal() && previstos(f) && <label>Asistencia{f.sustituto && " del sustituto"}
          <select value={String(f.asistencia)} onChange={e => actualizar(f, { asistencia: e.target.value === "null" ? null : e.target.value === "true" })}>
            <option value="null">Sin registrar</option><option value="true">Fue</option><option value="false">No fue</option>
          </select></label>}
      </div>)}
      <p className="ayuda">La asistencia es interna. Cambiar a quien va reinicia su asistencia y sus avisos.</p>
      {error && <p role="alert">{error}</p>}
      <button className="boton" onClick={async () => {
        try { await guardar(datos); } catch (e) { fallar(mensajeErrorEdicion(e)); }
      }}>{cambioPublico ? "Confirmar cambios en la cartelera pública" : "Guardar seguimiento"}</button>
    </fieldset>
  </Ventana>;
}

export function Avisos({ registros, todos, datos, agenda, guardar, guardando }: Guardado & {
  registros: Registro[]; todos: Registro[]; datos: Coordinacion; agenda?: Contacto[];
}) {
  const [lluvia, elegir] = useState(false);
  const [plantillas, editar] = useState({ avisado: recordatorio, avisado_lluvia: avisoLluvia });
  const [error, fallar] = useState("");
  const campo = lluvia ? "avisado_lluvia" : "avisado";
  const turnos = new Map(datos.turnos.map(t => [t.id, t]));
  const personas = new Map(datos.personas.map(p => [p.id, p.nombre]));
  const contactos = new Map(agenda?.map(p => [p.id, p]));
  const avisos = registros.flatMap(t => {
    const detalle = turnos.get(t.id);
    if (!detalle || (lluvia && !detalle.lluvia)) return [];
    const grupo = new Set(todos.filter(o => coinciden(t, o)).flatMap(o =>
      turnos.get(o.id)?.filas.map(previstos) ?? []));
    return detalle.filas.flatMap(f => {
      const id = previstos(f);
      if (!id) return [];
      const p = contactos.get(id);
      const destino = p?.avisar_a ? contactos.get(p.avisar_a) : p;
      const nombre = personas.get(id) ?? f.nombre;
      const texto = mensaje(plantillas[campo], { nombre, punto: t.lugar ?? "", fecha: fechaLegible(t.fecha!),
        horario: franja(t), companeros: [...grupo].filter(n => n && n !== id).map(n => personas.get(n!)).filter(Boolean).join(", ") || "por confirmar" }, p?.trato ?? "");
      return [{ t, detalle, f, destino, nombre, texto }];
    });
  });
  return <section className="programa no-imprimir">
    <div className="acciones">
      <button className={"boton" + (lluvia ? " secundario" : "")} aria-pressed={!lluvia} onClick={() => elegir(false)}>Recordatorio</button>
      <button className={"boton" + (!lluvia ? " secundario" : "")} aria-pressed={lluvia} onClick={() => elegir(true)}>Aviso de lluvia</button>
      <strong>{avisos.filter(a => a.f[campo]).length} de {avisos.length} avisados</strong>
      {guardando && <span role="status">Guardando…</span>}
    </div>
    <label>Mensaje para esta tanda<textarea rows={3} value={plantillas[campo]}
      onChange={e => editar({ ...plantillas, [campo]: e.target.value })} /></label>
    <p className="ayuda">{"Usá {nombre}, {fecha}, {horario}, {punto}, {companeros} o {hermanito|hermanita}. Revisá el destinatario y enviá el mensaje en WhatsApp antes de marcarlo."}</p>
    {lluvia && <p>Solo aparecen turnos con aviso de lluvia activado en Coordinar.</p>}
    {error && <p role="alert">{error}</p>}
    {avisos.map(({ t, detalle, f, destino, nombre, texto }) => <div className="ex-fila" key={t.id + "/" + f.persona}>
      <div><strong>{nombre}</strong> · {t.lugar} · {fechaLegible(t.fecha!)} · {franja(t)}
        {destino && destino.id !== previstos(f) && <strong> · Avisar a través de {destino.nombre}</strong>}
        <p className="texto-multilinea">{texto}</p>
        <div className="acciones"><Compartir texto={texto} telefono={destino?.telefono} whatsapp /></div>
      </div>
      <label className="ex-check"><input type="checkbox" checked={f[campo]} disabled={guardando} onChange={async e => {
        fallar("");
        const marcado = e.target.checked;
        try { await guardar({ ...detalle, filas: detalle.filas.map(v => v === f ? { ...v, [campo]: marcado } : v) }); }
        catch (err) { fallar(mensajeErrorEdicion(err)); }
      }} />Ya avisé</label>
    </div>)}
  </section>;
}

export function Agenda({ contactos, crear, guardar, recargar }: {
  contactos: Contacto[]; crear: boolean; guardar: (p: Contacto) => Promise<void>; recargar: () => void;
}) {
  const [busca, buscar] = useState("");
  const [p, editar] = useState<Contacto>();
  const [alta, agregar] = useState(false);
  const [nombre, nombrar] = useState("");
  const [error, fallar] = useState("");
  const [ocupada, bloquear] = useState(false);
  function cerrar() { editar(undefined); agregar(false); fallar(""); nombrar(""); }
  async function confirmar() {
    bloquear(true);
    try {
      if (p) await guardar(p);
      else {
        const r = await fetch("/api/panel/personas/", { method: "POST",
          headers: { "Content-Type": "application/json", "X-CSRFToken": leerTokenCsrf() },
          body: JSON.stringify({ nombre, activo: true, nombramiento: "" }) });
        comprobarRespuestaEdicion(r);
        if (!r.ok) throw new Error(errorFormulario(await r.json()));
        buscar(nombre);
        recargar();
      }
      cerrar();
    } catch (e) { fallar(mensajeErrorEdicion(e)); }
    finally { bloquear(false); }
  }
  return <section className="programa no-imprimir">
    <div className="ex-filtros">
      <label>Buscar participantes<input type="search" value={busca} onChange={e => buscar(e.target.value)} /></label>
      {crear && <button className="boton" onClick={() => agregar(true)}>Agregar persona</button>}
    </div>
    {contactos.filter(c => [c.nombre, c.telefono, c.congregacion].join(" ").toLowerCase().includes(busca.trim().toLowerCase()))
      .map(c => <div key={c.id} className="ex-fila">
        <div><strong>{c.nombre}</strong> · {c.telefono || "Sin teléfono"} {c.congregacion}
          {c.avisar_a && <div>Avisar a través de {contactos.find(v => v.id === c.avisar_a)?.nombre || "contacto inactivo"}</div>}</div>
        <button className="enlace-boton" onClick={() => editar(c)}>Editar contacto</button>
      </div>)}
    {(p || alta) && <Ventana titulo={p?.nombre ?? "Agregar persona a la congregación"} cerrar={cerrar} ocupada={ocupada}>
      <form onSubmit={e => { e.preventDefault(); void confirmar(); }}>
        <fieldset disabled={ocupada}>
          {p ? <>
            <label>Teléfono de la ficha (con código de país)<input type="tel" maxLength={50} value={p.telefono}
              onChange={e => editar({ ...p, telefono: e.target.value })} /></label>
            <label>Trato<select value={p.trato} onChange={e => editar({ ...p, trato: e.target.value })}>
              <option value="">Sin indicar</option><option value="hermano">Hermano</option><option value="hermana">Hermana</option>
            </select></label>
            <label>Avisar a través de<select value={p.avisar_a ?? ""} onChange={e => editar({ ...p, avisar_a: Number(e.target.value) || null })}>
              <option value="">Directamente</option>
              {contactos.filter(v => v.id !== p.id).map(v => <option key={v.id} value={v.id}>{v.nombre}</option>)}
            </select></label>
            <label>Congregación<input maxLength={120} value={p.congregacion} onChange={e => editar({ ...p, congregacion: e.target.value })} /></label>
            <label>Nota interna<textarea maxLength={500} value={p.nota} onChange={e => editar({ ...p, nota: e.target.value })} /></label>
          </> : <>
            <p>Creará una ficha activa en Personas. Comprobá que todavía no exista.</p>
            <label>Nombre<input required maxLength={150} value={nombre} onChange={e => nombrar(e.target.value)} /></label>
          </>}
          {error && <p role="alert">{error}</p>}
          <button className="boton">Guardar</button>
        </fieldset>
      </form>
    </Ventana>}
  </section>;
}
