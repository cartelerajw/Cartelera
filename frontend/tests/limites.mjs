import test from "node:test";
import assert from "node:assert/strict";
import { ajustar, lados, perimetro, sugerirUnion } from "../src/lib/limites.ts";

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
