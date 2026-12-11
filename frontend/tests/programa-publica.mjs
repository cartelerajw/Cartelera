import { test } from "node:test";
import assert from "node:assert/strict";
import { filasPublica, filasApoyo } from "../src/lib/programaPublica.ts";

test("Pública proyecta siete campos sin horarios, apoyo ni notas adicionales", () => {
  const parte = (seccion, titulo, texto, asignaciones = [], tipo_actividad = "otra") => ({ seccion, titulo, texto, asignaciones, tipo_actividad });
  const r = { partes: [
    parte("Apertura", "Apertura", "", [{ rol: "Presidente", persona: "Persona FICTICIA A" }]),
    parte("Apertura", "Canción 37", "", [], "cancion"),
    parte("Discurso público", "Tema FICTICIO", "", [{ rol: "Orador", persona: "Persona FICTICIA B" }]),
    parte("Datos", "Congregación", "Congregación FICTICIA"),
    parte("Estudio", "Estudio", "", [{ rol: "Conductor", persona: "Persona FICTICIA C" }, { rol: "Lector", persona: "Persona FICTICIA D" }]),
  ], notas: "No pertenece al resumen", apoyos: [] };
  const before = JSON.stringify(r), rows = filasPublica(r);
  assert.deepEqual(rows.map(r => r.etiqueta), ["Presidente", "Canción", "Discurso", "Orador", "Congregación", "Conductor", "Lector"]);
  assert.equal(rows[1].valor, "37"); assert.equal(rows[2].valor, "Tema FICTICIO");
  assert.equal(rows[4].valor, "Congregación FICTICIA"); assert.equal(JSON.stringify(r), before);
});
test("Apoyo conserva las siete funciones y no inventa responsables", () => {
  const rows = filasApoyo({ apoyos: [{ funcion: "Micrófono 1", persona: "Persona FICTICIA" }] });
  assert.equal(rows.length, 7); assert.equal(rows[2].etiqueta, "Mic 1");
  assert.equal(rows[2].persona, "Persona FICTICIA"); assert.equal(rows[0].persona, "");
});
