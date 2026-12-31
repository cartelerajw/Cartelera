import { test } from "node:test";
import assert from "node:assert/strict";
import { agruparRespuestas, consultarRespuestas } from "../src/lib/respuestasPrograma.ts";

const programa = {
  titulo: "Reunión de prueba", fecha: "2027-03-02", hora: "19:30",
  respuestas: [
    { nombre: "Ana", rol: "Lectura", estado: "confirmado" },
    { nombre: "Invitado", rol: "Orador", estado: "sin_cuenta" },
    { nombre: "Ana", rol: "Audio", estado: "rechazado" },
    { nombre: "José", rol: "Video", estado: "pendiente" },
  ],
};

test("prioriza reemplazos y conserva cada función de una persona sin confundir invitados y pendientes", () => {
  const grupos = agruparRespuestas(programa.respuestas);
  assert.deepEqual(grupos.map(g => g.estado), ["rechazado", "pendiente", "confirmado", "sin_cuenta"]);
  assert.deepEqual(grupos.flatMap(g => g.filas.map(f => f.rol)), ["Audio", "Video", "Lectura", "Orador"]);
  assert.deepEqual(agruparRespuestas([]), []);
  assert.equal(agruparRespuestas(programa.respuestas.slice(0, 1)).length, 1);
});

test("consulta solo el programa seleccionado por sesión sin guardar respuestas en caché", async t => {
  const consultas = t.mock.method(globalThis, "fetch", async () => Response.json(programa));
  const signal = new AbortController().signal;
  for (const seccion of ["reuniones", "salidas", "exhibidores"]) {
    assert.deepEqual(await consultarRespuestas(seccion, 7, signal), programa);
    const [ruta, opciones] = consultas.mock.calls.at(-1).arguments;
    assert.equal(ruta, `/api/participaciones/${seccion}/7/`);
    assert.equal(opciones.method ?? "GET", "GET");
    assert.equal(opciones.cache, "no-store");
    assert.equal(opciones.credentials, "same-origin");
    assert.equal(opciones.signal, signal);
  }
});

test("permisos revocados, programas retirados y estados desconocidos no se muestran como listas vacías", async t => {
  const fetch = t.mock.method(globalThis, "fetch", async () => new Response(null, {status: 403}));
  const consultar = () => consultarRespuestas("reuniones", 2, new AbortController().signal);
  await assert.rejects(consultar, /permisos/);
  fetch.mock.mockImplementationOnce(async () => new Response(null, {status: 404}));
  await assert.rejects(consultar, /ya no está disponible/);
  for (const cambios of [
    {respuestas:null}, {fecha:"Sin fecha"}, {respuestas:[{nombre:"Ana", rol:"Apoyo", estado:"incorrecto"}]},
  ]) {
    fetch.mock.mockImplementationOnce(async () => Response.json({...programa, ...cambios}));
    await assert.rejects(consultar, /datos completos/);
  }
});
