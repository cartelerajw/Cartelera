import { useEffect, useRef, useState } from "react";
import { devolverFocoEdicion } from "./focoEdicion";

/** Borrador local de un renglón; la persistencia sigue a cargo del editor completo. */
export function useRenglonPrograma<T>(
  filas: T[],
  version: string | undefined,
  reemplazar: (i: number, fila: T) => void,
  persistir: () => Promise<boolean>,
  restaurarFilas?: (filas: T[]) => void,
) {
  const [activo, setActivo] = useState<number | null>(null);
  const [destinoFoco, setDestinoFoco] = useState<number | null>(null);
  const original = useRef<T | null>(null);
  const ordenOriginal = useRef<T[]>([]);
  const posicionOriginal = useRef(0);
  useEffect(() => {
    setActivo(null);
    original.current = null;
  }, [version, filas.length]);
  useEffect(() => {
    if (activo !== null || destinoFoco === null) return;
    devolverFocoEdicion(`#actividad-editor-${destinoFoco} .admin-lapiz`);
    setDestinoFoco(null);
  }, [activo, destinoFoco]);
  function finalizar(indice: number | null = activo) {
    setActivo(null);
    setDestinoFoco(indice);
  }
  function abrir(i: number) {
    if (activo !== null) return;
    original.current = structuredClone(filas[i]);
    ordenOriginal.current = structuredClone(filas);
    posicionOriginal.current = i;
    setActivo(i);
    requestAnimationFrame(() =>
      document
        .getElementById(`actividad-editor-${i}`)
        ?.querySelector<HTMLElement>(
          "input, textarea, button.campo-contextual-valor, button",
        )
        ?.focus(),
    );
  }
  function cancelar() {
    if (activo !== null && original.current !== null) {
      if (restaurarFilas) restaurarFilas(ordenOriginal.current);
      else reemplazar(activo, original.current);
    }
    finalizar(activo !== null ? posicionOriginal.current : null);
  }
  async function guardar() {
    const indice = activo;
    if (await persistir()) {
      finalizar(indice);
    }
  }
  return { activo, abrir, cancelar, guardar, finalizar, posicionar: setActivo };
}
