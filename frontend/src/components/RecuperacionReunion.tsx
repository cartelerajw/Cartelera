import { useCallback, useEffect, useRef, useState, type ReactNode } from "react";
import { fechaLegible, obtener, type Permisos } from "../lib/cartelera";
import { borrarCopia, leerCopias, type CopiaReunion, type TipoCopia } from "../lib/copiasReunion";

export const formatoCopia = new Intl.DateTimeFormat("es-UY", {
  day: "numeric", month: "short", hour: "2-digit", minute: "2-digit",
});

export function RecuperacionReunion({ clave, tipo, abrir }: {
  clave: string;
  tipo: TipoCopia;
  abrir: (copia: CopiaReunion) => void;
}) {
  const leer = useCallback((llave: string) => leerCopias(llave, tipo), [tipo]);
  return <ListaCopias clave={clave} permiso="clave_recuperacion" leer={leer} abrir={abrir}
    borrar={c => borrarCopia(c.id, c.instante, tipo)}
    descripcion={({ doc, instante }) => <>
      <strong>{doc.fecha ? fechaLegible(doc.fecha) : "Programa sin fecha"}</strong>
      {doc.hora && " · " + doc.hora.slice(0, 5)}
      <div className="ayuda">{doc.id ? "Edición" : "Programa nuevo"} · {formatoCopia.format(instante)}</div>
    </>} />;
}

export function ListaCopias<C extends { id: string; instante: number }>({
  clave, permiso, leer, borrar, abrir, descripcion,
}: {
  clave: string;
  permiso: "clave_recuperacion" | "clave_recuperacion_salidas";
  leer: (clave: string) => Promise<C[]>;
  borrar: (copia: C) => void;
  abrir: (copia: C) => void;
  descripcion: (copia: C) => ReactNode;
}) {
  const [copias, setCopias] = useState<C[]>([]);
  const [error, setError] = useState("");
  const [ocupado, setOcupado] = useState(false);
  const consulta = useRef<AbortController | null>(null);
  useEffect(() => {
    let activo = true;
    void leer(clave).then(lista => {
      if (activo) setCopias(lista);
    }).catch(() => {
      // Si el navegador bloquea el almacenamiento, avisar al empezar a editar.
      if (activo) setCopias([]);
    });
    return () => {
      activo = false;
      consulta.current?.abort();
    };
  }, [clave, leer]);

  async function recuperar(copia: C) {
    const controlador = new AbortController();
    consulta.current = controlador;
    setError("");
    setOcupado(true);
    try {
      // La cuenta puede haber cambiado desde otra pestaña.
      const permisos = await obtener<Permisos>("/api/permisos/", controlador.signal);
      if (permisos[permiso] !== clave) {
        setError("La sesión o tus permisos cambiaron. Recargá la página antes de continuar.");
        return;
      }
      const lista = await leer(clave);
      if (controlador.signal.aborted) return;
      setCopias(lista);
      const actual = lista.find(c => c.id === copia.id);
      if (!actual || actual.instante !== copia.instante) {
        setError("La copia cambió en otra pestaña. Revisá los cambios disponibles.");
        return;
      }
      abrir(actual);
    } catch {
      if (!controlador.signal.aborted) setError("No se pudo comprobar la sesión. Revisá la conexión y volvé a intentar.");
    } finally {
      setOcupado(false);
    }
  }

  async function descartar(copia: C) {
    if (!window.confirm("¿Descartar esta copia del dispositivo? El programa guardado seguirá igual.")) return;
    setOcupado(true);
    setError("");
    try {
      borrar(copia);
      const lista = await leer(clave);
      setCopias(lista);
      if (lista.some(c => c.id === copia.id)) setError("La copia cambió en otra pestaña. Revisala antes de descartarla.");
    } catch {
      setError("No se pudo descartar la copia. Volvé a intentar.");
    } finally {
      setOcupado(false);
    }
  }

  function fila(copia: C) {
    return (
      <div className="copia-reunion" key={copia.id}>
        <div>{descripcion(copia)}</div>
        <div className="acciones">
          <button type="button" className="boton" disabled={ocupado} onClick={() => void recuperar(copia)}>
            Recuperar cambios
          </button>
          <button type="button" className="enlace-boton" disabled={ocupado} onClick={() => void descartar(copia)}>
            Descartar copia
          </button>
        </div>
      </div>
    );
  }

  if (!copias.length && !error) return null;
  return (
    <section className="aviso recuperacion-reunion no-imprimir" aria-label="Cambios sin guardar">
      {!!copias.length && <>
        <strong>Tenés cambios sin guardar</strong>
        {fila(copias[0])}
        {copias.length > 1 && <details>
          <summary>Otras copias ({copias.length - 1})</summary>
          {copias.slice(1).map(fila)}
        </details>}
        <small>Podés recuperarlos en este navegador durante 7 días.</small>
      </>}
      {error && <p role="alert">{error}</p>}
    </section>
  );
}

// Si la versión cambió nunca se mezclan identificadores de partes, puestos ni participantes.
export function CopiaAnterior({ copia, personas, funciones }: {
  copia: CopiaReunion;
  personas: {id: number; nombre: string}[];
  funciones: [string, string][];
}) {
  const { doc } = copia;
  const nombres = new Map(personas.map(p => [p.id, p.nombre]));
  const apoyos = new Map(funciones);
  const nombre = (id: number | null) => id === null ? "Sin asignar" : nombres.get(id) || "Participante no disponible";
  return (
    <aside className="aviso recuperacion-reunion no-imprimir">
      <p role="alert">La reunión cambió o ya no está disponible. Conservamos tu copia sin aplicar los cambios.</p>
      <details>
        <summary>Consultar la copia del {formatoCopia.format(copia.instante)}</summary>
        <strong>{doc.titulo}</strong>
        <p>{doc.fecha && fechaLegible(doc.fecha)} · {doc.hora.slice(0, 5)}</p>
        {doc.partes.map((parte, i) => (
          <div key={i}>
            <strong>{parte.titulo || parte.seccion || "Actividad " + (i + 1)}</strong>
            {parte.duracion_minutos !== null && " · " + parte.duracion_minutos + " min"}
            {parte.texto && <div>{parte.texto}</div>}
            {parte.asignaciones.map((a, j) =>
              <div key={j}>{a.rol} · {a.orador_externo || nombre(a.persona)}</div>)}
          </div>
        ))}
        {doc.apoyos.map(a => <div key={a.funcion}>{apoyos.get(a.funcion) || a.funcion} · {nombre(a.persona)}</div>)}
        {doc.notas && <p>{doc.notas}</p>}
      </details>
    </aside>
  );
}
