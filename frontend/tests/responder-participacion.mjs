import assert from "node:assert/strict";
import { test } from "node:test";
import { responderParticipacion, sinConfirmacion } from "../src/lib/responderParticipacion.ts";

const inicial = {
  tipo: "apoyo", id: 42, rol: "Audio", estado: "pendiente",
  version: "revision-1", puede_responder: true,
};
const confirmada = { ...inicial, estado: "confirmado", version: "revision-2" };
const signal = new AbortController().signal;

function preparar(t, mock) {
  const anterior = globalThis.document;
  globalThis.document = { cookie: "otra=123; __Host-csrftoken=prueba" };
  t.after(() => {
    if (anterior === undefined) delete globalThis.document;
    else globalThis.document = anterior;
  });
  return t.mock.method(globalThis, "fetch", mock);
}

test("solo envía la identificación de la tarea, la versión y la respuesta con CSRF", async t => {
  const peticion = preparar(t, async () => Response.json({ participacion: confirmada }));
  const actual = await responderParticipacion({ ...inicial, persona: 7 }, "confirmado", signal);
  assert.deepEqual(actual, confirmada);
  assert.equal(peticion.mock.callCount(), 1);
  const [url, opciones] = peticion.mock.calls[0].arguments;
  assert.equal(url, "/api/mi-ficha/participacion/");
  assert.equal(opciones.method, "POST");
  assert.equal(opciones.credentials, "same-origin");
  assert.equal(opciones.headers["X-CSRFToken"], "prueba");
  assert.equal(opciones.signal, signal);
  assert.deepEqual(JSON.parse(opciones.body), { id: 42, tipo: "apoyo", respuesta: "confirmado", version: "revision-1" });
  const rechazada = { ...confirmada, estado: "rechazado", version: "revision-3" };
  peticion.mock.mockImplementationOnce(async () => Response.json({ participacion: rechazada }));
  assert.deepEqual(await responderParticipacion(actual, "rechazado", signal), rechazada);
  assert.equal(JSON.parse(peticion.mock.calls[1].arguments[1].body).version, "revision-2");
});

test("conflictos, cambios de sesión y asignaciones retiradas requieren revisar la ficha", async t => {
  const peticion = preparar(t, async () => Response.json({ detail: "Cambió la hora." }, { status: 409 }));
  const confirmar = () => responderParticipacion(inicial, "confirmado", signal);
  await assert.rejects(confirmar, /Cambió la hora/);
  for (const [status, mensaje] of [[401, /sesión/], [403, /sesión/], [404, /disponible/]]) {
    peticion.mock.mockImplementationOnce(async () => new Response("Información interna", { status }));
    await assert.rejects(confirmar, mensaje);
  }
  assert.equal(peticion.mock.callCount(), 4);
});

test("no acepta como confirmación otra tarea, un estado distinto ni una respuesta incompleta", async t => {
  const peticion = preparar(t, async () => new Response("<html>Ingreso</html>"));
  const confirmar = () => responderParticipacion(inicial, "confirmado", signal);
  await assert.rejects(confirmar, { message: sinConfirmacion });
  for (const cambio of [{ id: 9 }, { tipo: "salida" }, { estado: "rechazado" },
    { version: "" }, { puede_responder: undefined }, { rol: null }]) {
    peticion.mock.mockImplementationOnce(async () => Response.json({ participacion: { ...confirmada, ...cambio } }));
    await assert.rejects(confirmar, { message: sinConfirmacion });
  }
});
