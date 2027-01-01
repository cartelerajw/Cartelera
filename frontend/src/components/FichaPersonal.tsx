import { useEffect, useLayoutEffect, useRef, useState } from "react";
import { fechaLegible, obtener } from "../lib/cartelera";
import type { Ficha, Participacion, Registro } from "../lib/cartelera";
import { actualizarParticipacion, pendientesFicha } from "../lib/pendientesFicha";
import { PorResponder } from "./PorResponder";
import { PreferenciasAvisos } from "./PreferenciasAvisos";
import { Programa } from "./Programa";
import { RespuestaParticipacion } from "./RespuestaParticipacion";
import { TelefonosSalida } from "./TelefonosSalida";
import { antesDeNavegar } from "../lib/useCambiosPendientes";

export function FichaPersonal({
  desde,
  hasta,
  personaId,
}: {
  desde: string;
  hasta: string;
  personaId?: number;
}) {
  const [ficha, setFicha] = useState<Ficha | null>(null);
  const [error, setError] = useState("");
  const [intento, setIntento] = useState(0);
  const [soloPendientes, filtrar] = useState(false);
  const [envios, contarEnvios] = useState(0);
  const [errores, mostrarErrores] = useState<Record<string, string>>({});
  const [mensaje, anunciar] = useState("");
  const foco = useRef<number | null>(null);
  const resumen = useRef<HTMLElement>(null);
  const tituloFicha = useRef<HTMLHeadingElement>(null);
  useLayoutEffect(() => {
    if (foco.current === null) return;
    if (soloPendientes && resumen.current) {
      const titulos = resumen.current.querySelectorAll<HTMLElement>("li h3");
      const destino = titulos[Math.min(foco.current, titulos.length - 1)] ?? resumen.current.querySelector("button");
      destino?.focus();
    } else {
      tituloFicha.current?.focus();
    }
    foco.current = null;
  }, [ficha, soloPendientes]);
  useEffect(() => {
    filtrar(false);
    anunciar("");
  }, [desde, hasta, personaId]);
  useEffect(() => {
    const controller = new AbortController();
    setFicha(null);
    setError("");
    contarEnvios(0);
    mostrarErrores({});
    void obtener<Ficha>(
      `${personaId ? `/api/fichas/${personaId}/` : "/api/mi-ficha/"}?desde=${desde}&hasta=${hasta}`,
      controller.signal,
    )
      .then((datos) => {
        if (!controller.signal.aborted) setFicha(datos);
      })
      .catch((e) => {
        if (!controller.signal.aborted)
          setError(
            e instanceof Error ? e.message : "No se pudo cargar tu ficha.",
          );
      });
    return () => controller.abort();
  }, [desde, hasta, intento, personaId]);
  if (error)
    return (
      <div className="aviso error" role="alert">
        <p>{error}</p>
        <button type="button" className="boton secundario" onClick={() => setIntento((n) => n + 1)}>
          Reintentar
        </button>
      </div>
    );
  if (!ficha) return <p role="status">Cargando ficha…</p>;
  const reuniones = [
    ...ficha.asignaciones.map((a) => ({ ...a, categoria: "Participación" })),
    ...ficha.apoyos.map((a) => ({ ...a, parte: "", categoria: "Apoyo" })),
  ].sort((a, b) => `${a.fecha}T${a.hora}`.localeCompare(`${b.fecha}T${b.hora}`));
  const tieneAsignaciones = reuniones.length || ficha.salidas.length || ficha.exhibidores.length;
  const pendientes = personaId === undefined ? pendientesFicha(ficha) : [];
  function alternar() {
    if (envios) return;
    if (soloPendientes && !pendientes.length) foco.current = 0;
    anunciar("");
    filtrar(!soloPendientes);
  }
  function actualizar() {
    if (envios || !window.dispatchEvent(new Event(antesDeNavegar, { cancelable: true }))) return;
    anunciar("");
    setIntento(n => n + 1);
  }
  function guardada(anterior: Participacion, nueva: Participacion, teniaFoco: boolean) {
    setFicha(f => f && actualizarParticipacion(f, anterior, nueva));
    if (soloPendientes && teniaFoco) {
      foco.current = pendientes.findIndex(t => t.participacion === anterior);
    }
    anunciar(soloPendientes ? anterior.rol + (nueva.estado === "confirmado"
      ? " · Participación confirmada." : " · Se guardó que no podés participar.") : "");
  }
  function respuesta({ estado, participacion, fecha, hora, inicio }: Pick<Registro,
    "estado" | "participacion" | "fecha" | "hora" | "inicio">) {
    if (personaId !== undefined || estado !== "publicado" || !participacion) return null;
    const { tipo, id, version } = participacion;
    const clave = `${tipo}-${id}-${version}`;
    return <RespuestaParticipacion key={tipo + "-" + id} actual={participacion} pendienteEnLista={soloPendientes}
      detalle={[fechaLegible(fecha), (hora || inicio || "").slice(0, 5)].filter(Boolean).join(" · ")}
      error={errores[clave]} avisar={mensaje => mostrarErrores(prev => ({...prev, [clave]: mensaje}))}
      procesar={activo => contarEnvios(n => n + (activo ? 1 : -1))}
      guardada={(nueva, teniaFoco) => guardada(participacion, nueva, teniaFoco)}
      actualizar={envios ? undefined : actualizar} />;
  }
  return (
    <>
      {personaId === undefined && (soloPendientes || pendientes.length > 0) &&
        <PorResponder contenedor={resumen} tareas={pendientes} abierto={soloPendientes} mensaje={mensaje}
          ocupado={envios > 0} alternar={alternar}
          respuesta={respuesta} />}
      {/* Mantener montados los formularios de trabajo de las salidas al filtrar. */}
      <div className="ficha no-imprimir" hidden={soloPendientes}>
      <article className="programa ficha-datos">
        <h2 ref={tituloFicha} tabIndex={-1}>{ficha.nombre}</h2>
        <dl className="grupo-responsables">
          <div><dt>Teléfono</dt><dd>{ficha.telefono || "Sin registrar"}</dd></div>
          <div><dt>Correo electrónico</dt><dd>{ficha.email || "Sin registrar"}</dd></div>
        </dl>
        {personaId === undefined && ficha.preferencias_avisos && (
          <PreferenciasAvisos key={ficha.preferencias_avisos.version} inicial={ficha.preferencias_avisos}
            telefono={ficha.telefono} email={ficha.email} actualizar={actualizar} />
        )}
        {personaId && <p>
          {ficha.cuenta_vinculada ? "Cuenta vinculada" : "Sin cuenta vinculada"}
          {ficha.puede_vincular_cuenta && <> · <a href={ficha.gestiona_accesos
            ? `/panel/?accesos=usuarios&persona=${personaId}`
            : `/admin/congregacion/persona/${personaId}/change/`}>
            Gestionar vínculo de cuenta
          </a></>}
        </p>}
        <h3>{personaId ? "Grupos" : ficha.grupos.length === 1 ? "Mi grupo" : "Mis grupos"}</h3>
        {ficha.grupos.length ? (
          <ul className="ficha-grupos">
            {ficha.grupos.map((grupo) => (
              <li key={grupo.id}>
                <strong>{grupo.nombre}</strong>
                <dl className="grupo-responsables">
                  <div><dt>Superintendente</dt><dd>{grupo.superintendente || "Por asignar"}</dd></div>
                  <div><dt>Auxiliar</dt><dd>{grupo.auxiliar || "Por asignar"}</dd></div>
                </dl>
              </li>
            ))}
          </ul>
        ) : <p>Sin grupo registrado.</p>}
      </article>
      <section aria-labelledby="ficha-asignaciones">
      <h2 id="ficha-asignaciones">{personaId ? "Asignaciones" : "Mis asignaciones"}</h2>
      {personaId && <p className="ayuda">{fechaLegible(desde)} — {fechaLegible(hasta)}</p>}
      {!tieneAsignaciones && (
        <p className="vacio">
          No hay asignaciones publicadas en este periodo.
        </p>
      )}
      {!!reuniones.length && <section>
        <h3>Reuniones</h3>
        <ul className="ficha-asignaciones">
        {reuniones.map((a, i) => (
          <li key={i}>
            <div>
              <time dateTime={`${a.fecha}T${a.hora}`}>{fechaLegible(a.fecha)} · {a.hora.slice(0, 5)}</time>
              <p className="ayuda">{a.reunion}</p>
            </div>
            <div>
              <strong>{a.rol}</strong>
              <p>{a.categoria}{a.parte && ` · ${a.parte}`}</p>
            {a.estado === "cancelado" && (
              <p className="insignia">Reunión cancelada</p>
            )}
            </div>
            {!soloPendientes && respuesta(a)}
          </li>
        ))}
        </ul>
      </section>}
      {!!ficha.salidas.length && <section className="lista-programas">
      <h3>Salidas de predicación</h3>
      {ficha.salidas.map((s) => (
        <div key={`salida${s.id}`}>
          <Programa
            key={`s${s.id}`}
            registro={s}
            seccion="predicacion"
            permisos={null}
          />
          {!soloPendientes && respuesta(s)}
          {!personaId && s.telefonos_disponibles && s.fecha && (
            <TelefonosSalida id={s.id} fecha={s.fecha} />
          )}
        </div>
      ))}
      </section>}
      {!!ficha.exhibidores.length && <section className="lista-programas">
      <h3>Arreglos de exhibidores</h3>
      {ficha.exhibidores.map((s) => (
        <div key={`e${s.id}`}>
          <Programa registro={s} seccion="exhibidores" permisos={null} />
          {!soloPendientes && respuesta(s)}
        </div>
      ))}
      </section>}
      </section>
      <section aria-labelledby="ficha-responsabilidades">
      <h2 id="ficha-responsabilidades">{personaId ? "Responsabilidades" : "Mis responsabilidades"}</h2>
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
      </section>
      </div>
    </>
  );
}
