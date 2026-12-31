import assert from "node:assert/strict";
import { test } from "node:test";
import { comprobarCoincidencias, consultaCoincidencias } from "../src/lib/coincidencias.ts";

const parte = (minutos, ...personas) => ({
  tipo_actividad: "discurso",
  duracion_minutos: minutos,
  asignaciones: personas.map(persona => ({ persona })),
});
const doc = {
  id: 4,
  fecha: "2027-03-02",
  hora: "19:30:00",
  estado: "borrador",
  partes: [parte(10, null, 21), parte(null, 5, 21), parte(15, 5),
    { ...parte(7), tipo_actividad: "informativa" }],
  apoyos: [{ persona: 5 }, { persona: 1 }],
};

test("agrupa puestos y apoyos sin repetir, y suma los minutos conocidos sin las partes informativas", () => {
  assert.deepEqual(JSON.parse(consultaCoincidencias(doc)), {
    fecha: doc.fecha, hora: "19:30", reunion: 4,
    duracion_minutos: 25, personas: [1, 5, 21],
  });
});

test("editar textos o reordenar personas no vuelve a consultar los mismos horarios", () => {
  const clave = consultaCoincidencias(doc);
  assert.equal(consultaCoincidencias({
    ...doc, titulo: "Otro título", hora: "19:30", apoyos: [...doc.apoyos].reverse(),
    partes: [parte(25, 5, 21)],
  }), clave);
  assert.notEqual(consultaCoincidencias({ ...doc, hora: "20:00" }), clave);
  assert.notEqual(consultaCoincidencias({ ...doc, partes: [parte(26, 5, 21)] }), clave);
  assert.notEqual(consultaCoincidencias({ ...doc, apoyos: [] }), clave);
});

test("incluye reuniones nuevas con solo apoyos y sin duración conocida", () => {
  const consulta = consultaCoincidencias({ ...doc, partes: [parte(null)], id: undefined });
  assert.deepEqual(JSON.parse(consulta), {
    fecha: doc.fecha, hora: "19:30", reunion: null,
    duracion_minutos: null, personas: [1, 5],
  });
});

test("omite consultas sin horario, sin personas o con reunión cancelada", () => {
  for (const cambio of [{ fecha: "" }, { hora: "" }, { estado: "cancelado" },
    { partes: [parte(5, null)], apoyos: [] }]) {
    assert.equal(consultaCoincidencias({ ...doc, ...cambio }), null);
  }
});

test("la consulta envía solo los datos necesarios con CSRF y admite cancelación", async t => {
  const anterior = globalThis.document;
  globalThis.document = { cookie: "csrftoken=prueba" };
  t.after(() => {
    if (anterior === undefined) delete globalThis.document;
    else globalThis.document = anterior;
  });
  const consulta = consultaCoincidencias(doc);
  const signal = new AbortController().signal;
  const coincidencias = [{
    persona: 5, actividad: "Predicación", fecha: doc.fecha, inicio: "19:40", fin: null, estado: "borrador",
  }];
  const peticion = t.mock.method(globalThis, "fetch", async () => Response.json({ coincidencias }));
  assert.deepEqual(await comprobarCoincidencias(consulta, signal), coincidencias);
  assert.equal(peticion.mock.callCount(), 1);
  const [url, opciones] = peticion.mock.calls[0].arguments;
  assert.equal(url, "/api/editores/reuniones/coincidencias/");
  assert.equal(opciones.method, "POST");
  assert.equal(opciones.headers["X-CSRFToken"], "prueba");
  assert.equal(opciones.body, consulta);
  assert.equal(opciones.signal, signal);

  for (const respuesta of [Response.json({}, { status: 403 }), Response.json({}),
    Response.json({ coincidencias: [null] }), new Response("<html>")]) {
    peticion.mock.mockImplementationOnce(async () => respuesta);
    await assert.rejects(comprobarCoincidencias(consulta, signal));
  }
});
