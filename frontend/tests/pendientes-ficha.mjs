import assert from "node:assert/strict";
import { test } from "node:test";
import { actualizarParticipacion, pendientesFicha } from "../src/lib/pendientesFicha.ts";

const vacia = { grupos: [], responsabilidades: [], asignaciones: [], apoyos: [], salidas: [], exhibidores: [] };
const publicado = { estado: "publicado", fecha: "2027-03-11" };
const tarea = (tipo, rol, id = 1) => ({
  tipo, rol, id, version: "v1", puede_responder: true, estado: "pendiente",
});
const lectura = {
  ...publicado, hora: "19:30:00", parte: "Lectura", rol: "Lector",
  participacion: tarea("asignacion", "Lector"),
};
const audio = { ...publicado, hora: "19:30", rol: "Audio", participacion: tarea("apoyo", "Audio") };
const salida = { ...publicado, id: 1, hora: "08:00", participacion: tarea("salida", "Conductor") };
const turno = {
  ...publicado, fecha: "2027-03-10", id: 1, inicio: "20:15:00", fin: "22:00:00",
  participacion: tarea("exhibidor", "Participante"),
};
const ficha = {
  ...vacia, asignaciones: [lectura], apoyos: [audio], salidas: [salida], exhibidores: [turno],
};

test("mezcla las cuatro áreas por fecha y hora, manteniendo el orden de las partes simultáneas", () => {
  const otra = { ...lectura, participacion: tarea("asignacion", "Presidente", 2) };
  const datos = { ...ficha, asignaciones: [otra, lectura] };
  const tareas = pendientesFicha(datos);
  assert.deepEqual(tareas.map(t => t.fuente), ["exhibidores", "salidas", "asignaciones", "asignaciones", "apoyos"]);
  assert.equal(tareas[0].hora, turno.inicio);
  assert.equal(tareas[0].fecha, turno.fecha);
  [turno, salida, otra, lectura, audio].forEach((registro, i) => {
    assert.equal(tareas[i].registro, registro);
    assert.equal(tareas[i].participacion, registro.participacion);
  });
  assert.deepEqual(datos.asignaciones, [otra, lectura]);
});

test("solo incluye tareas pendientes publicadas que el servidor permite responder", () => {
  const vigente = { ...lectura, fecha: "2000-03-11" };
  const noDisponibles = [
    { estado: "confirmado" }, { estado: "rechazado" }, { puede_responder: false },
    { puede_responder: "true" }, { tipo: "apoyo" }, { version: "" }, { id: 0 }, { rol: undefined },
  ].map(cambio => ({ ...lectura, participacion: { ...lectura.participacion, ...cambio } }));
  const tareas = pendientesFicha({
    ...vacia,
    asignaciones: [
      vigente, ...noDisponibles, { ...lectura, estado: "cancelado" }, { ...lectura, participacion: undefined },
      { ...lectura, estado: "borrador" }, { ...lectura, hora: "" }, { ...lectura, fecha: undefined },
      { ...lectura, fecha: "2027-99-99" },
    ],
    salidas: [{ ...salida, id: 12 }, { ...salida, hora: "24:00" }],
    exhibidores: [{ ...turno, inicio: undefined, hora: "19:00" }],
    responsabilidades: [audio],
  });
  assert.deepEqual(tareas.map(t => t.registro), [vigente]);
  assert.deepEqual(pendientesFicha(vacia), []);
});

test("al responder solo actualiza la tarea elegida, incluso si coinciden los identificadores entre áreas", () => {
  let actual = ficha;
  for (const { fuente, participacion } of pendientesFicha(ficha)) {
    const nueva = { ...participacion, estado: fuente === "apoyos" ? "rechazado" : "confirmado", version: "v2" };
    const siguiente = actualizarParticipacion(actual, participacion, nueva);
    assert.equal(siguiente[fuente][0].participacion, nueva);
    assert.equal(actual[fuente][0].participacion, participacion);
    for (const clave of Object.keys(ficha).filter(k => k !== fuente)) assert.equal(siguiente[clave], actual[clave]);
    assert.equal(pendientesFicha(siguiente).length, pendientesFicha(actual).length - 1);
    actual = siguiente;
  }
  assert.deepEqual(pendientesFicha(actual), []);
  assert.equal(pendientesFicha(ficha).length, 4);
});

test("una respuesta tardía no sobrescribe una decisión más reciente ni una tarea cambiada o retirada", () => {
  const anterior = audio.participacion;
  const primera = { ...anterior, estado: "confirmado", version: "v2" };
  const segunda = { ...primera, estado: "rechazado", version: "v3" };
  const actual = actualizarParticipacion(actualizarParticipacion(ficha, anterior, primera), primera, segunda);
  assert.equal(actual.apoyos[0].participacion, segunda);
  assert.equal(actualizarParticipacion(actual, anterior, primera), actual);
  assert.equal(actualizarParticipacion(ficha, anterior, { ...primera, id: 99 }), ficha);
  assert.equal(actualizarParticipacion(ficha, anterior, { ...primera, tipo: "salida" }), ficha);
  assert.equal(actualizarParticipacion(vacia, anterior, primera), vacia);
  const cancelada = { ...ficha, apoyos: [{ ...audio, estado: "cancelado" }] };
  assert.equal(actualizarParticipacion(cancelada, anterior, primera), cancelada);
});
