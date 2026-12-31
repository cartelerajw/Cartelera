import assert from "node:assert/strict";
import test from "node:test";
import { resumenAvance, siguienteBorrador } from "../src/lib/avanceReuniones.ts";

const vacio = {
  total: 0, asignados: 0, necesarios_pendientes: 0,
  opcionales_pendientes: 0, sin_clasificar_pendientes: 0,
};

test("el avance distingue una hoja vacía de una completa y explica los pendientes", () => {
  assert.equal(resumenAvance(vacio).estado, "Sin puestos");
  assert.equal(resumenAvance({ ...vacio, total: 1, necesarios_pendientes: 1 }).estado, "Sin comenzar");
  assert.deepEqual(resumenAvance({
    total: 6, asignados: 2, necesarios_pendientes: 1, opcionales_pendientes: 2, sin_clasificar_pendientes: 1,
  }), { estado: "En preparación", pendientes: "1 necesario · 2 opcionales · 1 sin clasificar" });
  assert.deepEqual(resumenAvance({ ...vacio, total: 2, asignados: 2 }), { estado: "Completa", pendientes: "" });
});

const actual = { id: 1, fecha: "2027-03-02", hora: "19:30" };
const otro = { ...actual, id: 2, hora: "19:45:00" };
const proximo = { ...actual, id: 3, fecha: "2027-03-09" };
const borradores = [{ ...actual, hora: "19:30:00" }, otro, proximo];

test("el recorrido cronológico tiene en cuenta la edición de fecha y hora y nunca se elige a sí mismo", () => {
  assert.equal(siguienteBorrador({ ...actual, hora: "19:00" }, borradores), otro);
  assert.equal(siguienteBorrador({ ...actual, hora: "20:00" }, borradores), proximo);
  assert.equal(siguienteBorrador({ ...actual, fecha: "2027-03-15" }, borradores), undefined);
  assert.equal(siguienteBorrador({ ...actual, fecha: "" }, borradores), undefined);
  assert.equal(siguienteBorrador(proximo, borradores), undefined);
});

test("dos borradores a la misma hora conservan el orden del catálogo sin volver atrás", () => {
  const simultaneo = { ...actual, id: 4, hora: "19:30:00" };
  const orden = [actual, simultaneo, otro];
  assert.equal(siguienteBorrador(actual, orden), simultaneo);
  assert.equal(siguienteBorrador(simultaneo, orden), otro);
});

test("al entrar por el PDF no se sale de la selección de semanas", () => {
  assert.equal(siguienteBorrador(actual, borradores, [1, 3]), proximo);
  assert.equal(siguienteBorrador(actual, borradores, [1]), undefined);
});
