import assert from "node:assert/strict";
import test from "node:test";
import { accionesPendiente, area, detalle, totales } from "../src/lib/pendientes.ts";

const base = {
  tarea: "reuniones", tipo: "entre_semana", id: 1, fecha: "2027-01-05",
  titulo: "Programa", hora: "19:30", estado: "borrador", editable: true,
  borrador: true, vacantes: 2, sin_clasificar: 1, avisos: 0, revisar: 0,
};

test("un programa con varias tareas cuenta una sola vez como borrador", () => {
  const retirada = { ...base, tipo: "publica", id: 2, vacantes: 0, sin_clasificar: 0, avisos: 3, revisar: 1 };
  assert.deepEqual(totales([base, retirada]), { reemplazos: 0, por_confirmar: 0, borrador: 2, vacantes: 2, avisos: 3, revisar: 1 });
  assert.equal(area(base), "Vida y Ministerio");
  assert.equal(area(retirada), "Reunión Pública");
  assert.equal(detalle(base), "Borrador · 1 puesto sin cubrir · 1 por definir");
  assert.match(detalle(retirada), /Retiro · 3 avisos · 1 por revisar/);
});

test("las bajas y las cancelaciones se distinguen de los programas por editar", () => {
  const aviso = { ...base, editable: false, borrador: false, avisos: 1, vacantes: 0, sin_clasificar: 0 };
  assert.equal(detalle(aviso), "Retiro · 1 aviso");
  assert.equal(detalle({ ...aviso, estado: "cancelado" }), "Cancelación · 1 aviso");
  assert.deepEqual(totales([aviso]), { reemplazos: 0, por_confirmar: 0, borrador: 0, vacantes: 0, avisos: 1, revisar: 0 });
});

test("Predicación y Exhibidores conservan funciones y avisos propios", () => {
  const salida = { ...base, tarea: "salidas", tipo: undefined, vacantes: 1, sin_clasificar: 0 };
  assert.equal(area(salida), "Predicación");
  assert.match(detalle(salida), /Falta conductor/);
  const turno = { ...salida, tarea: "exhibidores", estado: "publicado", borrador: false, avisos: 3, lluvia: 2 };
  assert.equal(area(turno), "Exhibidores");
  assert.equal(detalle(turno), "1 puesto sin cubrir · 1 aviso · 2 avisos de lluvia");
  assert.equal(totales([turno]).avisos, 3);
});

const publicado = {
  ...base, estado: "publicado", borrador: false, vacantes: 0, sin_clasificar: 0,
  reemplazos: 1, por_confirmar: 2,
};

test("los reemplazos y las confirmaciones se cuentan por tarea, separados de las vacantes y avisos", () => {
  const turno = { ...publicado, tarea: "exhibidores", id: 2, reemplazos: 2, por_confirmar: 1, avisos: 1 };
  assert.deepEqual(totales([base, publicado, turno]), {
    reemplazos: 3, por_confirmar: 3, borrador: 1, vacantes: 2, avisos: 1, revisar: 0,
  });
  assert.equal(detalle(publicado), "1 reemplazo · 2 por confirmar");
  assert.equal(detalle(turno), "2 reemplazos · 1 por confirmar · 1 aviso");
});

test("cada programa abre sus respuestas y ofrece gestionar el reemplazo solo si es editable", () => {
  for (const tarea of ["reuniones", "salidas", "exhibidores"]) {
    const fila = { ...publicado, tarea, avisos: 2 };
    assert.deepEqual(accionesPendiente(fila, "reemplazos"), {
      respuestas: tarea, edicion: "Gestionar reemplazo", avisos: false,
    });
    assert.deepEqual(accionesPendiente({ ...fila, editable: false }, "todos"), {
      respuestas: tarea, edicion: undefined, avisos: true,
    });
    assert.deepEqual(accionesPendiente(fila, "por_confirmar"), {
      respuestas: tarea, edicion: undefined, avisos: false,
    });
    assert.equal(accionesPendiente({ ...fila, reemplazos: 0 }, "todos").edicion, undefined);
  }
});

test("al filtrar vacantes se conserva Completar y los borradores y cancelaciones quedan sin seguimiento", () => {
  const mixta = { ...publicado, vacantes: 1 };
  assert.equal(accionesPendiente(mixta, "vacantes").edicion, "Completar");
  assert.equal(accionesPendiente(mixta, "todos").edicion, "Gestionar reemplazo");
  assert.equal(accionesPendiente({ ...base, vacantes: 0 }, "borrador").edicion, "Abrir borrador");
  for (const estado of ["borrador", "cancelado"]) {
    assert.deepEqual(accionesPendiente({ ...publicado, estado }, "todos"), {
      respuestas: undefined, edicion: undefined, avisos: false,
    });
  }
});
