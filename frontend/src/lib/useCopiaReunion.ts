import { useCallback, useEffect, useRef, useState } from "react";
import type { Documento } from "../components/EditorReunion";
import { borrarCopia, guardarCopia, nuevoIdCopia, type CopiaReunion } from "./copiasReunion";

type Estado = "inactiva" | "copiando" | "lista" | "error";

// Cada edición usa su propio identificador. Una pestaña nunca escribe sobre otra.
export function useCopiaReunion(clave: string | undefined, doc: Documento | null, inicial?: CopiaReunion) {
  const [estado, setEstado] = useState<Estado>("inactiva");
  const destino = useRef<{ id: string; tipo: string } | undefined>(undefined);
  const origen = useRef(inicial);
  const secuencia = useRef(0);

  const limpiar = useCallback(() => {
    ++secuencia.current;
    try {
      if (destino.current) borrarCopia(destino.current.id, undefined, destino.current.tipo);
      if (origen.current) borrarCopia(origen.current.id, origen.current.instante, origen.current.doc.tipo);
      setEstado("inactiva");
    } catch {
      setEstado("error");
    }
    destino.current = undefined;
    origen.current = undefined;
  }, []);

  useEffect(() => {
    if (!doc) {
      if (destino.current || origen.current) limpiar();
      return;
    }
    const revision = ++secuencia.current;
    const vigente = () => revision === secuencia.current;
    async function copiar(documento: Documento) {
      if (!clave) throw new Error("No hay clave de recuperación.");
      if (destino.current?.tipo !== documento.tipo) {
        destino.current = { id: nuevoIdCopia(), tipo: documento.tipo };
      }
      const copia = { id: destino.current.id, instante: Date.now(), doc: documento };
      await guardarCopia(clave, copia, vigente);
      if (!vigente()) return;
      // Conservar el original si se interrumpe el cifrado o el navegador rechaza la escritura.
      if (origen.current?.doc.tipo === documento.tipo) {
        borrarCopia(origen.current.id, origen.current.instante, documento.tipo);
        origen.current = undefined;
      }
      setEstado("lista");
    }
    setEstado("copiando");
    void copiar(doc).catch(() => {
      if (vigente()) setEstado("error");
    });
    // El cierre imprevisto o una recarga deben conservar la última copia.
    return () => { ++secuencia.current; };
  }, [clave, doc, limpiar]);

  return { estado, limpiar, origen };
}
