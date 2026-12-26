import type { Position } from "geojson";
import type { Pieza } from "../lib/limites";

export const herramientas = {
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
  territorio?: number; codigo: string; color: string; letra: string;
};
export type OperacionMapa = Partial<TareaMapa> & { accion: Accion };

export function porTerritorio(a: Accion) {
  return a === "fusionar_territorios" || a === "editar_territorio" || a === "baja_territorio";
}

export function iniciar(accion: Accion, pieza?: Pieza): TareaMapa {
  const t: TareaMapa = {accion, ids:[], trazo:[], codigo:"", color:"#5298c7", letra:""};
  if (accion === "dibujar") return {...t, territorio:pieza?.letras.length ? pieza.territorio : undefined};
  return pieza && (porTerritorio(accion) || pieza.letras.length) ? marcar(t, pieza) : t;
}

export function marcar(t: TareaMapa, p: Pieza): TareaMapa {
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

export function HerramientasMapa({t, piezas, territorios, alta, cambiar, cancelar, aplicar}: {
  t:TareaMapa; piezas:Pieza[]; territorios:Pieza[]; alta:boolean;
  cambiar:(t:TareaMapa)=>void; cancelar:()=>void; aplicar:(op:OperacionMapa)=>void;
}) {
  const {accion, ids, territorio, codigo, color, letra, trazo} = t;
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
  function preparar() {
    const op:OperacionMapa = {accion};
    if (!dibujo && !unico) op.ids = ids;
    if (territorio) op.territorio = territorio;
    if (datos) Object.assign(op, {codigo, color});
    if (dibujo || corte) Object.assign(op, {letra, trazo});
    aplicar(op);
  }
  return <div className="mapa-operacion">
    <div role="status">{indicaciones[accion]}{" "}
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
      <label>Número o código<input maxLength={30} value={codigo} onChange={e => cambiar({...t,codigo:e.target.value})}/></label>
      <label>Color<input type="color" value={color} onChange={e => cambiar({...t,color:e.target.value})}/></label>
    </>}
    {(dibujo || corte) && <>
      <label>Letra nueva<input maxLength={50} value={letra} onChange={e => cambiar({...t,letra:e.target.value})}/></label>
      {trazo.length > 0 && <button type="button" onClick={() => cambiar({...t,trazo:trazo.slice(0,-1)})}>Deshacer punto ({trazo.length})</button>}
    </>}
    <button type="button" onClick={cancelar}>Cancelar</button>
    <button type="button" className="principal" disabled={!habilitado} onClick={preparar}>Aplicar al borrador</button>
  </div>;
}
