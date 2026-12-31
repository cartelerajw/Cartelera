import assert from "node:assert/strict";
import { test } from "node:test";
import { errorFormulario, comprobarRespuestaEdicion, mensajeErrorEdicion, leerTokenCsrf } from "../src/lib/api.ts";
import {
  ERROR_TAMANO_GUIA, MAX_PDF_BYTES, RechazoGuia, altaConfirmada, anioGuia,
  comprobarGuia, enviarGuia, leerRespuestaGuia,
} from "../src/lib/guia.ts";
import { tramosDeSeccion, colorSeccion } from "../src/lib/presentacionReunion.ts";
import { firmaFormulario, firmaReunion, firmaSalidas, horaComparable } from "../src/lib/cambiosEdicion.ts";
import { obtener } from "../src/lib/cartelera.ts";

test("CSRF prioriza la cookie protegida del host al activar sedes", () => {
  const anterior = globalThis.document;
  try {
    globalThis.document = {cookie: "csrftoken=anterior; __Host-csrftoken=vigente"};
    assert.equal(leerTokenCsrf(), "vigente");
    document.cookie = "csrftoken=local";
    assert.equal(leerTokenCsrf(), "local");
    document.cookie = "";
    assert.equal(leerTokenCsrf(), "");
  } finally {
    if (anterior === undefined) delete globalThis.document;
    else globalThis.document = anterior;
  }
});

test("las lecturas explican un fallo de conexión sin mostrar el error técnico", async () => {
  const anterior = globalThis.fetch;
  try {
    globalThis.fetch = async () => { throw new TypeError("Failed to fetch"); };
    await assert.rejects(obtener("/prueba"), /No se pudo conectar con el servidor/);
  } finally { globalThis.fetch = anterior; }
});
test("las lecturas explican JSON inválido y conservan los datos válidos", async () => {
  const anterior = globalThis.fetch;
  try {
    globalThis.fetch = async () => new Response("{", {headers:{"content-type":"application/json"}});
    await assert.rejects(obtener("/prueba"), /información esperada/);
    globalThis.fetch = async () => Response.json({correcto:true});
    assert.deepEqual(await obtener("/prueba"), {correcto:true});
  } finally { globalThis.fetch = anterior; }
});
test("las lecturas conservan la cancelación y los errores de permisos", async () => {
  const anterior = globalThis.fetch;
  const cancelado = new DOMException("Cancelado", "AbortError");
  try {
    globalThis.fetch = async () => { throw cancelado; };
    await assert.rejects(obtener("/prueba"), e => e === cancelado);
    globalThis.fetch = async () => new Response("", {status:403});
    await assert.rejects(obtener("/prueba"), /cuenta que tenga permiso/);
  } finally { globalThis.fetch = anterior; }
});

test("la comparación del formulario no depende del orden de las claves ni del tipo del valor visible", () => {
  const campos = [{nombre:"orden",tipo:"number"},{nombre:"persona",tipo:"select"}];
  assert.equal(firmaFormulario({orden:2,persona:7},campos),firmaFormulario({persona:"7",orden:"2"},campos));
});

test("las horas solo omiten segundos y fracciones exactamente cero", () => {
  for (const hora of ["10:00","10:00:00","10:00:00.000000"]) assert.equal(horaComparable(hora),"10:00");
  assert.equal(horaComparable("10:00:01"),"10:00:01");
  assert.equal(horaComparable("10:00:00.000001"),"10:00:00.000001");
  const campos=[{nombre:"hora",tipo:"time"}];
  assert.notEqual(firmaFormulario({hora:"10:00:00.000001"},campos),firmaFormulario({hora:"10:00"},campos));
});

test("las selecciones múltiples comparan sus valores sin mutar ni eliminar duplicados", () => {
  const campos=[{nombre:"territorios",tipo:"multiple"}];
  const ids=Object.freeze([2,1]);
  assert.equal(firmaFormulario({territorios:ids},campos),firmaFormulario({territorios:["1","2"]},campos));
  assert.deepEqual(ids,[2,1]);
  assert.notEqual(firmaFormulario({territorios:[1,1]},campos),firmaFormulario({territorios:[1]},campos));
});

test("los textos conservan espacios y los números no pierden precisión en la comparación", () => {
  const campos=[{nombre:"notas",tipo:"textarea"},{nombre:"coordenada",tipo:"number"}];
  assert.notEqual(firmaFormulario({notas:"Tema"},campos),firmaFormulario({notas:"Tema "},campos));
  assert.notEqual(firmaFormulario({coordenada:"1.00000000000000001"},campos),firmaFormulario({coordenada:"1.00000000000000002"},campos));
});

test("las clasificaciones Por definir, Opcional y Necesario no se confunden", () => {
  const campos=[{nombre:"requerido",tipo:"select"}];
  const firmas=["unknown","false","true"].map(requerido=>firmaFormulario({requerido},campos));
  assert.equal(new Set(firmas).size,3);
});

test("los campos no descritos en los metadatos tampoco se ignoran", () => {
  assert.notEqual(firmaFormulario({extra:"a"},[]),firmaFormulario({extra:"b"},[]));
  assert.notEqual(firmaFormulario({extra:null},[]),firmaFormulario({extra:undefined},[]));
});

test("los controles vacíos y casillas comparan el estado que presentan al usuario", () => {
  const campos=[{nombre:"nombre",tipo:"text"},{nombre:"activo",tipo:"checkbox"},{nombre:"territorios",tipo:"multiple"}];
  assert.equal(firmaFormulario({},campos),firmaFormulario({nombre:"",activo:false,territorios:[]},campos));
  assert.notEqual(firmaFormulario({activo:false},campos),firmaFormulario({activo:true},campos));
});

test("las salidas conservan su orden pero no dependen del orden de territorios o claves", () => {
  const fila=Object.freeze({id:1,hora:"10:00:00",territorios:Object.freeze([2,1]),conductor:4,notas:"Nota"});
  assert.equal(firmaSalidas([fila]),firmaSalidas([{notas:"Nota",conductor:4,territorios:[1,2],hora:"10:00",id:1}]));
  assert.deepEqual(fila.territorios,[2,1]);
  const otra={...fila,id:2};
  assert.notEqual(firmaSalidas([fila,otra]),firmaSalidas([otra,fila]));
});

test("los cambios reales de participantes, notas privadas y territorios siguen detectándose", () => {
  const fila={id:1,hora:"10:00",territorios:[1],conductor:4,notas_privadas:"PRUEBA FICTICIA"};
  for (const cambio of [{conductor:5},{notas_privadas:"OTRA PRUEBA"},{territorios:[2]},{hora:"10:01"}])
    assert.notEqual(firmaSalidas([fila]),firmaSalidas([{...fila,...cambio}]));
});

test("las reuniones conservan diferencias de duración, clasificación y orden", () => {
  const parte={titulo:"Parte",duracion_minutos:5,asignaciones:[{requerido:null,persona:null}]};
  const doc={hora:"19:30:00",partes:[parte,{...parte,titulo:"Otra"}]};
  assert.equal(firmaReunion(doc),firmaReunion({...doc,hora:"19:30"}));
  const restaurada = { asignaciones: [{ persona: null, requerido: null }], duracion_minutos: 5, titulo: "Parte" };
  assert.equal(firmaReunion(doc), firmaReunion({ ...doc, partes: [restaurada, doc.partes[1]] }));
  for(const partes of [[{...parte,duracion_minutos:null},doc.partes[1]],
    [{...parte,asignaciones:[{requerido:false,persona:null}]},doc.partes[1]], [...doc.partes].reverse()])
    assert.notEqual(firmaReunion(doc),firmaReunion({...doc,partes}));
});

test("fallos de conexión conservan una advertencia comprensible sin afirmar que no se guardó", () => {
  const texto = mensajeErrorEdicion(new TypeError("Failed to fetch"));
  assert.match(texto, /No se pudo confirmar el guardado/);
  assert.match(texto, /Tus cambios siguen en esta pantalla/);
  assert.match(texto, /revisa si se guardaron/);
  assert.doesNotMatch(texto, /Failed to fetch/);
});

test("JSON malformado no muestra fragmentos de respuesta ni excepciones técnicas", () => {
  const texto = mensajeErrorEdicion(new SyntaxError("Unexpected token < PRIVADO_FICTICIO"));
  assert.match(texto, /No se pudo confirmar/);
  assert.doesNotMatch(texto, /PRIVADO_FICTICIO|Unexpected token/);
});

test("respuestas HTML de sesión se explican sin mostrar su contenido", () => {
  for (const status of [401, 403]) {
    assert.throws(() => comprobarRespuestaEdicion(new Response("<html>PRIVADO_FICTICIO</html>", {
      status, headers: { "Content-Type": "text/html" },
    })), /Tu sesión o tus permisos/);
  }
});

test("HTML de error o éxito aparente nunca confirma una escritura", () => {
  for (const status of [200, 500, 502, 503]) {
    assert.throws(() => comprobarRespuestaEdicion(new Response("<html>PRIVADO_FICTICIO</html>", {
      status, headers: { "Content-Type": "text/html" },
    })), /No se pudo confirmar el guardado/);
  }
});

test("JSON de validación y conflicto permanece disponible para los editores", async () => {
  for (const status of [200, 400, 403, 409]) {
    const response = Response.json({ detail: "Mensaje específico del servidor" }, { status });
    assert.doesNotThrow(() => comprobarRespuestaEdicion(response));
    assert.equal((await response.json()).detail, "Mensaje específico del servidor");
  }
});

test("los mensajes específicos del servidor se conservan y los errores desconocidos tienen alternativa", () => {
  assert.equal(mensajeErrorEdicion(new Error("Otra persona modificó el programa.")), "Otra persona modificó el programa.");
  for (const error of [undefined, null, "", new Error("")])
    assert.match(mensajeErrorEdicion(error), /No se pudo confirmar el guardado/);
});

test("los tramos no reordenan ni fusionan secciones separadas y conservan excepciones", () => {
  const partes = ["Apertura", "Tesoros de la Biblia", "Tesoros de la Biblia", "Excepción", "Tesoros de la Biblia", "", "Cierre"].map((seccion,id)=>Object.freeze({id,seccion}));
  const tramos = tramosDeSeccion(Object.freeze(partes).slice());
  assert.deepEqual(tramos.map(t=>t.nombre), ["Apertura","Tesoros de la Biblia","Excepción","Tesoros de la Biblia","Sin sección","Cierre"]);
  assert.deepEqual(tramos.flatMap(t=>t.partes), partes);
  assert.equal(tramos[1].partes[0], partes[1]);
});

test("las secciones desconocidas son neutras y el color no se deduce del título", () => {
  assert.equal(colorSeccion("Tesoros de la Biblia"), "tesoros");
  assert.equal(colorSeccion("SEAMOS MEJORES MAESTROS"), "maestros");
  assert.equal(colorSeccion("Nuestra vida cristiana"), "vida-cristiana");
  assert.equal(colorSeccion("Actividad excepcional"), "neutral");
  assert.deepEqual(tramosDeSeccion([]), []);
});

test("los errores anidados conservan la posición real aunque haya filas válidas", () => {
  assert.equal(errorFormulario({ partes: [{}, { asignaciones: [{ persona: ["Selecciona una persona."] }] }] }),
    "Actividad 2 · Puesto 1 · Participante: Selecciona una persona.");
});

test("varios errores de salidas aparecen en líneas separadas", () => {
  assert.equal(errorFormulario({ filas: [{ hora: ["Completa la hora."], conductor: ["Selecciona conductor."] }, {}, { territorios: ["Selecciona un territorio."] }] }),
    "Salida 1 · Hora: Completa la hora.\nSalida 1 · Conductor: Selecciona conductor.\nSalida 3 · Territorios: Selecciona un territorio.");
});

test("errores generales y conflictos mantienen el mensaje del servidor", () => {
  assert.equal(errorFormulario({ non_field_errors: ["Revisa el programa."] }), "Revisa el programa.");
  assert.equal(errorFormulario({ detail: "Otra persona modificó el programa." }), "Otra persona modificó el programa.");
  assert.equal(errorFormulario({ apoyos: [{ non_field_errors: ["Función repetida."] }] }), "Apoyo 1: Función repetida.");
});

test("valores vacíos o inesperados ofrecen una explicación utilizable", () => {
  for (const valor of [null, {}, [], { partes: [{}, {}] }, 7])
    assert.equal(errorFormulario(valor), "No se pudo guardar. Revisa el formulario.");
});

test("la Guía conserva el límite de 10 MiB y explica un 413 JSON o HTML", async () => {
  assert.equal(MAX_PDF_BYTES, 10485760);
  for (const tipo of ["application/json", "text/html"]) {
    const r = new Response("rechazado por proxy", { status: 413, headers: { "content-type": tipo } });
    await assert.rejects(leerRespuestaGuia(r), { message: ERROR_TAMANO_GUIA });
  }
});

test("la Guía conserva errores JSON y no interpreta HTML como JSON", async () => {
  await assert.rejects(leerRespuestaGuia(new Response(JSON.stringify(["El archivo no es un PDF."]),
    { status: 400, headers: { "content-type": "application/json" } })), { message: "El archivo no es un PDF." });
  await assert.rejects(leerRespuestaGuia(new Response("<html>Error</html>",
    { status: 502, headers: { "content-type": "text/html" } })), /Comprueba la conexión/);
  assert.deepEqual(await leerRespuestaGuia(new Response('{"semanas":[]}',
    { headers: { "content-type": "application/json" } })), { semanas: [] });
});

test("el año sugerido reconoce una edición en español y sus copias, sin adivinar fechas", () => {
  assert.equal(anioGuia("mwb_S_202703.pdf"), "2027");
  assert.equal(anioGuia("MWB_s_202612 (1).PDF"), "2026");
  for (const nombre of ["enero 2027.pdf", "mwb_S_202700.pdf", "mwb_S_202713.pdf", "mwb_S_20270305.pdf"])
    assert.equal(anioGuia(nombre), undefined);
});

test("la Guía separa el análisis de la creación y envía solo las semanas confirmadas", async () => {
  const anterior = globalThis.document;
  const peticion = globalThis.fetch;
  const signal = new AbortController().signal;
  const pdf = new File(["%PDF-ficticio"], "mwb_S_202703.pdf", { type: "application/pdf" });
  const seleccion = [{ inicio: "2027-03-01", fecha: "2027-03-05", hora: "19:30" }];
  const revision = "revision-ficticia";
  const solicitudes = [];
  try {
    globalThis.document = { cookie: "csrftoken=ficticio" };
    globalThis.fetch = async (ruta, opciones) => {
      assert.equal(ruta, "/api/editores/reuniones/guia/");
      assert.equal(opciones.method, "POST");
      assert.equal(opciones.headers["X-CSRFToken"], "ficticio");
      assert.equal(opciones.signal, signal);
      solicitudes.push(Object.fromEntries(opciones.body));
      return Response.json({ revision });
    };
    await assert.rejects(enviarGuia({ size: MAX_PDF_BYTES + 1 }, "2027", signal), { message: ERROR_TAMANO_GUIA });
    assert.equal(solicitudes.length, 0);
    await enviarGuia(pdf, "2027", signal);
    assert.deepEqual(solicitudes[0], { archivo: pdf, anio: "2027" });
    await enviarGuia(pdf, "2027", signal, { revision, seleccion, minutosIntermedia: "" });
    const lote = { archivo: pdf, anio: "2027", accion: "crear", revision, seleccion: JSON.stringify(seleccion) };
    assert.deepEqual(solicitudes[1], lote);
    await enviarGuia(pdf, "2027", signal, { revision, seleccion, minutosIntermedia: "3" });
    assert.deepEqual(solicitudes[2], { ...lote, minutos_intermedia: "3" });
  } finally {
    globalThis.fetch = peticion;
    if (anterior === undefined) delete globalThis.document;
    else globalThis.document = anterior;
  }
});

const loteGuia = {
  revision: "revision-ficticia",
  seleccion: [
    { inicio: "2027-03-01", fecha: "2027-03-02", hora: "19:30" },
    { inicio: "2027-03-08", fecha: "2027-03-09", hora: "20:00" },
  ],
  minutosIntermedia: "3",
};
const altaGuia = { creados: 2, programas: [{ id: 7, fecha: "2027-03-02" }, { id: 8, fecha: "2027-03-09" }] };

test("comprobar la Guía conserva la selección sin reenviar el PDF ni el año", async () => {
  const anterior = globalThis.document;
  const peticion = globalThis.fetch;
  const signal = new AbortController().signal;
  try {
    globalThis.document = { cookie: "csrftoken=ficticio" };
    for (const status of [202, 200]) {
      const datos = status === 202 ? { pendiente: true } : altaGuia;
      globalThis.fetch = async (ruta, opciones) => {
        assert.equal(ruta, "/api/editores/reuniones/guia/");
        assert.equal(opciones.method, "POST");
        assert.equal(opciones.headers["X-CSRFToken"], "ficticio");
        assert.equal(opciones.signal, signal);
        assert.deepEqual(Object.fromEntries(opciones.body), {
          accion: "comprobar", revision: loteGuia.revision,
          seleccion: JSON.stringify(loteGuia.seleccion), minutos_intermedia: "3",
        });
        return Response.json(datos, { status });
      };
      assert.deepEqual(await comprobarGuia(loteGuia, signal), datos);
    }
  } finally {
    globalThis.fetch = peticion;
    if (anterior === undefined) delete globalThis.document;
    else globalThis.document = anterior;
  }
});

test("la Guía solo confirma un borrador distinto por cada fecha seleccionada", () => {
  assert.equal(altaConfirmada(altaGuia, loteGuia), true);
  const [primero, segundo] = altaGuia.programas;
  for (const datos of [null, { pendiente: true }, { ...altaGuia, creados: 1 }, { creados: 2, programas: [primero] }])
    assert.equal(altaConfirmada(datos, loteGuia), false);
  for (const otro of [null, { ...segundo, id: primero.id }, { ...segundo, id: 0 },
    { ...segundo, fecha: primero.fecha }, { ...segundo, fecha: "2027-03-16" }])
    assert.equal(altaConfirmada({ creados: 2, programas: [primero, otro] }, loteGuia), false);
});

test("la Guía distingue un rechazo explícito de un guardado sin confirmar", async () => {
  const anterior = globalThis.document;
  const peticion = globalThis.fetch;
  const pdf = new File(["%PDF-ficticio"], "mwb_S_202703.pdf");
  const crear = () => enviarGuia(pdf, "2027", new AbortController().signal, loteGuia);
  try {
    globalThis.document = { cookie: "csrftoken=ficticio" };
    for (const status of [400, 403, 409, 413]) {
      globalThis.fetch = async () => Response.json({ detail: "Selección rechazada." }, { status });
      await assert.rejects(crear(), RechazoGuia);
    }
    for (const status of [408, 500, 502, 504]) {
      globalThis.fetch = async () => Response.json({ detail: "Error del servidor." }, { status });
      await assert.rejects(crear(), e => !(e instanceof RechazoGuia));
    }
    globalThis.fetch = async () => new Response("<html>Proxy</html>");
    await assert.rejects(crear(), e => !(e instanceof RechazoGuia));
  } finally {
    globalThis.fetch = peticion;
    if (anterior === undefined) delete globalThis.document;
    else globalThis.document = anterior;
  }
});
