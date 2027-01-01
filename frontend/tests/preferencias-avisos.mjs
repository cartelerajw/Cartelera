import assert from "node:assert/strict";
import { test } from "node:test";
import { guardarPreferencia, sinConfirmar } from "../src/lib/preferenciasAvisos.ts";

const inicial = { canal: "", disponibles: ["whatsapp", "correo"], version: "v1" };
const correo = { ...inicial, canal: "correo", version: "v2" };
const signal = new AbortController().signal;

function preparar(t, respuesta) {
  const previo = globalThis.document;
  globalThis.document = { cookie: "otra=1; __Host-csrftoken=prueba" };
  t.after(() => {
    if (previo === undefined) delete globalThis.document;
    else globalThis.document = previo;
  });
  return t.mock.method(globalThis, "fetch", respuesta);
}

test("Mi ficha solo envía el canal, la versión y CSRF, y conserva la nueva versión al revocar", async t => {
  const peticion = preparar(t, async () => Response.json({ preferencias_avisos: correo }));
  const aceptada = await guardarPreferencia({ ...inicial, usuario: 6, email: "privado@example.org" }, "correo", signal);
  assert.deepEqual(aceptada, correo);
  const [url, opciones] = peticion.mock.calls[0].arguments;
  assert.equal(url, "/api/mi-ficha/avisos/");
  assert.equal(opciones.method, "POST");
  assert.equal(opciones.credentials, "same-origin");
  assert.equal(opciones.headers["X-CSRFToken"], "prueba");
  assert.equal(opciones.signal, signal);
  assert.deepEqual(JSON.parse(opciones.body), { canal: "correo", version: "v1" });
  peticion.mock.mockImplementationOnce(async () => Response.json({ preferencias_avisos: inicial }));
  assert.deepEqual(await guardarPreferencia(aceptada, "", signal), inicial);
  assert.deepEqual(JSON.parse(peticion.mock.calls[1].arguments[1].body), { canal: "", version: "v2" });
});

test("Mi ficha excluye destinos no disponibles y avisa de conflictos y pérdida de sesión", async t => {
  const peticion = preparar(t, async () => new Response(null, { status: 409 }));
  await assert.rejects(guardarPreferencia({ ...inicial, disponibles: [] }, "whatsapp", signal), /contacto/);
  assert.equal(peticion.mock.callCount(), 0);
  for (const [status, mensaje] of [[409, /cambió/], [400, /contacto/], [403, /sesión/], [404, /disponible/]]) {
    peticion.mock.mockImplementationOnce(async () => new Response("Contenido interno", { status }));
    await assert.rejects(guardarPreferencia(inicial, "correo", signal), mensaje);
  }
});

test("una respuesta incompleta o con otro destino no confirma el guardado", async t => {
  const peticion = preparar(t, async () => new Response("<html>Inicio</html>"));
  const guardar = () => guardarPreferencia(inicial, "correo", signal);
  await assert.rejects(guardar, { message: sinConfirmar });
  for (const cambio of [{ version: "" }, { canal: "whatsapp" }, { disponibles: [] },
    { disponibles: ["correo", "sms"] }, { disponibles: undefined }]) {
    peticion.mock.mockImplementationOnce(async () => Response.json({ preferencias_avisos: { ...correo, ...cambio } }));
    await assert.rejects(guardar, { message: sinConfirmar });
  }
});
