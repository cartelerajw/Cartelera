import assert from "node:assert/strict";
import { test } from "node:test";
import { alcancePublica, comprobarCoincidencias, consultaCoincidencias } from "../src/lib/coincidencias.ts";
import { asignarPersonaPublica } from "../src/lib/preparacionPublica.ts";

const parte = (minutos, ...personas) => ({
  tipo_actividad: "discurso",
  duracion_minutos: minutos,
  asignaciones: personas.map(persona => ({ persona })),
});
const doc = {
  id: 4,
  tipo: "entre_semana",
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

test("omite consultas sin horario, sin personas, con reunión cancelada o de tipo especial", () => {
  for (const cambio of [{ fecha: "" }, { hora: "" }, { estado: "cancelado" },
    { tipo: "especial" }, { partes: [parte(5, null)], apoyos: [] }]) {
    assert.equal(consultaCoincidencias({ ...doc, ...cambio }), null);
  }
});

test("Pública consulta puestos informativos y apoyos sin deducir duración ni transmitir datos privados", () => {
  let publica = { ...doc, tipo: "publica", hora: "10:00", partes: [], apoyos: [{ persona: 9 }, { persona: 7 }],
    acceso_virtual: "Acceso reservado", notas: "Notas de la prueba" };
  for (const [rol, persona] of [["Presidente", 7], ["Orador", 3], ["Conductor", 2], ["Lector", 8]]) {
    publica = asignarPersonaPublica(publica, rol, persona);
  }
  const esperado = { fecha: doc.fecha, hora: "10:00", reunion: 4, duracion_minutos: null, personas: [2, 3, 7, 8, 9] };
  assert.deepEqual(JSON.parse(consultaCoincidencias(publica)), esperado);

  const conTiempos = { ...publica, partes: [
    ...publica.partes.map(p => ({ ...p, duracion_minutos: p.tipo_actividad === "informativa" ? 90 : 30 })),
    { ...parte(null), tipo_actividad: "cancion" },
  ] };
  assert.deepEqual(JSON.parse(consultaCoincidencias(conTiempos)), { ...esperado, duracion_minutos: 30 });
});

test("al escribir un invitado en Pública deja de consultar al orador anterior y nunca envía el nombre", () => {
  const publica = { ...doc, tipo: "publica", partes: [], apoyos: [] };
  const local = asignarPersonaPublica(publica, "Orador", 12);
  const invitado = asignarPersonaPublica(local, "Orador", null, "Orador de prueba");
  assert.equal(consultaCoincidencias(invitado), null);
  const apoyo = { ...invitado, apoyos: [{ persona: 2 }] };
  const consulta = consultaCoincidencias(apoyo);
  assert.deepEqual(JSON.parse(consulta).personas, [2]);
  assert.ok(!consulta.includes("Orador de prueba"));
  assert.equal(consultaCoincidencias(asignarPersonaPublica(apoyo, "Orador", null, "Otro nombre")), consulta);
  assert.deepEqual(JSON.parse(consultaCoincidencias(asignarPersonaPublica(apoyo, "Orador", 5))).personas, [2, 5]);
});

test("Pública explica el intervalo que pudo comprobar sin pedir minutos a filas informativas", () => {
  const publica = { ...doc, tipo: "publica" };
  const datos = { ...parte(null, 2), tipo_actividad: "informativa" };
  assert.equal(alcancePublica(doc), "");
  assert.match(alcancePublica(publica), /primeros 25 minutos/);
  assert.match(alcancePublica({ ...publica, partes: [datos] }), /solo se comprueba el inicio/);
  assert.equal(alcancePublica({ ...publica, partes: [parte(30), datos] }), "");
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
