import test from "node:test";
import assert from "node:assert/strict";
import { fechasExtra, faltantes, mensaje } from "../src/lib/exhibidores.ts";

test("serie semanal inclusiva y rango entre años", () => {
  assert.deepEqual(fechasExtra("2026-12-29","2027-01-12",7), ["2027-01-05","2027-01-12"]);
  assert.deepEqual(fechasExtra("2026-12-31","2027-01-02",1), ["2027-01-01","2027-01-02"]);
  assert.deepEqual(fechasExtra("2026-12-31","2026-12-31",1), []);
});

test("compañeros parciales, sin contar otras esquinas, cancelaciones o personas repetidas", () => {
  const a = { fecha:"2027-01-05", inicio:"10:00", fin:"12:00", lugar_id:1, participantes:["A"] };
  const b = { ...a, fin:"11:00", participantes:["B"] };
  const c = { ...a, inicio:"11:00", participantes:["C"] };
  assert.deepEqual(faltantes(a, [a,b,{...c,lugar_id:2},{...c,especial:"Evento"},{...c,estado:"cancelado"},{...c,participantes:["A"]}]),
    [{ inicio:"11:00", fin:"12:00", faltan:1 }]);
  assert.deepEqual(faltantes(a, [a,b,c]), []);
  assert.deepEqual(faltantes({...a,estado:"cancelado"}, [a]), []);
});

test("personalización de mensajes sin interpretar contenido del nombre", () => {
  assert.equal(mensaje("Hola {hermanito|hermanita} {nombre} {otro}", {nombre:"A {nombre}"}, "hermana"),
    "Hola hermanita A {nombre} {otro}");
});
