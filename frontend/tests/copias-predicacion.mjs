import assert from "node:assert/strict";
import { test } from "node:test";
import {
  borrarCopia, firmaPublica, guardarCopia, leerCopias, nuevoIdCopia, restaurarPredicacion,
} from "../src/lib/copiasPredicacion.ts";
import { leerCifradas } from "../src/lib/copiasLocales.ts";

const clave = "12".repeat(32);
const otra = "34".repeat(32);
const vigente = () => true;
const fila = {
  id: 71, fecha: "2027-03-02", hora: "09:30:00", modalidad: "presencial",
  lugar: 19, encuentro: "", conductor: 48, auxiliar: null, territorios: [6, 1],
  notas: "Llevar mapa", estado: "borrador",
};
const publicada = { ...fila, id: 72, estado: "publicado" };
const nueva = {
  ...fila, id: null, fecha: "", hora: "", modalidad: "telefonica", conductor: null, lugar: null,
};
const semana = { desde: "2027-03-01", hasta: "2027-03-07", version: "version-ficticia", filas: [fila, publicada] };
const privados = {
  notas_privadas: "Nota de prueba", acceso_virtual: "Acceso de prueba",
  telefono_conductor: "Contacto A", telefono_auxiliar: "Contacto B",
};
const copia = (filas = semana.filas, eliminar = []) => ({
  id: nuevoIdCopia(), instante: Date.now(), doc: { ...semana, filas }, eliminar,
});

function almacenamiento(t) {
  const anterior = Object.getOwnPropertyDescriptor(globalThis, "localStorage");
  const datos = new Map();
  Object.defineProperty(globalThis, "localStorage", { configurable: true, value: {
    get length() { return datos.size; },
    key: i => [...datos.keys()][i] ?? null,
    getItem: nombre => datos.get(nombre) ?? null,
    setItem: (nombre, valor) => datos.set(nombre, valor),
    removeItem: nombre => datos.delete(nombre),
  } });
  t.after(() => {
    if (anterior) Object.defineProperty(globalThis, "localStorage", anterior);
    else delete globalThis.localStorage;
  });
  return datos;
}

test("cifra solo los campos recuperables, incluidas salidas incompletas y bajas pendientes", async t => {
  const almacen = almacenamiento(t);
  const original = copia([publicada, nueva], [71]);
  const edicion = structuredClone(original);
  Object.assign(edicion.doc, { personas: [{ nombre: "Participante" }], retiros_con_avisos: [71] });
  for (const f of edicion.doc.filas) Object.assign(f, privados, { campo_extra: "No copiar" });
  await guardarCopia(clave, edicion, vigente);
  const cifrado = JSON.stringify([...almacen]);
  for (const texto of [clave, semana.desde, semana.version, fila.notas, ...Object.values(privados)]) {
    assert.ok(!cifrado.includes(texto));
  }
  // Verificar el contenido antes de aplicar el filtro de lectura.
  assert.deepEqual(await leerCifradas("cartelera:predicacion:v1:", clave, JSON.parse), [original]);
  assert.deepEqual(await leerCopias(otra), []);
  assert.deepEqual(await leerCopias(clave), [original]);
  assert.equal(edicion.doc.filas[0].notas_privadas, privados.notas_privadas);
});

test("restaura por ID, aun con filas reordenadas, usando únicamente los datos restringidos del servidor", () => {
  const servidor = { ...semana, filas: [{ ...fila, ...privados }, publicada], retiros_con_avisos: [71] };
  const editada = { ...fila, conductor: 55, notas: "Nota cambiada" };
  const copiaLocal = copia([publicada, { ...nueva, ...privados }, { ...editada, acceso_virtual: "Se ignora" }]);
  const restaurada = restaurarPredicacion(copiaLocal, servidor);
  assert.deepEqual(restaurada, {
    ...servidor,
    filas: [
      publicada,
      { ...nueva, notas_privadas: "", telefono_conductor: "", telefono_auxiliar: "", acceso_virtual: "" },
      { ...editada, ...privados },
    ],
  });
  assert.equal(servidor.filas[0].conductor, 48);
  assert.deepEqual(restaurarPredicacion(copia([publicada], [71]), semana), { ...semana, filas: [publicada] });
  assert.deepEqual(restaurarPredicacion(copia([]), { ...semana, filas: [] }), { ...semana, filas: [] });
});

test("la firma ignora solo las diferencias que no necesitan recuperación", () => {
  assert.equal(firmaPublica(semana.filas),
    firmaPublica([publicada, { ...fila, ...privados, hora: "09:30", territorios: [1, 6] }]));
  assert.notEqual(firmaPublica([fila]), firmaPublica([{ ...fila, notas: "" }]));
  assert.notEqual(firmaPublica([fila]), firmaPublica([{ ...fila, hora: "09:30:01" }]));
  assert.notEqual(firmaPublica([fila]), firmaPublica([fila, nueva]));
});

test("no aplica versiones viejas ni filas omitidas, ajenas, duplicadas, con otro estado o bajas de publicadas", () => {
  const otraSemana = { desde: "2027-03-08", hasta: "2027-03-14" };
  assert.equal(restaurarPredicacion(copia(), { ...semana, ...otraSemana }), null);
  assert.equal(restaurarPredicacion(copia(), { ...semana, version: "posterior" }), null);
  for (const invalida of [
    copia([fila]), copia([fila, { ...publicada, id: 74 }]), copia([fila, fila]),
    copia([{ ...fila, estado: "publicado" }, publicada]), copia([fila], [72]),
    copia([publicada], [71, 71]), copia([publicada], [73]), copia(semana.filas, [71]),
  ]) assert.equal(restaurarPredicacion(invalida, semana), null);
});

test("rechaza periodos y filas inválidos antes de guardar una copia", async t => {
  const datos = almacenamiento(t);
  for (const cambio of [
    { version: "" }, { hasta: "2027-03-08" }, { desde: "2027-02-29" },
    ...[{ fecha: "2027-03-08" }, { hora: "25:00" }, { modalidad: "otra" }, { id: -5 },
      { estado: "publicado", id: null }, { conductor: 0 }, { territorios: ["dato"] }, { notas: {} },
    ].map(campo => ({ filas: [{ ...fila, ...campo }] })),
  ]) {
    await assert.rejects(guardarCopia(clave, { ...copia(), doc: { ...semana, ...cambio } }, vigente));
  }
  assert.equal(datos.size, 0);
});

test("respeta la vigencia de siete días y las ediciones simultáneas sin cambiar otras secciones", async t => {
  const datos = almacenamiento(t);
  const ahora = Date.now();
  t.mock.method(Date, "now", () => ahora);
  const vieja = { ...copia(), instante: ahora - 7 * 86400000 };
  const anterior = { ...copia(), instante: vieja.instante + 1 };
  const actual = { ...anterior, instante: ahora, doc: { ...semana, filas: [nueva] } };
  localStorage.setItem("cartelera:vm:v1:" + vieja.id, "otra sección");
  await guardarCopia(clave, vieja, vigente);
  await guardarCopia(clave, anterior, vigente);
  assert.deepEqual(await leerCopias(clave), [anterior]);
  assert.equal(datos.size, 2);
  await guardarCopia(clave, actual, vigente);
  borrarCopia(anterior.id, anterior.instante);
  await guardarCopia(clave, anterior, () => false);
  assert.deepEqual(await leerCopias(clave), [actual]);
  borrarCopia(actual.id, actual.instante);
  assert.deepEqual(await leerCopias(clave), []);
  assert.equal(datos.size, 1);
});
