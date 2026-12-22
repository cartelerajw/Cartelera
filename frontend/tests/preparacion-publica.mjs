import { test } from "node:test";
import assert from "node:assert/strict";
import { asignarPersonaPublica, completarCongregacion, localizarPuestoPublica } from "../src/lib/preparacionPublica.ts";

test("El invitado usa el mismo puesto que un orador de la lista", () => {
  const original = documento([parte({asignaciones: [{id: 21, rol: "Orador", requerido: true, persona: 4}]})]);
  const invitado = asignarPersonaPublica(original, "Orador", null, "Invitado ficticio");
  assert.deepEqual(invitado.partes[0].asignaciones, [
    {id: 21, rol: "Orador", requerido: true, persona: null, orador_externo: "Invitado ficticio"},
  ]);
  const local = asignarPersonaPublica(invitado, "Orador", 7);
  assert.equal(local.partes[0].asignaciones[0].orador_externo, null);
  assert.equal(local.partes[0].asignaciones[0].persona, 7);
  assert.equal(original.partes[0].asignaciones[0].persona, 4);
});
test("Es posible comenzar por el orador y respetar la congregación escrita", () => {
  const inicial = asignarPersonaPublica(documento(), "Orador", null, "Nombre de prueba");
  assert.equal(inicial.partes[0].seccion, "Discurso público");
  const doc = completarCongregacion(inicial, "Origen escrito");
  assert.equal(completarCongregacion(doc, "Local"), doc);
  assert.equal(doc.partes.length, 2);
});

const parte = (datos = {}) => ({ id: 10, seccion: "Discurso público", titulo: "Tema FICTICIO", texto: "Referencia conservada", tipo_actividad: "expositiva", duracion_minutos: 30, asignaciones: [], ...datos });
const documento = (partes = []) => ({ id: 4, version: "VERSION FICTICIA", estado: "borrador", fecha: "2026-12-13", hora: "10:00", tipo: "publica", titulo: "FICTICIO", notas: "Nota conservada", usa_imagenes: false, partes, apoyos: [] });

test("Asignar orador después del tema reutiliza el discurso sin crear una actividad vacía", () => {
  const original = documento([parte()]), copia = structuredClone(original);
  const resultado = asignarPersonaPublica(original, "Orador", 7);
  assert.equal(resultado.partes.length, 1);
  assert.deepEqual(resultado.partes[0], { ...original.partes[0], asignaciones: [{ rol: "Orador", persona: 7, requerido: null }] });
  assert.deepEqual(original, copia);
  assert.equal(resultado.version, original.version);
  assert.equal(resultado.notas, original.notas);
});
test("Conferenciante conserva ID, rol y clasificación al sustituir persona", () => {
  const original = documento([parte({ asignaciones: [{ id: 23, rol: "Conferenciante", persona: 7, requerido: true }] })]);
  assert.deepEqual(localizarPuestoPublica(original, "Orador"), { actividad: 0, puesto: 0 });
  const resultado = asignarPersonaPublica(original, "Orador", 8);
  assert.deepEqual(resultado.partes[0].asignaciones, [{ id: 23, rol: "Conferenciante", persona: 8, requerido: true }]);
  assert.equal(original.partes[0].asignaciones[0].persona, 7);
});
test("Conductor del estudio se reconoce sin crear otro puesto", () => {
  const original = documento([parte({ seccion: "Estudio", asignaciones: [{ id: 3, rol: "Conductor del estudio", persona: 7, requerido: false }] })]);
  const resultado = asignarPersonaPublica(original, "Conductor", 8);
  assert.equal(resultado.partes.length, 1);
  assert.deepEqual(resultado.partes[0].asignaciones, [{ id: 3, rol: "Conductor del estudio", persona: 8, requerido: false }]);
});
for (const roles of [["Conductor", "Lector"], ["Lector", "Conductor"]]) {
  test(`${roles.join(" y ")} comparten una actividad informativa al crearse desde cero`, () => {
    const primero = asignarPersonaPublica(documento(), roles[0], 7);
    const resultado = asignarPersonaPublica(primero, roles[1], 8);
    assert.equal(resultado.partes.length, 1);
    assert.ok(resultado.partes[0].titulo);
    assert.equal(resultado.partes[0].asignaciones.length, 2);
    assert.deepEqual(resultado.partes[0].asignaciones.map(a => a.requerido), [null, null]);
  });
}
test("Agregar lector a estudio existente conserva tema, tipo, duración y conductor", () => {
  const p = parte({ seccion: "Estudio", tipo_actividad: "estudio", asignaciones: [{ id: 5, rol: "Conductor", persona: 7, requerido: true }] });
  const resultado = asignarPersonaPublica(documento([p]), "Lector", 8);
  assert.deepEqual({ ...resultado.partes[0], asignaciones: p.asignaciones }, p);
  assert.deepEqual(resultado.partes[0].asignaciones[0], p.asignaciones[0]);
});
test("Dejar vacío un campo inexistente no crea estructuras ni clasifica puestos", () => {
  const original = documento([parte()]);
  assert.equal(asignarPersonaPublica(original, "Orador", null), original);
});
test("Vaciar persona existente conserva el puesto y la decisión necesaria", () => {
  const original = documento([parte({ asignaciones: [{ id: 9, rol: "Orador", persona: 7, requerido: true }] })]);
  const resultado = asignarPersonaPublica(original, "Orador", null);
  assert.deepEqual(resultado.partes[0].asignaciones, [{ id: 9, rol: "Orador", persona: null, requerido: true }]);
});
