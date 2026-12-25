import { useState } from "react";
import { comprobarRespuestaEdicion, errorFormulario, leerTokenCsrf, mensajeErrorEdicion } from "../lib/api";
import { fechaLocal, sumarDias } from "../lib/cartelera";
import { useCambiosPendientes } from "../lib/useCambiosPendientes";
import "../styles/trabajo-territorial.css";

interface Fila {
  id: number;
  codigo: string;
  manzanas: { id: number; etiqueta: string }[];
  terminado: boolean;
  hechas: number[];
  notas: string;
  nota?: string;
}
interface RegistroSalida {
  version: string;
  territorios: Fila[];
}

export function TrabajoSalida({ salida, registrado }: { salida: number; registrado?: boolean }) {
  const [base, setBase] = useState<RegistroSalida | null>(null);
  const [filas, setFilas] = useState<Fila[]>([]);
  const [procesando, setProcesando] = useState(false);
  const [error, setError] = useState("");
  const [guardado, setGuardado] = useState(!!registrado);
  const cambios = filas.filter((f, i) => {
    const original = base?.territorios[i];
    return f.nota?.trim() || original?.terminado !== f.terminado ||
      original.hechas.length !== f.hechas.length || f.hechas.some(id => !original.hechas.includes(id));
  });
  useCambiosPendientes(cambios.length > 0);

  function cambiar(fila: Fila, datos: Partial<Fila>) {
    setError("");
    setFilas(filas.map(f => f.id === fila.id ? { ...f, ...datos } : f));
  }

  function cerrar() {
    setBase(null);
    setFilas([]);
    setError("");
  }

  async function consultarOGuardar() {
    if (procesando) return;
    setProcesando(true);
    setError("");
    try {
      const respuesta = await fetch(`/api/salidas/${salida}/trabajo/`, base ? {
        method: "PUT",
        headers: {
          "Content-Type": "application/json",
          "X-CSRFToken": leerTokenCsrf(),
          "If-Match": base.version,
        },
        body: JSON.stringify({
          territorios: cambios.map(({ id, terminado, hechas, nota }) => ({ id, terminado, hechas, nota })),
        }),
      } : { cache: "no-store" });
      comprobarRespuestaEdicion(respuesta);
      const datos = await respuesta.json();
      if (!respuesta.ok) throw new Error(errorFormulario(datos));
      if (base) {
        cerrar();
        setGuardado(true);
      } else {
        setBase(datos);
        setFilas(datos.territorios);
      }
    } catch (e) {
      setError(mensajeErrorEdicion(e));
    } finally {
      setProcesando(false);
    }
  }

  return (
    <div className="trabajo-salida no-imprimir">
      {!base ? (
        <>
          {guardado && <p role="status">Trabajo guardado en el historial.</p>}
          <button className="boton secundario" type="button" disabled={procesando} onClick={consultarOGuardar}>
            {procesando ? "Cargando…" : guardado ? "Revisar trabajo" : "Registrar trabajo"}
          </button>
        </>
      ) : (
        <>
          <h4>¿Qué se completó en esta salida?</h4>
          <p>Marcá el territorio completo o solo las manzanas realizadas. Dejá sin marcar los territorios que no se trabajaron.</p>
          <div className="trabajo-territorios">
            {filas.map(f => (
              <fieldset key={f.id} disabled={procesando}>
                <legend>Territorio {f.codigo}</legend>
                <label className="marca-trabajo">
                  <input type="checkbox" checked={f.terminado} onChange={e => cambiar(f, {
                    terminado: e.target.checked, hechas: e.target.checked ? f.manzanas.map(m => m.id) : [],
                  })} />
                  Territorio completo
                </label>
                {!!f.manzanas.length && (
                  <div className="trabajo-manzanas">
                    {f.manzanas.map(m => (
                      <label className="marca-trabajo" key={m.id}>
                        <input type="checkbox" checked={f.hechas.includes(m.id)}
                          aria-label={`Manzana ${m.etiqueta} del territorio ${f.codigo}`}
                          onChange={e => {
                            const hechas = e.target.checked ? [...f.hechas, m.id] : f.hechas.filter(id => id !== m.id);
                            cambiar(f, { hechas, terminado: hechas.length === f.manzanas.length });
                          }} />
                        {m.etiqueta}
                      </label>
                    ))}
                  </div>
                )}
                {f.notas && <p className="notas-trabajo">{f.notas}</p>}
                <label>Agregar nota privada (opcional)
                  <textarea rows={2} maxLength={2000} value={f.nota ?? ""} onChange={e => cambiar(f, { nota: e.target.value })} />
                </label>
              </fieldset>
            ))}
          </div>
          <p className="ayuda">Solo quienes tengan permiso para consultar información privada podrán leer las notas.</p>
          <div className="acciones">
            <button type="button" className="boton" disabled={!cambios.length || procesando} onClick={consultarOGuardar}>
              {procesando ? "Guardando…" : "Guardar trabajo"}
            </button>
            <button type="button" className="boton secundario" disabled={procesando} onClick={cerrar}>Cancelar</button>
            {!!cambios.length && <span role="status">Cambios sin guardar</span>}
          </div>
        </>
      )}
      {error && <p className="aviso error" role="alert">{error}</p>}
    </div>
  );
}

export function ExportarTrabajo({ privado }: { privado: boolean }) {
  const [hasta, setHasta] = useState(fechaLocal);
  const [desde, setDesde] = useState(() => sumarDias(hasta, -29));
  const [notas, setNotas] = useState(false);
  const [error, setError] = useState("");
  const [descargando, setDescargando] = useState(false);

  async function descargar() {
    setError("");
    setDescargando(true);
    try {
      const query = new URLSearchParams({ desde, hasta });
      if (notas) query.set("notas", "1");
      const respuesta = await fetch(`/api/trabajos/exportar/?${query}`, { cache: "no-store" });
      if (!respuesta.ok || !respuesta.headers.get("content-type")?.startsWith("text/csv")) {
        if (respuesta.headers.get("content-type")?.includes("application/json"))
          throw new Error(errorFormulario(await respuesta.json()));
        throw new Error("No se pudo descargar el historial.");
      }
      const enlace = document.createElement("a");
      enlace.href = URL.createObjectURL(await respuesta.blob());
      enlace.download = `trabajo-${desde}-${hasta}.csv`;
      enlace.click();
      setTimeout(() => URL.revokeObjectURL(enlace.href), 1000);
    } catch (e) {
      setError(e instanceof Error && !(e instanceof TypeError) ? e.message : "No se pudo descargar el historial.");
    } finally {
      setDescargando(false);
    }
  }

  return (
    <section className="exportar-trabajo">
      <h2>Exportar historial</h2>
      <p>Incluye el trabajo registrado entre ambas fechas. Las salidas sin informe quedan fuera del archivo.</p>
      <form className="acciones" onSubmit={e => { e.preventDefault(); void descargar(); }}>
        <label>Desde<input type="date" value={desde} required onChange={e => setDesde(e.target.value)} /></label>
        <label>Hasta<input type="date" value={hasta} min={desde} required onChange={e => setHasta(e.target.value)} /></label>
        {privado && <label className="marca-trabajo"><input type="checkbox" checked={notas} onChange={e => setNotas(e.target.checked)} />Incluir notas privadas</label>}
        <button className="boton" disabled={descargando}>{descargando ? "Descargando…" : "Descargar CSV para Excel"}</button>
      </form>
      {error && <p className="aviso error" role="alert">{error}</p>}
    </section>
  );
}
