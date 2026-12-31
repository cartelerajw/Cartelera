import assert from "node:assert/strict";
import { test } from "node:test";
import { MAX_NOMBRE_ROL, nombreCopiaRol } from "../src/lib/accesos.ts";

test("duplicar sugiere un nombre libre aun cuando ya hay otras copias", () => {
  const original = { nombre: "Predicación" };
  assert.equal(nombreCopiaRol(original.nombre, [original]), "Copia de Predicación");
  const roles = [original, { nombre: "COPIA DE PREDICACIÓN" }, { nombre: "Copia de Predicación (2)" }];
  assert.equal(nombreCopiaRol(original.nombre, roles), "Copia de Predicación (3)");
  assert.equal(original.nombre, "Predicación");
});

test("el nombre de la copia respeta el máximo incluso cuando se agrega un número", () => {
  const largo = "A".repeat(MAX_NOMBRE_ROL);
  const nombre = nombreCopiaRol(largo, []);
  const siguiente = nombreCopiaRol(largo, [{ nombre }]);
  assert.equal(nombre.length, MAX_NOMBRE_ROL);
  assert.equal(siguiente.length, MAX_NOMBRE_ROL);
  assert.ok(siguiente.endsWith(" (2)"));
  const unicode = nombreCopiaRol("A".repeat(140) + "📅", []);
  assert.ok(unicode.isWellFormed());
});
