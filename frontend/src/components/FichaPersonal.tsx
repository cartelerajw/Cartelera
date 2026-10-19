import { useEffect, useState } from "react";
import { fechaLegible, obtener } from "../lib/cartelera";
import type { Ficha } from "../lib/cartelera";
import { Programa } from "./Programa";
import { TelefonosSalida } from "./TelefonosSalida";
export function FichaPersonal({
  desde,
  hasta,
}: {
  desde: string;
  hasta: string;
}) {
  const [ficha, setFicha] = useState<Ficha | null>(null);
  const [error, setError] = useState("");
  useEffect(() => {
    const controller = new AbortController();
    setFicha(null);
    setError("");
    void obtener<Ficha>(
      `/api/mi-ficha/?desde=${desde}&hasta=${hasta}`,
      controller.signal,
    )
      .then(setFicha)
      .catch((e) => {
        if (!controller.signal.aborted)
          setError(
            e instanceof Error ? e.message : "No se pudo cargar tu ficha.",
          );
      });
    return () => controller.abort();
  }, [desde, hasta]);
  if (error)
    return (
      <div className="aviso error" role="alert">
        {error}
      </div>
    );
  if (!ficha) return <p role="status">Cargando tu ficha…</p>;
  return (
    <div className="ficha no-imprimir">
      <article className="programa">
        <p className="etiqueta">INFORMACIÓN PERSONAL</p>
        <h3>{ficha.nombre}</h3>
        <p>
          Teléfono: {ficha.telefono || "Sin registrar"}
          <br />
          Correo: {ficha.email || "Sin registrar"}
        </p>
        <p>
          Grupos:{" "}
          {ficha.grupos.map((g) => g.nombre).join(", ") ||
            "Sin grupo registrado"}
        </p>
      </article>
      <h3>Mis asignaciones en el periodo</h3>
      {ficha.asignaciones.length +
        ficha.apoyos.length +
        ficha.salidas.length +
        ficha.exhibidores.length ===
        0 && (
        <p className="vacio">
          No tienes asignaciones publicadas en este periodo.
        </p>
      )}
      {[...ficha.asignaciones, ...ficha.apoyos]
        .sort((a, b) =>
          `${a.fecha}T${a.hora}`.localeCompare(`${b.fecha}T${b.hora}`),
        )
        .map((a, i) => (
          <article className="programa" key={i}>
            <p>
              {fechaLegible(a.fecha)} · {a.hora.slice(0, 5)}
            </p>
            <h4>{a.reunion}</h4>
            {a.estado === "cancelado" && (
              <p className="aviso">Reunión cancelada</p>
            )}
            <p>
              {a.rol}
              {"parte" in a && a.parte ? ` · ${a.parte}` : ""}
            </p>
          </article>
        ))}
      {ficha.salidas.map((s) => (
        <div key={`salida${s.id}`}>
          <Programa
            key={`s${s.id}`}
            registro={s}
            seccion="predicacion"
            permisos={null}
          />
          {s.telefonos_disponibles && s.fecha && (
            <TelefonosSalida id={s.id} fecha={s.fecha} />
          )}
        </div>
      ))}
      {ficha.exhibidores.map((s) => (
        <Programa
          key={`e${s.id}`}
          registro={s}
          seccion="exhibidores"
          permisos={null}
        />
      ))}
      <h3>Mis responsabilidades</h3>
      {ficha.responsabilidades.length ? (
        ficha.responsabilidades.map((r) => (
          <Programa
            key={r.id}
            registro={r}
            seccion="responsabilidades"
            permisos={null}
          />
        ))
      ) : (
        <p>Sin responsabilidades registradas.</p>
      )}
    </div>
  );
}
