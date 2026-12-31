import assert from "node:assert/strict";
import { test } from "node:test";
import { borrarCopia, guardarCopia, leerCopias, nuevoIdCopia } from "../src/lib/copiasReunion.ts";

const clave = "ab".repeat(32);
const otra = "cd".repeat(32);
const vigente = () => true;
const programa = {
  id: 28, version: "version-ficticia", tipo: "entre_semana", estado: "borrador",
  fecha: "2027-03-03", hora: "19:30:00", titulo: "Reunión ficticia", notas: "Edición en curso",
  usa_imagenes: false,
  partes: [{
    id: 14, seccion: "Cierre", tipo_actividad: "oracion", titulo: "Oración", texto: "Una prueba",
    duracion_minutos: null,
    asignaciones: [{ id: 8, rol: "Oración", persona: 84207372, requerido: null, orador_externo: null }],
  }],
  apoyos: [{ funcion: "video", persona: 3 }],
};

const publica = {
  ...programa, tipo: "publica", estado: "publicado", titulo: "Reunión Pública",
  partes: [{
    ...programa.partes[0], seccion: "Discurso público", tipo_actividad: "expositiva", titulo: "Discurso",
    asignaciones: [{ id: 18, rol: "Orador visitante", persona: null, requerido: true, orador_externo: "Invitado ficticio" }],
  }],
};

function copia(doc = programa) {
  return { id: nuevoIdCopia(), instante: Date.now(), doc };
}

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

test("recupera puestos y apoyos sin conservar acceso virtual ni datos extra", async t => {
  const datos = almacenamiento(t);
  const esperada = copia();
  const doc = structuredClone(programa);
  doc.acceso_virtual = "privado";
  doc.personas = [{ nombre: "Nombre de prueba" }];
  doc.partes[0].asignaciones[0].otro = "dato extra";
  doc.apoyos[0].nombre = "Apoyo de prueba";
  await guardarCopia(clave, { ...esperada, doc }, vigente);
  const guardado = JSON.stringify([...datos]);
  for (const secreto of [clave, programa.fecha, programa.titulo, programa.version, "84207372", "privado"]) {
    assert.ok(!guardado.includes(secreto));
  }
  assert.deepEqual(await leerCopias(otra), []);
  assert.deepEqual(await leerCopias(clave), [esperada]);
  assert.equal(doc.acceso_virtual, "privado");
});

test("admite un programa nuevo incompleto y textos extensos con acentos", async t => {
  almacenamiento(t);
  const nueva = copia({
    ...programa, id: undefined, version: undefined, hora: "", fecha: "", titulo: "",
    notas: "Asignación de oración ".repeat(5000), partes: [], apoyos: [],
  });
  await guardarCopia(clave, nueva, vigente);
  assert.deepEqual(await leerCopias(clave), [nueva]);
});

test("distingue las ediciones simultáneas, renueva el IV y no repone cambios descartados", async t => {
  const datos = almacenamiento(t);
  const a = copia();
  const b = { ...copia(), instante: a.instante + 1 };
  await guardarCopia(clave, a, vigente);
  const inicial = JSON.parse(localStorage.getItem(localStorage.key(0)));
  await guardarCopia(clave, a, vigente);
  assert.notEqual(JSON.parse(localStorage.getItem(localStorage.key(0))).iv, inicial.iv);
  let pendiente = true;
  const anterior = guardarCopia(clave, a, () => pendiente);
  pendiente = false;
  borrarCopia(a.id);
  await anterior;
  assert.equal(datos.size, 0);
  await Promise.all([guardarCopia(clave, a, vigente), guardarCopia(clave, b, vigente)]);
  assert.deepEqual(await leerCopias(clave), [b, a]);
  borrarCopia(b.id);
  assert.deepEqual(await leerCopias(clave), [a]);
});

test("al descartar desde la lista no elimina una edición posterior de otra pestaña", async t => {
  almacenamiento(t);
  const a = copia();
  const actualizada = { ...a, instante: a.instante + 100, doc: { ...programa, titulo: "Nueva edición" } };
  await guardarCopia(clave, a, vigente);
  await guardarCopia(clave, actualizada, vigente);
  borrarCopia(a.id, a.instante);
  assert.deepEqual(await leerCopias(clave), [actualizada]);
  borrarCopia(a.id, actualizada.instante);
  assert.deepEqual(await leerCopias(clave), []);
});

test("limpia las copias de siete días, sin borrar otras preferencias ni copias vigentes", async t => {
  const datos = almacenamiento(t);
  const ahora = Date.now();
  t.mock.method(Date, "now", () => ahora);
  const vieja = { ...copia(), instante: ahora - 7 * 86400000 };
  const reciente = { ...copia(), instante: vieja.instante + 1 };
  localStorage.setItem("contraste", "true");
  await guardarCopia(clave, vieja, vigente);
  await guardarCopia(otra, reciente, vigente);
  assert.deepEqual(await leerCopias(clave), []);
  assert.deepEqual(await leerCopias(otra), [reciente]);
  assert.equal(localStorage.getItem("contraste"), "true");
  assert.equal(datos.size, 2);
});

test("ignora entradas corruptas y conserva las demás", async t => {
  almacenamiento(t);
  const sana = copia();
  await guardarCopia(clave, copia(), vigente);
  await guardarCopia(clave, copia(), vigente);
  await guardarCopia(clave, sana, vigente);
  localStorage.setItem(localStorage.key(0), "{");
  const nombre = localStorage.key(1);
  const anterior = JSON.parse(localStorage.getItem(nombre));
  localStorage.setItem(nombre, JSON.stringify({ ...anterior, instante: anterior.instante + 1 }));
  assert.deepEqual(await leerCopias(clave), [sana]);
});

test("Pública conserva el orador invitado y los apoyos, pero excluye Zoom y datos ajenos al programa", async t => {
  const datos = almacenamiento(t);
  const esperada = copia(publica);
  const doc = structuredClone(publica);
  doc.acceso_virtual = "Acceso Zoom de prueba";
  doc.partes[0].asignaciones[0].telefono = "teléfono privado";
  await guardarCopia(clave, { ...esperada, doc }, vigente);
  assert.ok(datos.has("cartelera:publica:v1:" + esperada.id));
  assert.ok(!JSON.stringify([...datos]).includes("Invitado ficticio"));
  assert.deepEqual(await leerCopias(clave, "publica"), [esperada]);
  assert.deepEqual(await leerCopias(otra, "publica"), []);
  assert.deepEqual(await leerCopias(clave, "entre_semana"), []);
});

test("recupera y descarta cada tipo de reunión por separado aunque coincidan los identificadores", async t => {
  const datos = almacenamiento(t);
  const vm = copia();
  const nueva = { ...vm, doc: { ...publica, id: undefined, version: undefined, estado: "borrador" } };
  await guardarCopia(clave, vm, vigente);
  await guardarCopia(clave, nueva, vigente);
  assert.ok(datos.has("cartelera:vm:v1:" + vm.id));
  assert.deepEqual(await leerCopias(clave), [vm]);
  assert.deepEqual(await leerCopias(clave, "publica"), [nueva]);
  borrarCopia(nueva.id, nueva.instante - 1, "publica");
  assert.deepEqual(await leerCopias(clave, "publica"), [nueva]);
  borrarCopia(nueva.id, nueva.instante, "publica");
  assert.deepEqual(await leerCopias(clave, "publica"), []);
  assert.deepEqual(await leerCopias(clave), [vm]);
  const caduca = { ...nueva, instante: Date.now() - 7 * 86400000 };
  await guardarCopia(clave, caduca, vigente);
  assert.deepEqual(await leerCopias(clave, "publica"), []);
  assert.deepEqual(await leerCopias(clave), [vm]);
  assert.equal(datos.size, 1);
});

test("solo admite invitados en el puesto de orador de Pública y sin ficha simultánea", async t => {
  const datos = almacenamiento(t);
  for (const cambios of [{ persona: 1 }, { rol: "Presidente" }, { orador_externo: 255 }, { orador_externo: "x".repeat(151) }]) {
    const doc = structuredClone(publica);
    Object.assign(doc.partes[0].asignaciones[0], cambios);
    await assert.rejects(guardarCopia(clave, copia(doc), vigente));
  }
  await assert.rejects(guardarCopia(clave, copia({ ...publica, tipo: "entre_semana" }), vigente));
  assert.equal(datos.size, 0);
});

test("rechaza tipos ajenos, versiones faltantes, datos inválidos y claves incompletas", async t => {
  const datos = almacenamiento(t);
  for (const cambios of [
    { tipo: "especial" }, { estado: "cancelado" }, { version: undefined },
    { fecha: "2027-02-29" }, { hora: "25:01" }, { partes: [{}] }, { apoyos: [{ persona: -1 }] },
  ]) await assert.rejects(guardarCopia(clave, copia({ ...programa, ...cambios }), vigente));
  await assert.rejects(guardarCopia("incompleta", copia(), vigente));
  assert.equal(datos.size, 0);
});

test("los errores del navegador llegan al editor para que pueda avisar al usuario", async t => {
  almacenamiento(t);
  t.mock.method(localStorage, "setItem", () => { throw new Error("sin espacio"); });
  await assert.rejects(guardarCopia(clave, copia(), vigente), /sin espacio/);
  t.mock.method(crypto.subtle, "importKey", async () => { throw new Error("sin cifrado"); });
  await assert.rejects(leerCopias(clave), /sin cifrado/);
});
