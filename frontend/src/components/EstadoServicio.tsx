interface Props {
  titulo: string;
  descripcion: string;
  estado: "correcto" | "pendiente" | "error";
}

const etiquetas = {
  correcto: "En funcionamiento",
  pendiente: "Sin comprobar",
  error: "No disponible",
};

export function EstadoServicio({ titulo, descripcion, estado }: Props) {
  return (
    <article className="servicio">
      <div className="servicio-titulo">
        <h2>{titulo}</h2>
        <span className={`estado estado-${estado}`}>{etiquetas[estado]}</span>
      </div>
      <p>{descripcion}</p>
    </article>
  );
}

