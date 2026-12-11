export function PieEdicionPrograma({ estado, guardar, revisar }: {
  estado: string;
  guardar?: () => void;
  revisar: () => void;
}) {
  return (
    <div className="pie-edicion-programa no-imprimir" role="group" aria-label="Acciones al final de la hoja">
      <p>{estado}</p>
      <div className="acciones">
        {guardar && (
          <button type="button" className="boton" aria-label="Guardar cambios desde el final de la hoja" onClick={guardar}>
            Guardar cambios
          </button>
        )}
        <button type="button" aria-label="Revisar para publicar desde el final de la hoja" onClick={revisar}>
          Revisar para publicar
        </button>
      </div>
    </div>
  );
}
