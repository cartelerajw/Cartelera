import assert from "node:assert/strict";
import { test } from "node:test";
import { errorFormulario } from "../src/lib/api.ts";

test("los errores anidados conservan la posición real aunque haya filas válidas", () => {
  assert.equal(errorFormulario({ partes: [{}, { asignaciones: [{ persona: ["Selecciona una persona."] }] }] }),
    "Actividad 2 · Puesto 1 · Participante: Selecciona una persona.");
});

test("varios errores de salidas aparecen en líneas separadas", () => {
  assert.equal(errorFormulario({ filas: [{ hora: ["Completa la hora."], conductor: ["Selecciona conductor."] }, {}, { territorios: ["Selecciona un territorio."] }] }),
    "Salida 1 · Hora: Completa la hora.\nSalida 1 · Conductor: Selecciona conductor.\nSalida 3 · Territorios: Selecciona un territorio.");
});

test("errores generales y conflictos mantienen el mensaje del servidor", () => {
  assert.equal(errorFormulario({ non_field_errors: ["Revisa el programa."] }), "Revisa el programa.");
  assert.equal(errorFormulario({ detail: "Otra persona modificó el programa." }), "Otra persona modificó el programa.");
  assert.equal(errorFormulario({ apoyos: [{ non_field_errors: ["Función repetida."] }] }), "Apoyo 1: Función repetida.");
});

test("valores vacíos o inesperados ofrecen una explicación utilizable", () => {
  for (const valor of [null, {}, [], { partes: [{}, {}] }, 7])
    assert.equal(errorFormulario(valor), "No se pudo guardar. Revisa el formulario.");
});
