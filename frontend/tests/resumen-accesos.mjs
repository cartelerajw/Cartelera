import assert from "node:assert/strict";
import { test } from "node:test";
import { etiquetaPermiso, filtrarPermisos, impactoRol, origenesPermisos, resumenProgramas } from "../src/lib/resumenAccesos.ts";

const personas = "congregacion.view_persona";
const lugar = "predicacion.view_lugar";
const lugarPredicacion = lugar + "_predicacion";
const lugarExhibidores = lugar + "_exhibidores";

test("la búsqueda de filas y permisos especiales respeta las selecciones fuera del filtro", () => {
  const matriz = [
    { area: "Lugares", nombre: "Lugares de Predicación", acciones: {ver: lugarPredicacion} },
    { area: "Lugares", nombre: "Lugares de Exhibidores", acciones: {ver: lugarExhibidores} },
  ];
  const especiales = [{ area: "Reuniones", nombre: "Retirar programa", codigo: "reuniones.retirar_programa" }];
  const d = { matriz, especiales };
  const marcados = new Set([lugarPredicacion, especiales[0].codigo]);
  assert.deepEqual(filtrarPermisos(d, "predicacion VER", marcados).matriz, [matriz[0]]);
  assert.deepEqual(filtrarPermisos(d, "programa", marcados).especiales, especiales);
  assert.deepEqual(filtrarPermisos(d, "exhibidores", marcados).matriz, []);
  assert.deepEqual(filtrarPermisos(d, "", null), d);
  assert.deepEqual([...marcados], [lugarPredicacion, especiales[0].codigo]);
  assert.equal(etiquetaPermiso(d, lugar), "Ver · Lugares de Predicación y Exhibidores");
});
const partes = ["parte", "asignacion", "apoyo"].flatMap(modelo =>
  ["view", "add", "change"].map(accion => `reuniones.${accion}_${modelo}`));
const comunes = ["reuniones.view_reunion", personas, ...partes];
const reuniones = {
  id: "reuniones", nombre: "Reuniones",
  crear: ["reuniones.add_reunion", ...comunes],
  editar: ["reuniones.change_reunion", ...comunes],
  publicar: "reuniones.publicar_reunion", retirar: "reuniones.retirar_programa",
};
const semana = ["predicacion.view_salida", personas, "predicacion.view_territorio", lugarPredicacion];
const salidas = {
  id: "salidas", nombre: "Predicación",
  crear: ["predicacion.add_salida", ...semana, "predicacion.change_salida"],
  editar: ["predicacion.change_salida", ...semana],
  publicar: "predicacion.publicar_salida", retirar: "predicacion.retirar_salidas",
};
const turnos = ["predicacion.view_turnoexhibidor", personas, lugarExhibidores];
const exhibidores = {
  id: "exhibidores", nombre: "Exhibidores",
  crear: ["predicacion.add_turnoexhibidor", ...turnos],
  editar: ["predicacion.change_turnoexhibidor", ...turnos],
  publicar: "predicacion.publicar_turnoexhibidor",
};

function cuenta(id, cambios = {}) {
  return { id, usuario: "cuenta" + id, activo: true, personal: false, superusuario: false,
    roles: [], directos: [], persona: null, version: "prueba", ...cambios };
}

function datos(usuarios = []) {
  const roles = [
    { id: 1, nombre: "Preparación", permisos: reuniones.editar.filter(c => c !== personas) },
    { id: 2, nombre: "Directorio", permisos: [personas, lugarPredicacion] },
    { id: 3, nombre: "Revisión", permisos: [reuniones.publicar, personas] },
  ].map(r => ({ ...r, version: "prueba", adicionales: [], usuarios: usuarios.filter(u => u.roles.includes(r.id)).length }));
  return { actual: 10, roles, usuarios, matriz: [], especiales: [], personas: [], programas: [reuniones, salidas, exhibidores] };
}

test("los permisos compartidos identifican cada origen una vez y el permiso general cubre ambos lugares", () => {
  const u = cuenta(1, { roles: [2, 3], directos: [personas, lugar, lugarPredicacion] });
  const origenes = origenesPermisos(datos(), u);
  assert.deepEqual(origenes.get(personas).slice().sort(), ["Directorio", "Individual", "Revisión"]);
  assert.deepEqual(origenes.get(lugarPredicacion).slice().sort(), ["Directorio", "Individual"]);
  assert.deepEqual(origenes.get(lugarExhibidores), ["Individual"]);
});

test("dos roles y un permiso individual completan un editor sin habilitar los otros", () => {
  const u = cuenta(1, { roles: [1, 2], directos: [reuniones.publicar] });
  const resumen = resumenProgramas(datos(), u);
  assert.deepEqual(resumen.map(p => p.id), ["reuniones", "salidas", "exhibidores"]);
  const [r, ...resto] = resumen;
  assert.ok(r.editar && r.publicar && !r.crear && !r.retirar);
  assert.ok(resto.every(p => !p.crear && !p.editar && !p.publicar && !p.retirar));
});

test("ni Administración ni publicar y retirar suplen un requisito pendiente", () => {
  const u = cuenta(1, { personal: true, roles: [1], directos: [reuniones.publicar, reuniones.retirar] });
  const [incompleta] = resumenProgramas(datos(), u);
  assert.ok(!incompleta.editar && !incompleta.publicar && !incompleta.retirar);
  assert.deepEqual(incompleta.faltantes, [personas]);
  const [completa] = resumenProgramas(datos(), { ...u, roles: [1, 2] });
  assert.ok(completa.editar && completa.publicar && completa.retirar);
});

test("quien solo puede crear necesita publicar por separado y no puede retirar programas existentes", () => {
  const directos = [...reuniones.crear, reuniones.retirar];
  const [borrador] = resumenProgramas(datos(), cuenta(1, { directos }));
  assert.ok(borrador.crear && !borrador.editar && !borrador.publicar && !borrador.retirar);
  const [alta] = resumenProgramas(datos(), cuenta(1, { directos: [...directos, reuniones.publicar] }));
  assert.ok(alta.crear && alta.publicar && !alta.editar && !alta.retirar);
});

test("una autorización de publicación aislada se señala sin sugerir permisos para quien solo lee", () => {
  const u = cuenta(1, { directos: ["reuniones.view_reunion", reuniones.publicar] });
  const [r] = resumenProgramas(datos(), u);
  assert.ok(r.soloPublicar && !r.publicar && !r.editar && !r.crear);
  assert.deepEqual(r.faltantes, []);
});

test("preparar una semana de Predicación requiere editar las salidas existentes", () => {
  const directos = salidas.crear.filter(c => c !== "predicacion.change_salida");
  const [, s] = resumenProgramas(datos(), cuenta(1, { directos }));
  assert.ok(!s.crear && !s.editar);
  assert.deepEqual(s.faltantes, ["predicacion.change_salida"]);
});

test("los lugares de Predicación no habilitan los turnos de Exhibidores y viceversa", () => {
  const comunes = [...salidas.editar, ...exhibidores.editar].filter(c => !c.startsWith(lugar));
  for (const [permiso, predicacion, exhibidor] of [
    [lugarPredicacion, true, false], [lugarExhibidores, false, true], [lugar, true, true],
  ]) {
    const [, s, e] = resumenProgramas(datos(), cuenta(1, { directos: [...comunes, permiso] }));
    assert.equal(s.editar, predicacion);
    assert.equal(e.editar, exhibidor);
  }
});

test("un superusuario activo reúne las acciones aplicables y desactivado no puede ejercer ninguna", () => {
  const u = cuenta(1, { superusuario: true, personal: true, roles: [1, 3] });
  const activos = resumenProgramas(datos(), u);
  assert.ok(activos.every(p => p.crear && p.editar && p.publicar));
  assert.deepEqual(activos.map(p => p.retirar), [true, true, false]);
  const inactivos = resumenProgramas(datos(), { ...u, activo: false });
  assert.ok(inactivos.every(p => !p.crear && !p.editar && !p.publicar && !p.retirar));
});

test("al editar un rol solo pierde acciones quien dependía de él y solo se incluyen sus miembros", () => {
  const usuarios = [
    cuenta(1, { roles: [1, 2], directos: [reuniones.publicar] }),
    cuenta(2, { roles: [1, 2, 3] }),
    cuenta(3, { roles: [1, 2], directos: [personas] }),
    cuenta(4, { roles: [1, 2], activo: false }),
    cuenta(5, { roles: [2], superusuario: true }),
    cuenta(6, { roles: [1, 3] }),
  ];
  const d = datos(usuarios);
  const original = structuredClone(d);
  const impacto = impactoRol(d, d.roles[1], new Set([lugarPredicacion]));
  assert.deepEqual(impacto.map(c => c.usuario.id), [1, 2, 3, 4, 5]);
  assert.ok(impacto[0].pierde.some(p => p.includes("Reuniones · Editar")));
  assert.ok(impacto[0].pierde.some(p => p.includes("Reuniones · Publicar")));
  assert.ok(impacto.every(c => !c.gana.length));
  assert.ok(impacto.slice(1).every(c => !c.pierde.length));
  assert.deepEqual(d, original);
});

test("la vista previa de un permiso nuevo distingue a quien ya lo tenía por otra vía", () => {
  const d = datos([cuenta(1, { roles: [1, 2] }), cuenta(2, { roles: [1, 2, 3] })]);
  const rol = d.roles[0];
  const [nuevo, conserva] = impactoRol(d, rol, new Set([...rol.permisos, reuniones.publicar]));
  assert.ok(nuevo.gana.some(p => p.includes("Reuniones · Publicar")));
  assert.deepEqual(nuevo.pierde, []);
  assert.deepEqual(conserva.gana, []);
  assert.deepEqual(conserva.pierde, []);
});

test("perder la edición de programas existentes conserva la publicación de programas nuevos", () => {
  const d = datos([cuenta(1, { roles: [1, 3], directos: ["reuniones.add_reunion"] })]);
  const rol = d.roles[0];
  const [cambio] = impactoRol(d, rol, new Set(rol.permisos.filter(p => p !== "reuniones.change_reunion")));
  assert.ok(cambio.pierde.includes("Reuniones · Publicar existentes"));
  assert.ok(!cambio.pierde.includes("Reuniones · Publicar nuevos"));
  assert.deepEqual(cambio.gana, []);
});
