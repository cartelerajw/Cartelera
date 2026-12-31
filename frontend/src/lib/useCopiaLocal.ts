import { useCallback, useEffect, useRef, useState } from "react";
import { nuevoIdCopia } from "./copiasLocales";

type Estado = "inactiva" | "copiando" | "lista" | "error";
type Identidad = { id: string; instante: number };

// Cada edición usa su propio identificador. Una pestaña nunca escribe sobre otra.
export function useCopiaLocal<D extends object>(
  clave: string | undefined,
  tipo: string,
  datos: D | null,
  guardar: (clave: string, copia: D & Identidad, vigente: () => boolean) => Promise<void>,
  borrar: (id: string, instante?: number, tipo?: string) => void,
  inicial?: Identidad,
) {
  const [estado, setEstado] = useState<Estado>("inactiva");
  const destino = useRef<{ id: string; tipo: string } | undefined>(undefined);
  const origen = useRef<Identidad | undefined>(inicial);
  const secuencia = useRef(0);

  const limpiar = useCallback(() => {
    ++secuencia.current;
    try {
      if (destino.current) borrar(destino.current.id, undefined, destino.current.tipo);
      if (origen.current) borrar(origen.current.id, origen.current.instante, tipo);
      setEstado("inactiva");
    } catch {
      setEstado("error");
    }
    destino.current = undefined;
    origen.current = undefined;
  }, [borrar, tipo]);

  useEffect(() => {
    if (!datos) {
      if (destino.current || origen.current) limpiar();
      return;
    }
    const revision = ++secuencia.current;
    const vigente = () => revision === secuencia.current;
    async function copiar(documento: D) {
      if (!clave) throw new Error("No hay clave de recuperación.");
      if (destino.current?.tipo !== tipo) {
        destino.current = { id: nuevoIdCopia(), tipo };
      }
      const copia = { ...documento, id: destino.current.id, instante: Date.now() };
      await guardar(clave, copia, vigente);
      if (!vigente()) return;
      // Conservar el original si se interrumpe el cifrado o el navegador rechaza la escritura.
      if (origen.current) {
        borrar(origen.current.id, origen.current.instante, tipo);
        origen.current = undefined;
      }
      setEstado("lista");
    }
    setEstado("copiando");
    void copiar(datos).catch(() => {
      if (vigente()) setEstado("error");
    });
    // El cierre imprevisto o una recarga deben conservar la última copia.
    return () => { ++secuencia.current; };
  }, [clave, tipo, datos, limpiar, guardar, borrar]);

  return { estado, limpiar, origen };
}
