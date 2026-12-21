import { fechaLegible } from "../lib/cartelera";
import type { Permisos, Registro, Seccion } from "../lib/cartelera";
import { InformacionPrivada } from "./InformacionPrivada";
import { PartesReunion } from "./PartesReunion";
import { ProgramaApoyo, ProgramaPublica } from "./ProgramaPublica";

function DatosReunion({ registro: r }: { registro: Registro }) {
  return (
    <>
      <h2 className="titulo-reunion">{r.titulo}</h2>
      <p className="hora">
        {r.hora?.slice(0, 5)}
        {r.usa_imagenes && " · Usa imágenes"}
      </p>
      {"fin_previsto" in r && (
        <p className="fin-programa">
          Fin previsto:{" "}
          {r.fin_previsto
            ? `${r.fin_previsto.slice(11, 16)}${r.fin_previsto.slice(0, 10) !== r.fecha ? ` · ${fechaLegible(r.fin_previsto.slice(0, 10))}` : ""}`
            : "pendiente de completar duraciones"}
        </p>
      )}
    </>
  );
}

export function Programa({
  registro: r,
  seccion,
  permisos,
  siguiente = false,
}: {
  registro: Registro;
  seccion: Seccion;
  permisos: Permisos | null;
  siguiente?: boolean;
}) {
  if (seccion === "reunion-publica") return <ProgramaPublica registro={r} />;
  if (seccion === "apoyo") return <ProgramaApoyo registro={r} siguiente={siguiente} />;
  if (seccion === "grupos") return (
    <article className="programa ficha-grupo">
      <h2>{r.nombre}</h2>
      <dl className="grupo-responsables">
        <div><dt>Superintendente</dt><dd>{r.superintendente || "Por asignar"}</dd></div>
        <div><dt>Auxiliar</dt><dd>{r.auxiliar || "Por asignar"}</dd></div>
      </dl>
      {!!r.integrantes?.length && (
        <ul className="grupo-integrantes" aria-label={`Integrantes de ${r.nombre}`}>
          {r.integrantes.map((nombre, i) => <li key={i}>{nombre}</li>)}
        </ul>
      )}
    </article>
  );
  if (seccion === "precursores") return (
    <article className="ficha-precursor">
      <h2>{r.persona}</h2>
      {(r.tipo || r.fecha_referencia) && <p className="ayuda">
        {r.tipo}
        {r.tipo && r.fecha_referencia && " · "}
        {r.fecha_referencia && <time dateTime={r.fecha_referencia}>{fechaLegible(r.fecha_referencia)}</time>}
      </p>}
    </article>
  );
  const reunion = seccion === "entre-semana";
  const programaIntegrado = seccion === "entre-semana";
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
        {programaIntegrado && <DatosReunion registro={r} />}
      </div>
      {reunion ? (
        <>
          {!programaIntegrado && (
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
            </>
          )}
          {programaIntegrado && <PartesReunion partes={r.partes || []} />}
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
              {r.modalidad === "presencial" && r.direccion && (
                <p className="direccion-encuentro">Dirección: {r.direccion}</p>
              )}
              <div className="datos-salida">
                <p className="participantes-salida">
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
              </div>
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
              {r.direccion && <p>Dirección: {r.direccion}</p>}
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
          {(seccion === "limpieza" || seccion === "agasajo") && (
            <>
              <h3>{r.grupo}</h3>
              {seccion === "limpieza" && <>
                <p>Hasta {fechaLegible(r.fin)}</p>
                <p>Limpieza de Vida y Ministerio y la Reunión de Fin de Semana.</p>
              </>}
                <p>
                  <strong>Superintendente:</strong> {r.superintendente || "Por asignar"}
                  <br />
                  <strong>Auxiliar:</strong> {r.auxiliar || "Por asignar"}
                </p>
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
