import type { ReactNode } from "react";
import editar from "../assets/admin-figma/editar.svg";
import desplegar from "../assets/admin-figma/desplegar.svg";

export function BotonEditar({
  etiqueta,
  onClick,
  disabled = false,
}: {
  etiqueta: string;
  onClick: () => void;
  disabled?: boolean;
}) {
  return (
    <button
      type="button"
      className="admin-lapiz"
      aria-label={etiqueta}
      title={etiqueta}
      disabled={disabled}
      onClick={onClick}
    >
      <img src={editar} alt="" width="24" height="24" />
    </button>
  );
}

export function BotonSeleccion({
  etiqueta,
  valor,
  onClick,
  disabled = false,
}: {
  etiqueta: string;
  valor: string;
  onClick: () => void;
  disabled?: boolean;
}) {
  return (
    <button
      type="button"
      className="admin-seleccion"
      aria-label={etiqueta}
      disabled={disabled}
      onClick={onClick}
    >
      <span>{valor}</span>
      <img src={desplegar} alt="" />
    </button>
  );
}

/** Presentación compartida. El propietario del documento conserva estado y persistencia. */
export function RenglonAdministrativo({
  titulo,
  editando,
  lectura,
  children,
  acciones,
  id,
}: {
  titulo: ReactNode;
  editando: boolean;
  lectura: ReactNode;
  children: ReactNode;
  acciones?: ReactNode;
  id?: string;
}) {
  return (
    <article
      id={id}
      className={`admin-renglon ${editando ? "admin-editando" : ""}`}
    >
      <header className="admin-renglon-cabecera">
        <h3>{titulo}</h3>
        {acciones}
      </header>
      {editando ? children : lectura}
    </article>
  );
}
