import { useEffect, useState } from "react";
import { comprobarAcceso, consultarEstado } from "../lib/api";
import type { EstadoServidor } from "../lib/api";
import { EstadoServicio } from "./EstadoServicio";

export function Sistema() {
  const [estado, setEstado] = useState<EstadoServidor | null>(null);
  const [resultado, setResultado] = useState("");
  const [cargando, setCargando] = useState(false);
  useEffect(() => {
    let activo = true;
    void consultarEstado()
      .then((e) => {
        if (activo) setEstado(e);
      })
      .catch(() => {
        if (activo) setResultado("No se pudo consultar el servidor.");
      });
    return () => {
      activo = false;
    };
  }, []);
  async function verificar(escribir: boolean) {
    setCargando(true);
    try {
      setResultado((await comprobarAcceso(escribir)).mensaje);
    } catch (e) {
      setResultado(e instanceof Error ? e.message : "Falló la comprobación.");
    } finally {
      setCargando(false);
    }
  }
  return (
    <section className="sistema">
      <a href="#inicio">← Inicio</a>
      <h1>Estado del sistema</h1>
      <div className="servicios">
        <EstadoServicio
          titulo="Página web"
          estado="correcto"
          descripcion="React está funcionando."
        />
        <EstadoServicio
          titulo="Servidor"
          estado={estado ? "correcto" : "pendiente"}
          descripcion={estado?.mensaje || "Esperando respuesta."}
        />
        <EstadoServicio
          titulo="Base de datos"
          estado={
            !estado
              ? "pendiente"
              : estado.base_de_datos.disponible
                ? "correcto"
                : "error"
          }
          descripcion={
            estado?.base_de_datos.disponible
              ? "PostgreSQL está disponible."
              : "Sin conexión comprobada."
          }
        />
      </div>
      <p>Las comprobaciones de acceso requieren una cuenta administrativa.</p>
      <div className="acciones">
        <button
          className="boton secundario"
          disabled={cargando}
          onClick={() => void verificar(false)}
        >
          Comprobar permisos
        </button>
        <button
          className="boton"
          disabled={cargando}
          onClick={() => void verificar(true)}
        >
          Comprobar escritura
        </button>
      </div>
      <p role="status">{resultado}</p>
    </section>
  );
}
