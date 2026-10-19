import { fechaLegible } from "../lib/cartelera";
import type { Permisos, Registro, Seccion } from "../lib/cartelera";
import { InformacionPrivada } from "./InformacionPrivada";

export function Programa({
  registro: r,
  seccion,
  permisos,
}: {
  registro: Registro;
  seccion: Seccion;
  permisos: Permisos | null;
}) {
  const reunion = ["entre-semana", "reunion-publica", "apoyo"].includes(
    seccion,
  );
  return (
    <article
      className={`programa programa-${seccion} ${r.estado === "cancelado" ? "cancelado" : ""}`}
    >
      <div className="programa-cabecera">
        <p className="fecha-programa">
          {fechaLegible(r.fecha || r.inicio || r.fecha_referencia)}
        </p>
        {r.estado && r.estado !== "publicado" && (
          <span className="insignia">
            {r.estado === "cancelado" ? "Cancelado" : "Borrador"}
          </span>
        )}
      </div>
      {reunion ? (
        <>
          <h3>{r.titulo}</h3>
          <p className="hora">
            {r.hora?.slice(0, 5)}
            {r.usa_imagenes && " · Usa imágenes"}
          </p>
          {"fin_previsto" in r && (
            <p>
              Fin previsto:{" "}
              {r.fin_previsto
                ? `${r.fin_previsto.slice(11, 16)}${r.fin_previsto.slice(0, 10) !== r.fecha ? ` · ${fechaLegible(r.fin_previsto.slice(0, 10))}` : ""}`
                : "pendiente de completar duraciones"}
            </p>
          )}
          {seccion !== "apoyo" &&
            r.partes?.map((p) => (
              <section className="parte" key={p.id}>
                {p.seccion && <p className="etiqueta">{p.seccion}</p>}
                {p.titulo && <h4>{p.titulo}</h4>}
                {p.hora_prevista && <p>{p.hora_prevista.slice(11, 16)}</p>}
                {p.duracion_minutos != null && <p>{p.duracion_minutos} min</p>}
                {p.texto && <p className="texto-multilinea">{p.texto}</p>}
                {p.asignaciones.length > 0 && (
                  <ul>
                    {p.asignaciones.map((a, i) => (
                      <li key={i}>
                        <strong>{a.rol}:</strong> {a.persona}
                      </li>
                    ))}
                  </ul>
                )}
              </section>
            ))}
          {(r.apoyos?.length || 0) > 0 && (
            <section className="parte">
              <h4>Apoyo para la reunión</h4>
              <ul>
                {r.apoyos?.map((a) => (
                  <li key={a.funcion}>
                    <strong>{a.funcion}:</strong> {a.persona}
                  </li>
                ))}
              </ul>
            </section>
          )}
          {seccion === "apoyo" && !r.apoyos?.length && (
            <p>Sin asignaciones de apoyo publicadas.</p>
          )}
          {permisos?.reuniones_privadas && (
            <InformacionPrivada conjunto="reuniones" id={r.id} />
          )}
        </>
      ) : (
        <>
          {(seccion === "predicacion" || seccion === "conductores") && (
            <>
              <h3>
                {r.hora?.slice(0, 5)} ·{" "}
                {r.modalidad === "telefonica"
                  ? "Predicación telefónica"
                  : r.modalidad === "virtual"
                    ? "Predicación virtual"
                    : r.lugar}
              </h3>
              <p>
                <strong>Conductor:</strong> {r.conductor}
                {r.auxiliar && (
                  <>
                    <br />
                    <strong>Auxiliar:</strong> {r.auxiliar}
                  </>
                )}
              </p>
              {!!r.territorios?.length && (
                <p>
                  Territorios:{" "}
                  {r.territorios.map((t, i) => (
                    <span key={t}>
                      {i > 0 && ", "}
                      <a
                        href={`#territorios?territorio=${encodeURIComponent(t)}`}
                      >
                        {t}
                      </a>
                    </span>
                  ))}
                </p>
              )}
              {permisos?.predicacion_privada && (
                <InformacionPrivada conjunto="salidas" id={r.id} />
              )}
            </>
          )}
          {seccion === "exhibidores" && (
            <>
              <h3>
                {r.inicio?.slice(0, 5)}–{r.fin?.slice(0, 5)} · {r.lugar}
              </h3>
              <p>
                {r.participantes?.length
                  ? r.participantes.join(", ")
                  : "Participantes por asignar"}
              </p>
              {permisos?.predicacion_privada && (
                <InformacionPrivada conjunto="exhibidores" id={r.id} />
              )}
            </>
          )}
          {seccion === "limpieza" && (
            <>
              <h3>{r.grupo}</h3>
              <p>Hasta {fechaLegible(r.fin)}</p>
            </>
          )}
          {seccion === "grupos" && (
            <>
              <h3>{r.nombre}</h3>
              <p>
                <strong>Superintendente:</strong>{" "}
                {r.superintendente || "Por asignar"}
                <br />
                <strong>Auxiliar:</strong> {r.auxiliar || "Por asignar"}
              </p>
              <ul>
                {r.integrantes?.map((n, i) => (
                  <li key={i}>{n}</li>
                ))}
              </ul>
            </>
          )}
          {seccion === "precursores" && (
            <>
              <h3>{r.persona}</h3>
              <p>{r.tipo} · Fecha de referencia indicada arriba.</p>
            </>
          )}
          {seccion === "responsabilidades" && (
            <>
              <h3>{r.titulo}</h3>
              <p>{r.persona}</p>
            </>
          )}
        </>
      )}
      {r.notas && <p className="texto-multilinea notas">{r.notas}</p>}
    </article>
  );
}
