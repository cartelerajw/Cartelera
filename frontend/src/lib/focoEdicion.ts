/** Devolver el foco tras el render, sin abrir controles ni realizar operaciones de datos. */
export function devolverFocoEdicion(selector: string, alternativo?: string) {
  requestAnimationFrame(() => {
    const candidato = document.querySelector<HTMLElement>(selector);
    const control =
      candidato &&
      !candidato.matches(":disabled") &&
      candidato.getClientRects().length
        ? candidato
        : alternativo
          ? document.querySelector<HTMLElement>(alternativo)
          : null;
    if (
      !control ||
      control.matches(":disabled") ||
      !control.getClientRects().length
    )
      return;
    const barra = control
      .closest(".editor-programa")
      ?.querySelector<HTMLElement>(".barra-editor");
    if (barra && getComputedStyle(barra).position === "sticky")
      control.style.scrollMarginTop = `${barra.offsetHeight + 16}px`;
    control.focus({ preventScroll: true });
    control.scrollIntoView({ block: "nearest", inline: "nearest" });
  });
}
