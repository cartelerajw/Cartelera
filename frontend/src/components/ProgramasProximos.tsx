import { useEffect, useState } from "react";
import { coincideBusquedaPrograma, fechaLegible, fechaLocal, obtener, sumarDias } from "../lib/cartelera";
import { devolverFocoEdicion } from "../lib/focoEdicion";
import { BotonAvisos } from "./BotonAvisos";
import { BotonRespuestas } from "./BotonRespuestas";

type Programa = { id: number; fecha: string; titulo: string; estado: string };
export function ProgramasProximos({ tipo, revision, busqueda, cambiarBusqueda, editar, puedePublicar, puedeRetirar, puedeAvisar, puedeVerRespuestas }: {
  tipo: "entre_semana" | "publica";
  revision: number;
  busqueda: string;
  cambiarBusqueda: (valor: string) => void;
  editar: (id: number) => void;
  puedePublicar: boolean;
  puedeRetirar: boolean;
  puedeAvisar?: boolean;
  puedeVerRespuestas?: boolean;
}) {
  const [programas, setProgramas] = useState<Programa[]>([]);
  const [retiros, setRetiros] = useState<number[]>([]);
  const [error, setError] = useState("");
  const [cargando, setCargando] = useState(true);
  const [intento, setIntento] = useState(0);
  useEffect(() => {
    const controller = new AbortController();
    setCargando(true);
    setError("");
    setProgramas([]);
    void obtener<{ registros: Programa[]; retiros_con_avisos?: number[] }>(`/api/editores/reuniones/?tipo=${tipo}`, controller.signal)
      .then(r => {
        if (controller.signal.aborted) return;
        setProgramas(r.registros);
        setRetiros(r.retiros_con_avisos ?? []);
      })
      .catch((e: Error) => { if (!controller.signal.aborted) setError(e.message); })
      .finally(() => { if (!controller.signal.aborted) setCargando(false); });
    return () => controller.abort();
  }, [tipo, revision, intento]);

  const hoy = fechaLocal();
  const dia = new Date(`${hoy}T12:00:00Z`).getUTCDay();
  const inicioSemana = sumarDias(hoy, -((dia + 6) % 7));
  const buscando = Boolean(busqueda.trim());
  const visibles = buscando
    ? programas.filter(p => coincideBusquedaPrograma(p, busqueda))
    : programas.filter(p => p.fecha >= inicioSemana).sort((a, b) => a.fecha.localeCompare(b.fecha));

  return <section aria-label="Programas para preparar" className="programas-proximos no-imprimir">
    <h2>{buscando ? "Resultados de búsqueda" : "Esta semana y próximos programas"}</h2>
    <div className="busqueda-programas-cartelera">
      <label htmlFor="buscar-programa-cartelera">Buscar programa por título o fecha</label>
      <div className="acciones">
        <input id="buscar-programa-cartelera" type="search" value={busqueda} onChange={e => cambiarBusqueda(e.target.value)}
          placeholder="Ej. 09/12 o Vida y Ministerio" aria-describedby="alcance-busqueda-programas" />
        {busqueda && <button type="button" onClick={() => {
          cambiarBusqueda("");
          devolverFocoEdicion("#buscar-programa-cartelera");
        }}>Limpiar búsqueda</button>}
      </div>
      <p id="alcance-busqueda-programas" className="ayuda">Incluye hasta 100 programas recientes de esta sección.</p>
    </div>
    {cargando && <p role="status">Cargando tus programas…</p>}
    {error && <p role="alert">{error} <button onClick={() => setIntento(n => n + 1)}>Reintentar</button></p>}
    {!cargando && !error && buscando && <p role="status">{visibles.length === 0 ? "No hay programas que coincidan con la búsqueda."
      : visibles.length === 1 ? "1 programa encontrado" : `${visibles.length} programas encontrados`}</p>}
    {!cargando && !error && !buscando && !visibles.length && <p>No hay programas para esta semana o las siguientes. Podés crear uno o buscar en los programas anteriores.</p>}
    {visibles.map(p => <article key={p.id}>
      <div><strong>{fechaLegible(p.fecha)}</strong><p>{p.titulo} · {p.estado === "borrador" ? "Borrador · aún no visible al público" : p.estado}</p></div>
      <div className="acciones">
        {puedeVerRespuestas && p.estado === "publicado" && <BotonRespuestas id={p.id} seccion="reuniones" />}
        {puedeAvisar && (p.estado !== "borrador" || retiros.includes(p.id)) && <BotonAvisos id={p.id} />}
        {(puedePublicar || puedeRetirar || p.estado === "borrador") &&
          <button type="button" className="boton secundario" onClick={() => editar(p.id)}>
            {!puedePublicar && p.estado !== "borrador" ? "Retirar o cancelar" : "Editar"}
          </button>}
      </div>
    </article>)}
  </section>;
}
