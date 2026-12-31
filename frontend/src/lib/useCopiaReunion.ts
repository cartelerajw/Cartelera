import { useCallback, useEffect, useRef, useState } from "react";
import type { Documento } from "../components/EditorReunion";
import { borrarCopia, guardarCopia, nuevoIdCopia, type CopiaReunion } from "./copiasReunion";

type Estado = "inactiva" | "copiando" | "lista" | "error";

// Cada edición usa su propio identificador. Una pestaña nunca escribe sobre otra.
export function useCopiaReunion(clave: string | undefined, doc: Documento | null, inicial?: CopiaReunion) {
  const [estado, setEstado] = useState<Estado>("inactiva");
  const id = useRef<string | undefined>(undefined);
  const origen = useRef(inicial);
  const secuencia = useRef(0);

  const limpiar = useCallback(() => {
    ++secuencia.current;
    try {
      if (id.current) borrarCopia(id.current);
      if (origen.current) borrarCopia(origen.current.id, origen.current.instante);
      setEstado("inactiva");
    } catch {
      setEstado("error");
    }
    id.current = undefined;
    origen.current = undefined;
  }, []);

  useEffect(() => {
    if (!doc) {
      if (id.current || origen.current) limpiar();
      return;
    }
    const revision = ++secuencia.current;
    const vigente = () => revision === secuencia.current;
    async function copiar(documento: Documento) {
      if (!clave) throw new Error("No hay clave de recuperación.");
      id.current ??= nuevoIdCopia();
      const copia = { id: id.current, instante: Date.now(), doc: documento };
      await guardarCopia(clave, copia, vigente);
      if (!vigente()) return;
      // Conservar el original si se interrumpe el cifrado o el navegador rechaza la escritura.
      if (origen.current) {
        borrarCopia(origen.current.id, origen.current.instante);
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
