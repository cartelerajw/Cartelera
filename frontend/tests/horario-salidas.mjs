import assert from "node:assert/strict";
import { test } from "node:test";
import { detalleHorario } from "../src/lib/coincidencias.ts";
import { agruparPorSalida, comprobarHorarioSalidas, consultaHorarioSalidas, detalleAvisosSalida } from "../src/lib/horarioSalidas.ts";

const desde = "2027-03-01";
const hasta = "2027-03-07";
const salida = {
  fecha: desde, hora: "10:00:00", conductor: 8, auxiliar: 9, estado: "borrador",
  encuentro: "Lugar", acceso_virtual: "Enlace", notas_privadas: "Reservado",
  telefono_conductor: "1111", telefono_auxiliar: "2222", notas: "Texto", territorios: [11],
};
const semana = {
  desde, hasta, version: "v1",
  filas: [
    { ...salida, id: 22, estado: "cancelado" },
    { ...salida, fecha: "", hora: "", conductor: null },
    { ...salida, fecha: hasta, conductor: null },
    { ...salida, fecha: "2027-03-08" },
  ],
};
const consulta = consultaHorarioSalidas(semana);

test("preserva el orden de la semana con filas canceladas e incompletas y omite toda información privada", () => {
  assert.deepEqual(JSON.parse(consulta), {
    desde, hasta,
    filas: [
      { id: 22, fecha: desde, hora: "10:00", conductor: 8, auxiliar: 9 },
      { id: null, fecha: "", hora: "", conductor: null, auxiliar: 9 },
      { id: null, fecha: hasta, hora: "10:00", conductor: null, auxiliar: 9 },
      { id: null, fecha: "", hora: "10:00", conductor: 8, auxiliar: 9 },
    ],
  });
});

test("consulta por conductor o auxiliar en una semana válida y evita consultas sin horarios aplicables", () => {
  const clave = filas => consultaHorarioSalidas({ desde, hasta, filas });
  for (const cambios of [{ hora: "" }, { fecha: "" }, { fecha: "2027-02-28" }, { fecha: "2027-03-08" },
    { conductor: null, auxiliar: null }, { estado: "cancelado" }]) {
    assert.equal(clave([{ ...salida, ...cambios }]), null);
  }
  assert.equal(clave([]), null);
  assert.ok(clave([{ ...salida, auxiliar: null }]));
  assert.ok(clave([{ ...salida, conductor: null }]));
  assert.ok(clave(Array(200).fill(salida)));
  assert.equal(clave(Array(201).fill(salida)), null);
});

test("los cambios de notas o lugares no generan consultas de horarios nuevas", () => {
  const clave = cambios => consultaHorarioSalidas({ desde, hasta, filas: [{ ...salida, ...cambios }] });
  assert.equal(clave({ hora: "10:00", notas: "Nueva", lugar: 3, encuentro: "" }), clave({}));
  for (const cambios of [{ id: 1 }, { conductor: 10 }, { auxiliar: null }, { fecha: hasta }, { hora: "11:00" }]) {
    assert.notEqual(clave(cambios), clave({}));
  }
});

const cruce = { actividad: "Reunión", persona: 9, fila: 2, estado: "publicado",
  fecha: hasta, inicio: "09:45", fin: "10:30" };

test("agrupa por salida aunque se repita una persona y distingue fechas e intervalos sin inventar duración", () => {
  const anterior = { ...cruce, fila: 1, actividad: "Predicación", inicio: "10:00", fin: null };
  const otro = { ...cruce, actividad: "Exhibidores", estado: "borrador" };
  const grupos = agruparPorSalida([cruce, anterior, otro]);
  assert.deepEqual(grupos.get(2), [cruce, otro]);
  assert.deepEqual(grupos.get(1), [anterior]);
  assert.equal(detalleHorario(cruce, hasta), "Reunión · 09:45–10:30 (publicado)");
  assert.equal(detalleHorario(anterior, hasta), "Predicación · 10:00 (publicado)");
  assert.equal(detalleHorario(otro, desde), "Exhibidores · 07/03/2027 · 09:45–10:30 (borrador)");
  assert.equal(detalleAvisosSalida([anterior, { ...anterior, estado: "borrador" }], hasta),
    "otra salida de Predicación a las 10:00");
});

test("una sola consulta semanal protegida con CSRF admite cancelación y rechaza cruces de otra fila", async t => {
  const anterior = globalThis.document;
  globalThis.document = { cookie: "csrftoken=prueba" };
  t.after(() => {
    if (anterior === undefined) delete globalThis.document;
    else globalThis.document = anterior;
  });
  const signal = new AbortController().signal;
  const peticion = t.mock.method(globalThis, "fetch", async () => Response.json({ coincidencias: [cruce] }));
  assert.deepEqual(await comprobarHorarioSalidas(consulta, signal), [cruce]);
  assert.equal(peticion.mock.callCount(), 1);
  const [url, opciones] = peticion.mock.calls[0].arguments;
  assert.equal(url, "/api/editores/predicacion/coincidencias/");
  assert.equal(opciones.method, "POST");
  assert.equal(opciones.credentials, "same-origin");
  assert.equal(opciones.headers["X-CSRFToken"], "prueba");
  assert.equal(opciones.body, consulta);
  assert.equal(opciones.signal, signal);

  for (const cambio of [{ fila: -1 }, { fila: 4 }, { fila: "2" }, { fila: null },
    { fila: undefined }, { persona: 8 }, { actividad: "Otra" }]) {
    peticion.mock.mockImplementationOnce(async () => Response.json({ coincidencias: [{ ...cruce, ...cambio }] }));
    await assert.rejects(comprobarHorarioSalidas(consulta, signal));
  }
  peticion.mock.mockImplementationOnce(async () => Response.json({}, { status: 403 }));
  await assert.rejects(comprobarHorarioSalidas(consulta, signal));
});
