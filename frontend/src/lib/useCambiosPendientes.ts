import { useEffect } from "react";

export const antesDeNavegar = "cartelera:antes-de-navegar";

// El cambio de sección no descarga el documento: necesita su propio aviso.
// Para recargar o abandonar la aplicación se utiliza el aviso del navegador.
export function useCambiosPendientes(pendientes: boolean, alDescartar?: () => void) {
  useEffect(() => {
    if (!pendientes) return;
    let salidaConfirmada = false;
    let reinicio: ReturnType<typeof setTimeout> | undefined;
    const confirmar = () =>
      window.confirm("Hay cambios sin guardar. ¿Quieres salir y descartarlos?");
    const descargar = (event: BeforeUnloadEvent) => {
      if (!salidaConfirmada) event.preventDefault();
    };
    const navegar = (event: Event) => {
      if (!confirmar()) event.preventDefault();
      else alDescartar?.();
    };
    const cerrarSesion = (event: SubmitEvent) => {
      if (!(event.target instanceof HTMLFormElement)) return;
      const destino = new URL(event.target.action, window.location.href);
      if (
        destino.origin !== window.location.origin ||
        destino.pathname !== "/cuenta/salir/"
      )
        return;
      // Preguntar antes del POST: cancelar después podría cerrar ya la sesión.
      if (!confirmar()) {
        event.preventDefault();
        return;
      }
      salidaConfirmada = true;
      alDescartar?.();
      // Si la petición falla, volver a proteger el documento actual.
      clearTimeout(reinicio);
      reinicio = setTimeout(() => {
        salidaConfirmada = false;
      }, 5000);
    };
    window.addEventListener("beforeunload", descargar);
    window.addEventListener(antesDeNavegar, navegar);
    document.addEventListener("submit", cerrarSesion, true);
    return () => {
      clearTimeout(reinicio);
      window.removeEventListener("beforeunload", descargar);
      window.removeEventListener(antesDeNavegar, navegar);
      document.removeEventListener("submit", cerrarSesion, true);
    };
  }, [pendientes, alDescartar]);
}
