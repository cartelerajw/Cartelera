import { useState } from "react";
import { fechaLegible, obtener } from "../lib/cartelera";
import type { InformacionPrivada as Datos } from "../lib/cartelera";

function Enlace({ href, children }: { href?: string; children: string }) {
  if (!href || !/^https?:\/\//i.test(href)) return null;
  return (
    <p>
      <a href={href} target="_blank" rel="noopener noreferrer">
        {children} ↗
      </a>
    </p>
  );
}
export function InformacionPrivada({
  conjunto,
  id,
}: {
  conjunto: string;
  id: number;
}) {
  const [datos, setDatos] = useState<Datos | null>(null);
  const [error, setError] = useState("");
  const [abierto, setAbierto] = useState(false);
  const [cargando, setCargando] = useState(false);
  async function abrir() {
    if (abierto) {
      setAbierto(false);
      setDatos(null);
      return;
    }
    setError("");
    setCargando(true);
    try {
      setDatos(await obtener<Datos>(`/api/privado/${conjunto}/${id}/`));
      setAbierto(true);
    } catch (e) {
      setError(e instanceof Error ? e.message : "No se pudo consultar.");
    } finally {
      setCargando(false);
    }
  }
  return (
    <div className="privado no-imprimir">
      <button
        className="enlace-boton"
        onClick={() => void abrir()}
        disabled={cargando}
        aria-expanded={abierto}
      >
        {cargando
          ? "Consultando…"
          : abierto
            ? "Ocultar información privada"
            : "Ver información privada"}
      </button>
      {error && <p role="alert">{error}</p>}
      {abierto && datos && (
        <div className="panel-privado">
          <strong>Información de acceso restringido</strong>
          {datos.direccion && <p>Dirección: {datos.direccion}</p>}
          {datos.telefono_conductor && (
            <p>Teléfono conductor: {datos.telefono_conductor}</p>
          )}
          {datos.telefono_auxiliar && (
            <p>Teléfono auxiliar: {datos.telefono_auxiliar}</p>
          )}
          {datos.acceso_virtual && (
            <p className="texto-multilinea">
              Acceso virtual: {datos.acceso_virtual}
            </p>
          )}
          {datos.notas && <p className="texto-multilinea">{datos.notas}</p>}
          <Enlace href={datos.enlace}>Abrir ubicación o documento</Enlace>
          <Enlace href={datos.enlace_casa}>Documento de casa en casa</Enlace>
          {datos.restricciones && (
            <>
              <h4>No llegar</h4>
              {datos.restricciones.length ? (
                <ul>
                  {datos.restricciones.map((r, i) => (
                    <li key={i}>
                      {r.direccion}
                      {r.notas && ` — ${r.notas}`}
                    </li>
                  ))}
                </ul>
              ) : (
                <p>No hay restricciones registradas.</p>
              )}
            </>
          )}
          {datos.trabajos && (
            <>
              <h4>Trabajo registrado</h4>
              {datos.trabajos.length ? (
                <ul>
                  {datos.trabajos.map((t, i) => (
                    <li key={i}>
                      {fechaLegible(t.fecha)} ·{" "}
                      {t.terminado ? "Terminado" : "En curso"}
                      {t.manzanas.length > 0 &&
                        ` · Manzanas: ${t.manzanas.join(", ")}`}
                      {t.notas && ` · ${t.notas}`}
                      {t.campania && ` · Campaña: ${t.campania}`}
                    </li>
                  ))}
                </ul>
              ) : (
                <p>No hay trabajo registrado.</p>
              )}
            </>
          )}
        </div>
      )}
    </div>
  );
}
