import test from "node:test";
import assert from "node:assert/strict";
import { ajustar, aplicarPaso, impedimento, lados, perimetro, redEdicion, sugerirUnion } from "../src/lib/limites.ts";

function cuadro(id, x, territorio = 1) {
  const y = -34.9;
  const este = Number((x + .001).toFixed(6));
  return {id, territorio, editable:true, geometria:{type:"Polygon", coordinates:[
    [[x,y],[este,y],[este,y+.001],[x,y+.001],[x,y]],
  ]}};
}
const a = cuadro("a",-56.1);
const b = cuadro("b",-56.099);
const derecha = lados(a)[1];

test("el perímetro excluye el lado interno y conserva el de otro territorio", () => {
  assert.equal(perimetro([a,b].flatMap(lados),1).length,6);
  assert.equal(perimetro([a,{...b,territorio:2}].flatMap(lados),1).length,4);
  assert.equal(sugerirUnion(derecha, lados(b)),undefined);
});
test("alinea un tramo corto, pero no une el espacio de un parque ni capas protegidas", () => {
  const vecino = cuadro("c",-56.0989,2);
  const sugerencia = sugerirUnion(derecha, lados(vecino));
  assert.equal(sugerencia.vecino.id,"c");
  assert.equal(sugerencia.pasos.length,2);
  assert.equal(sugerencia.pasos[0].destino[0],-56.0989);
  assert.equal(sugerirUnion(derecha, lados(cuadro("lejos",-56.096,2))),undefined);
  assert.equal(sugerirUnion(derecha, lados({...vecino,editable:false})),undefined);
});
test("el imán elige una esquina o proyecta el punto sobre un eje cercano", () => {
  const esquina = [-56.099,-34.9];
  assert.deepEqual(ajustar([-56.099001,-34.900001],[0,0],lados(b),1),esquina);
  assert.deepEqual(ajustar([-56.099001,-34.8995],[0,0],lados(b),1),[-56.099,-34.8995]);
  assert.deepEqual(ajustar([-56.1,-34.9],[0,0],lados(b),1),[-56.1,-34.9]);
});

test("la tolerancia física alinea una esquina aunque el radio visual sea menor", () => {
  const esquina = [-56.099,-34.9];
  assert.deepEqual(ajustar([-56.0990005,-34.9],[],lados(b),.001,.1),esquina);
  const lejos = [-56.099002,-34.9];
  assert.deepEqual(ajustar(lejos,[],lados(b),.001,.1),lejos);
});
test("un borde a milímetros tiene prioridad sobre una esquina a varios metros", () => {
  const cerca = [-56.09900004,-34.89998];
  assert.deepEqual(ajustar(cerca,[],lados(b),5,.1),[-56.099,-34.89998]);
});

const pieza = (id, aro) => ({id, editable:true, geometria:{type:"Polygon", coordinates:[aro]}});
const aro = p => p.geometria.coordinates[0];
const oeste = pieza("oeste",[[0,0],[1,0],[1,1],[0,1],[0,0]]);
const este = pieza("este",[[1,0],[2,0],[2,1],[1,1],[1,.75],[1,0]]);

test("edición continua mantiene las divisiones y el historial de los dos lados", () => {
  const base = [oeste,este,a];
  const uno = aplicarPaso(base,{accion:"insertar", punto:[1,.5], destino:[1.1,.5]});
  const dos = aplicarPaso(uno,{accion:"mover", punto:[1.1,.5], destino:[.9,.5]});
  const tres = aplicarPaso(dos,{accion:"quitar", punto:[.9,.5]});
  const cuatro = aplicarPaso(tres,{accion:"quitar", punto:[1,.75]});
  assert.equal(aro(base[0]).length,5);
  assert.deepEqual(aro(uno[0]).slice(2,4),[[1.1,.5],[1,.75]]);
  assert.deepEqual(aro(dos[1]).slice(-3),[[1,.75],[.9,.5],[1,0]]);
  assert.deepEqual(aro(tres[1]),aro(este));
  assert.deepEqual(aro(cuatro[0]),aro(oeste));
  assert.equal(aro(cuatro[1]).length,5);
  assert.equal(cuatro[2],a);
});

test("al quitar el vértice de cierre desaparecen las dos referencias y se cierra el anillo", () => {
  const [triangulo] = aplicarPaso([oeste],{accion:"quitar", punto:[0,0]});
  assert.deepEqual(aro(triangulo),[[1,0],[1,1],[0,1],[1,0]]);
  assert.throws(() => aplicarPaso([triangulo],{accion:"quitar", punto:[1,0]}),/tres vértices/);
  assert.throws(() => aplicarPaso([oeste,este],{accion:"quitar", punto:[1,0]}),/cruce/);
  assert.match(impedimento([1,.75],redEdicion([{...oeste,editable:false},este])),/solo lectura/);
});

test("las ramas colineales subdivididas no se confunden con un cruce", () => {
  const lado = pieza("lado",[[0,0],[1,0],[1,.5],[1,1],[0,1],[0,0]]);
  const [izq,der] = aplicarPaso([lado,este],{accion:"quitar",punto:[1,.5]});
  assert.deepEqual(aro(izq),[[0,0],[1,0],[1,.75],[1,1],[0,1],[0,0]]);
  assert.deepEqual(aro(der),aro(este));
});

test("al mover sobre un tramo se incorpora el punto al vecino, incluso en un multipolígono", () => {
  const lejano = { ...este, geometria:{type:"MultiPolygon", coordinates:[este.geometria.coordinates]} };
  const isla = pieza("isla",[[.1,0],[.8,.5],[.1,1],[.1,0]]);
  const [,actual] = aplicarPaso([isla,lejano],{accion:"mover",punto:[.8,.5],destino:[1,.5]});
  assert.deepEqual(actual.geometria.coordinates[0][0].at(-2),[1,.5]);
  assert.throws(() => aplicarPaso([oeste],{accion:"mover",punto:[1,0],destino:[1,1]}),/Ya hay un punto/);
});
