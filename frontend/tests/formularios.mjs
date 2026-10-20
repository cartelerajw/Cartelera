import assert from "node:assert/strict";
import { test } from "node:test";
import { errorFormulario } from "../src/lib/api.ts";
import { ERROR_TAMANO_GUIA, MAX_PDF_BYTES, leerRespuestaGuia } from "../src/lib/guia.ts";
import { tramosDeSeccion, colorSeccion } from "../src/lib/presentacionReunion.ts";

test("los tramos no reordenan ni fusionan secciones separadas y conservan excepciones", () => {
  const partes = ["Apertura", "Tesoros de la Biblia", "Tesoros de la Biblia", "Excepción", "Tesoros de la Biblia", "", "Cierre"].map((seccion,id)=>Object.freeze({id,seccion}));
  const tramos = tramosDeSeccion(Object.freeze(partes).slice());
  assert.deepEqual(tramos.map(t=>t.nombre), ["Apertura","Tesoros de la Biblia","Excepción","Tesoros de la Biblia","Sin sección","Cierre"]);
  assert.deepEqual(tramos.flatMap(t=>t.partes), partes);
  assert.equal(tramos[1].partes[0], partes[1]);
});

test("las secciones desconocidas son neutras y el color no se deduce del título", () => {
  assert.equal(colorSeccion("Tesoros de la Biblia"), "tesoros");
  assert.equal(colorSeccion("SEAMOS MEJORES MAESTROS"), "maestros");
  assert.equal(colorSeccion("Nuestra vida cristiana"), "vida-cristiana");
  assert.equal(colorSeccion("Actividad excepcional"), "neutral");
  assert.deepEqual(tramosDeSeccion([]), []);
});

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

test("la Guía conserva el límite de 10 MiB y explica un 413 JSON o HTML", async () => {
  assert.equal(MAX_PDF_BYTES, 10485760);
  for (const tipo of ["application/json", "text/html"]) {
    const r = new Response("rechazado por proxy", { status: 413, headers: { "content-type": tipo } });
    await assert.rejects(leerRespuestaGuia(r), { message: ERROR_TAMANO_GUIA });
  }
});

test("la Guía conserva errores JSON y no interpreta HTML como JSON", async () => {
  await assert.rejects(leerRespuestaGuia(new Response(JSON.stringify(["El archivo no es un PDF."]),
    { status: 400, headers: { "content-type": "application/json" } })), { message: "El archivo no es un PDF." });
  await assert.rejects(leerRespuestaGuia(new Response("<html>Error</html>",
    { status: 502, headers: { "content-type": "text/html" } })), /Comprueba la conexión/);
  assert.deepEqual(await leerRespuestaGuia(new Response('{"semanas":[]}',
    { headers: { "content-type": "application/json" } })), { semanas: [] });
});
