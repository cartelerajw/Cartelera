import type { Position } from "geojson";
import type { Pieza } from "../lib/limites";

export const herramientas = {
  renombrar_manzana: "Renombrar manzana",
  intercambiar_etiquetas: "Intercambiar etiquetas",
  renumerar_manzanas: "Renumerar manzanas",
  dibujar: "Dibujar manzana",
  dividir: "Dividir manzana",
  fusionar_manzanas: "Fusionar manzanas",
  trasladar: "Cambiar de territorio",
  baja_manzana: "Quitar manzana",
  crear_territorio: "Crear territorio",
  editar_territorio: "Cambiar número y color",
  fusionar_territorios: "Fusionar territorios",
  baja_territorio: "Dar de baja territorio",
};
type Accion = keyof typeof herramientas;
export type TareaMapa = {
  accion: Accion; ids: string[]; trazo: Position[];
  anteriores?: Position[][]; recortado?: boolean;
  territorio?: number; codigo: string; color: string; letra: string;
  puntos?: number[]; formato?: "letras" | "numeros";
};
export type OperacionMapa = Partial<Omit<TareaMapa, "anteriores" | "recortado">> & { accion: Accion };

export function trazar(t:TareaMapa, trazo:Position[], recortado = false):TareaMapa {
  return {...t, trazo, recortado, anteriores:[...(t.anteriores ?? []), t.trazo]};
}

export function deshacerTrazo(t:TareaMapa):TareaMapa {
  const anteriores = t.anteriores ?? [];
  return {...t, trazo:anteriores.at(-1) ?? [], anteriores:anteriores.slice(0,-1), recortado:false};
}

export function esEtiquetado(a: Accion) {
  return a === "renombrar_manzana" || a === "intercambiar_etiquetas" || a === "renumerar_manzanas";
}

export function porTerritorio(a: Accion) {
  return a === "fusionar_territorios" || a === "editar_territorio" || a === "baja_territorio" || a === "renumerar_manzanas";
}

export function iniciar(accion: Accion, pieza?: Pieza): TareaMapa {
  const t: TareaMapa = {accion, ids:[], trazo:[], codigo:"", color:"#5298c7", letra:""};
  if (accion === "dibujar") return {...t, territorio:pieza?.letras.length ? pieza.territorio : undefined};
  return pieza && (porTerritorio(accion) || pieza.letras.length) ? marcar(t, pieza) : t;
}

export function marcar(t: TareaMapa, p: Pieza): TareaMapa {
  if (esEtiquetado(t.accion)) {
    if (!p.editable || !p.puntos?.length) return t;
    const primero = t.territorio === p.territorio ? t.puntos?.[0] : undefined;
    const otro = p.puntos.find(pk => pk !== primero);
    const puntos = t.accion === "intercambiar_etiquetas" && primero && otro
      ? [primero, otro] : [p.puntos[0]];
    return {...t, territorio:p.territorio, puntos, letra:p.letras[0]};
  }
  if (t.accion === "editar_territorio" || t.accion === "baja_territorio") {
    return {...t, territorio:p.territorio, codigo:p.codigo, color:p.color};
  }
  if (t.accion === "dividir" || t.accion === "baja_manzana") return {...t, ids:[p.id], trazo:[]};
  const ids = t.ids.includes(p.id) ? t.ids.filter(k => k !== p.id) : [...t.ids, p.id];
  return {...t, ids};
}

export function trazando(t: TareaMapa) {
  return t.accion === "dibujar" || (t.accion === "dividir" && t.ids.length > 0);
}

const indicaciones: Record<Accion,string> = {
  renombrar_manzana:"Tocá una manzana y escribí su nueva etiqueta.",
  intercambiar_etiquetas:"Elegí dos etiquetas del mismo territorio. Cada manzana conserva su historial y sus teléfonos.",
  renumerar_manzanas:"Tocá un territorio. Se ordena de norte a sur y, a igual altura, de oeste a este. Se omiten las etiquetas de baja.",
  dibujar:"Marcá las esquinas en orden. El último punto se une al primero.",
  dividir:"Elegí una manzana y marcá dos puntos de la recta de corte. La letra nueva va en la segunda parte.",
  fusionar_manzanas:"Tocá manzanas vecinas del mismo territorio. Compartirán contorno y conservarán sus letras e historial.",
  trasladar:"Tocá las manzanas que querés trasladar y elegí el destino.",
  baja_manzana:"Tocá una manzana para retirarla. Se conserva el historial.",
  crear_territorio:"Tocá las manzanas que formarán el territorio nuevo.",
  editar_territorio:"Tocá el territorio que querés modificar.",
  fusionar_territorios:"Tocá los territorios que se darán de baja y elegí el que se conservará.",
  baja_territorio:"Tocá un territorio para ocultarlo completo. Se conserva el historial.",
};

export function HerramientasMapa({t, piezas, territorios, alta, cambiar, cancelar, aplicar, avanzar}: {
  t:TareaMapa; piezas:Pieza[]; territorios:Pieza[]; alta:boolean;
  cambiar:(t:TareaMapa)=>void; cancelar:()=>void; aplicar:(op:OperacionMapa)=>void;
  avanzar?:(op:OperacionMapa)=>void;
}) {
  const {accion, ids, territorio, codigo, color, letra, trazo} = t;
  if (esEtiquetado(accion)) {
    const opciones = piezas.filter(p => p.territorio === territorio)
      .flatMap(p => p.puntos?.map((pk,i) => ({pk, nombre:p.letras[i]})) ?? []);
    const [primero, segundo] = t.puntos ?? [];
    const actual = opciones.find(o => o.pk === primero)?.nombre;
    const intercambio = accion === "intercambiar_etiquetas";
    const automatico = accion === "renumerar_manzanas";
    const formato = t.formato ?? "letras";
    const valido = automatico || (intercambio ? segundo && primero !== segundo : letra.trim() && letra.trim() !== actual);
    const op = automatico ? {accion, territorio, formato} : intercambio
      ? {accion, territorio, puntos:[primero, segundo]} : {accion, territorio, puntos:[primero], letra};
    return <div className="mapa-operacion">
      <div role="status">{!automatico && !intercambio && primero
        ? "Escribí la nueva letra o el nuevo número de la manzana." : indicaciones[accion]}</div>
      <label>Territorio
        <select value={territorio ?? ""} onChange={e => {
          const p = territorios.find(p => p.territorio === Number(e.target.value));
          if (p) cambiar(marcar({...t,puntos:[]},p));
        }}>
          <option value="" disabled>Elegí un territorio</option>
          {territorios.filter(p => p.editable && p.puntos?.length).map(p =>
            <option key={p.territorio} value={p.territorio}>{p.codigo}</option>)}
        </select>
      </label>
      {automatico ? <label>Numeración
        <select value={formato} onChange={e => cambiar({...t, formato:e.target.value === "numeros" ? "numeros" : "letras"})}>
          <option value="letras">A, B, C…</option>
          <option value="numeros">1, 2, 3…</option>
        </select>
      </label> : <>
        <label>{intercambio ? "Primera etiqueta" : "Etiqueta actual"}
          <select disabled={!territorio} value={primero ?? ""} onChange={e => {
            const pk = Number(e.target.value);
            cambiar({...t,puntos:segundo && segundo !== pk ? [pk,segundo] : [pk],
              letra:opciones.find(o => o.pk === pk)?.nombre ?? ""});
          }}>
            {opciones.map(o => <option key={o.pk} value={o.pk}>{o.nombre}</option>)}
          </select>
        </label>
        {intercambio ? <label>Segunda etiqueta
          <select disabled={!primero} value={segundo ?? ""} onChange={e => cambiar({...t,puntos:[primero,Number(e.target.value)]})}>
            <option value="" disabled>Elegí otra</option>
            {opciones.filter(o => o.pk !== primero).map(o => <option key={o.pk} value={o.pk}>{o.nombre}</option>)}
          </select>
        </label> : <label>Etiqueta nueva
          <input autoFocus={!!primero} maxLength={50} disabled={!primero} value={letra} onFocus={e => e.target.select()}
            onKeyDown={e => {
              if (e.key === "Enter" && !e.repeat && !e.nativeEvent.isComposing && territorio && valido) {
                e.preventDefault();
                (avanzar && (e.ctrlKey || e.metaKey) ? avanzar : aplicar)(op);
              }
            }}
            onChange={e => cambiar({...t,letra:e.target.value})}/>
        </label>}
      </>}
      <button type="button" onClick={cancelar}>Cancelar</button>
      {avanzar && <button type="button" disabled={!territorio || !valido} title="Ctrl + Enter"
        onClick={() => avanzar(op)}>Aplicar y siguiente</button>}
      <button type="button" className="principal" disabled={!territorio || !valido}
        onClick={() => aplicar(op)}>Aplicar al borrador</button>
    </div>;
  }
  const dibujo = accion === "dibujar";
  const corte = accion === "dividir";
  const mover = accion === "trasladar" || accion === "fusionar_territorios";
  const datos = accion === "crear_territorio" || accion === "editar_territorio" || (dibujo && !territorio);
  const seleccion = piezas.filter(p => ids.includes(p.id));
  const unico = accion === "editar_territorio" || accion === "baja_territorio";
  const destinos = territorios.filter(p => p.editable && p.letras.length && !seleccion.some(s => s.territorio === p.territorio));
  const habilitado = (dibujo || unico || ids.length >= (accion === "fusionar_manzanas" ? 2 : 1))
    && (!unico || !!territorio) && (!mover || destinos.some(p => p.territorio === territorio))
    && (!dibujo || (trazo.length >= 3 && (!!territorio || alta))) && (!corte || trazo.length === 2)
    && (!datos || codigo.trim()) && (!(dibujo || corte) || letra.trim());
  function preparar(destino:(op:OperacionMapa)=>void) {
    const op:OperacionMapa = {accion};
    if (!dibujo && !unico) op.ids = ids;
    if (territorio) op.territorio = territorio;
    if (datos) Object.assign(op, {codigo, color});
    if (dibujo || corte) Object.assign(op, {letra, trazo});
    destino(op);
  }
  return <div className="mapa-operacion">
    <div role="status">{t.recortado ? "Recorte listo. Revisá el borde antes de aplicar el cambio." :
      corte && ids.length ? "Marcá dos puntos para dividir la manzana. Podés arrastrarlos para ajustar el corte." :
      dibujo && trazo.length < 3 ? `Marcá ${3-trazo.length} ${trazo.length === 2 ? "punto más" : "puntos como mínimo"} para formar la manzana.` :
      dibujo ? "Seguí marcando esquinas o arrastrá los puntos para ajustar el dibujo." :
      indicaciones[accion]}{" "}
      <strong>{unico ? territorios.find(p => p.territorio === territorio)?.codigo :
        seleccion.map(p => porTerritorio(accion) ? p.codigo : p.codigo+" · "+p.letras.join(", ")).join(" / ")}</strong>
    </div>
    {(dibujo || mover) && <label>{dibujo ? "Territorio" : "Destino"}
      <select value={destinos.some(p => p.territorio === territorio) ? territorio : ""}
        onChange={e => cambiar({...t,territorio:Number(e.target.value)||undefined})}>
        <option value="">{dibujo && alta ? "Nuevo territorio" : "Elegí un territorio"}</option>
        {destinos.map(p => <option key={p.territorio} value={p.territorio}>{p.codigo}</option>)}
      </select>
    </label>}
    {datos && (!dibujo || alta) && <>
      <label>Número o código<input maxLength={30} value={codigo} onChange={e => cambiar({...t,codigo:e.target.value})}
        autoFocus={accion === "editar_territorio" && !!territorio} onFocus={e => e.target.select()}
        onKeyDown={e => {
          if (accion === "editar_territorio" && e.key === "Enter" && !e.repeat && !e.nativeEvent.isComposing && habilitado) {
            e.preventDefault();
            preparar(avanzar && (e.ctrlKey || e.metaKey) ? avanzar : aplicar);
          }
        }}/></label>
      <label>Color<input type="color" value={color} onChange={e => cambiar({...t,color:e.target.value})}/></label>
    </>}
    {(dibujo || corte) && <>
      <label>Letra nueva<input maxLength={50} value={letra} onChange={e => cambiar({...t,letra:e.target.value})}/></label>
      {trazo.length > 0 && <button type="button" onClick={() => cambiar(deshacerTrazo(t))}>
        {t.recortado ? "Deshacer recorte" : "Deshacer trazo"}
      </button>}
    </>}
    <button type="button" onClick={cancelar}>Cancelar</button>
    {avanzar && <button type="button" disabled={!habilitado} title="Ctrl + Enter"
      onClick={() => preparar(avanzar)}>Aplicar y siguiente</button>}
    <button type="button" className="principal" disabled={!habilitado} onClick={() => preparar(aplicar)}>Aplicar al borrador</button>
  </div>;
}
