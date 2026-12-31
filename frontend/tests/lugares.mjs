import assert from "node:assert/strict";
import { test } from "node:test";
import { accesosLugar } from "../src/lib/lugares.ts";

const gestionar = { crear: true, editar: true };
const leer = { crear: false, editar: false };
const filtros = permisos => permisos.filtros.map(([uso]) => uso);

test("un responsable de una sola actividad ve los compartidos y solo gestiona sus lugares", () => {
  for (const uso of ["predicacion", "exhibidores"]) {
    const otra = uso === "predicacion" ? "exhibidores" : "predicacion";
    const permisos = accesosLugar({ ...gestionar, usos: { [uso]: gestionar } });
    assert.deepEqual(filtros(permisos), [uso, "ambos"]);
    assert.equal(permisos.usoFijoCrear, uso);
    assert.equal(permisos.usoFijoEditar, uso);
    assert.equal(permisos.puedeCrear(uso), true);
    assert.equal(permisos.puedeEditar(uso), true);
    assert.equal(permisos.puedeCrear(otra), false);
    assert.equal(permisos.puedeCrear("ambos"), false);
    for (const otro of [otra, "ambos", "pendiente"]) assert.equal(permisos.puedeEditar(otro), false);
  }
});

test("crear, editar y consultar son independientes en cada actividad", () => {
  const permisos = accesosLugar({ ...gestionar, usos: {
    predicacion: { crear: true, editar: false },
    exhibidores: { crear: false, editar: true },
  } });
  assert.equal(permisos.puedeCrear("exhibidores"), false);
  assert.equal(permisos.puedeEditar("predicacion"), false);
  assert.equal(permisos.usoFijoCrear, "predicacion");
  assert.equal(permisos.usoFijoEditar, "exhibidores");
  assert.equal(permisos.puedeEditar("pendiente"), false);
  const consulta = accesosLugar({ ...gestionar, usos: { exhibidores: leer } });
  assert.deepEqual(filtros(consulta), ["exhibidores", "ambos"]);
  assert.equal(consulta.puedeCrear(""), false);
  assert.equal(consulta.puedeEditar("exhibidores"), false);
});

test("los permisos de ambas actividades y los generales conservan la clasificación y los compartidos", () => {
  for (const tarea of [gestionar, { ...gestionar, usos: { predicacion: gestionar, exhibidores: gestionar } }]) {
    const permisos = accesosLugar(tarea);
    assert.deepEqual(filtros(permisos), ["predicacion", "exhibidores", "ambos", "pendiente", ""]);
    assert.equal(permisos.usoFijoCrear, undefined);
    assert.equal(permisos.usoFijoEditar, undefined);
    assert.equal(permisos.puedeCrear("ambos"), true);
    assert.equal(permisos.puedeEditar("ambos"), true);
    assert.equal(permisos.puedeEditar("pendiente"), true);
  }
});
