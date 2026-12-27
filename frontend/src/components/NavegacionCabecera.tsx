import { useEffect, useRef, useState, type ReactNode } from "react";

const trazos = {
  mapa: "M2 6l7-3 6 3 7-3v15l-7 3-6-3-7 3z M9 3v15 M15 6v15",
  cuenta: "M16 8a4 4 0 1 1-8 0 4 4 0 1 1 8 0 M4 21v-1a6 6 0 0 1 6-6h4a6 6 0 0 1 6 6v1",
  panel: "M3 3h7v7H3z M14 3h7v7h-7z M3 14h7v7H3z M14 14h7v7h-7z",
  salir: "M10 4H4v16h6 M10 12h11m-5-5 5 5-5 5",
  acceso: "M14 4a2 2 0 1 1-4 0 2 2 0 1 1 4 0 M3 8l9 2 9-2 M12 10v4m-4 8 4-8 4 8",
};

export function IconoCabecera({ tipo }: { tipo: keyof typeof trazos }) {
  return (
    <svg aria-hidden="true" width="19" height="19" viewBox="0 0 24 24" fill="none"
      stroke="currentColor" strokeWidth="1.8" strokeLinejoin="round" strokeLinecap="round">
      <path d={trazos[tipo]} />
    </svg>
  );
}

export function NavegacionCabecera({ children, preferencias, autenticado, mapa }: {
  mapa: boolean;
  children: ReactNode;
  preferencias: ReactNode;
  autenticado: boolean;
}) {
  const nav = useRef<HTMLElement>(null);
  const [ancho] = useState(() => window.matchMedia("(max-width: 64rem)"));
  const [compacta, setCompacta] = useState(ancho.matches);

  useEffect(() => {
    const ajustar = () => setCompacta(ancho.matches);
    ajustar();
    ancho.addEventListener("change", ajustar);
    const cerrarFuera = (e: Event) => {
      const abierto = nav.current?.querySelector<HTMLDetailsElement>("details[open]");
      if (abierto && !abierto.contains(e.target as Node)) abierto.open = false;
    };
    document.addEventListener("pointerdown", cerrarFuera);
    document.addEventListener("focusin", cerrarFuera);
    return () => {
      ancho.removeEventListener("change", ajustar);
      document.removeEventListener("pointerdown", cerrarFuera);
      document.removeEventListener("focusin", cerrarFuera);
    };
  }, [ancho]);

  return (
    <>
      {mapa && <span className="mapa-titulo" aria-hidden="true"><IconoCabecera tipo="mapa" />Territorios</span>}
      <nav className="mapa-navegacion no-imprimir" ref={nav} aria-label="Cuenta y accesibilidad"
        onKeyDown={e => {
          if (e.key !== "Escape") return;
          const abierto = e.currentTarget.querySelector<HTMLDetailsElement>("details[open]");
          if (abierto) {
            abierto.open = false;
            abierto.querySelector("summary")?.focus();
          }
        }}>
        {compacta && autenticado ? (
          <details name="cabecera-mapa" className="mapa-cuenta">
            <summary><IconoCabecera tipo="cuenta" />Cuenta</summary>
            {children}
          </details>
        ) : children}
        <details name="cabecera-mapa" className="mapa-accesibilidad">
          <summary aria-label="Accesibilidad" title="Accesibilidad">
            <IconoCabecera tipo="acceso" /><span>Accesibilidad</span>
          </summary>
          {preferencias}
        </details>
      </nav>
    </>
  );
}
