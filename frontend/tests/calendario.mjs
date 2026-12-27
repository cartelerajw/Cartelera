import assert from "node:assert/strict";
import { test } from "node:test";
import { configurarCartelera, perfil, fechaLegible, fechaLocal, obtenerPaginas, periodoMes, sumarDias } from "../src/lib/cartelera.ts";

test("Exhibidores recupera un turno repartido en dos páginas sin perder el período", async t => {
  const ruta = "/api/exhibidores/?desde=2027-01-05&hasta=2027-01-06";
  const llamadas = [];
  t.mock.method(globalThis, "fetch", async url => {
    llamadas.push(url);
    const pagina = llamadas.length;
    return Response.json({
      total: 2, pagina, hay_mas: pagina === 1,
      resultados: [{ id: pagina, fecha: "2027-01-05", inicio: "10:00", fin: "11:00", lugar: "Punto " + pagina }],
    });
  });
  const datos = await obtenerPaginas(ruta + "&pagina=1");
  assert.deepEqual(llamadas, [ruta + "&pagina=1", ruta + "&pagina=2"]);
  assert.deepEqual(datos.resultados.map(r => r.lugar), ["Punto 1", "Punto 2"]);
  assert.equal(datos.hay_mas, false);
});

test("el día de la cartelera depende del perfil recibido", () => {
  const anterior = perfil;
  try {
    const instante = new Date("2026-10-13T01:00:00Z");
    configurarCartelera({nombre: "Norte", siglas: "N", zona: "Asia/Tokyo",
      entre_semana: "18:00", publica: "09:00", salidas: ["08:30"]});
    assert.equal(fechaLocal(instante), "2026-10-13");
    assert.throws(() => configurarCartelera({...perfil, zona: "Invalida"}));
    assert.equal(perfil.nombre, "Norte");
    configurarCartelera({...perfil, nombre: "Sur", zona: "America/Montevideo"});
    assert.equal(fechaLocal(instante), "2026-10-12");
  } finally {
    configurarCartelera({...anterior, entre_semana: "19:30", publica: "10:00"});
  }
});

test("el calendario conserva Montevideo aunque el dispositivo tenga otra zona", () => {
  const original = process.env.TZ;
  try {
    for (const zona of ["UTC", "Asia/Tokyo", "Pacific/Kiritimati", "America/Los_Angeles"]) {
      process.env.TZ = zona;
      assert.equal(fechaLocal(new Date("2026-10-13T01:00:00Z")), "2026-10-12", zona);
      assert.equal(fechaLocal(new Date("2026-10-13T03:00:00Z")), "2026-10-13", zona);
      assert.equal(fechaLegible("2026-10-12"), "lunes, 12 de octubre de 2026", zona);
      assert.equal(sumarDias("2024-02-28", 1), "2024-02-29", zona);
      assert.equal(sumarDias("2024-02-28", 2), "2024-03-01", zona);
      assert.equal(sumarDias("2026-12-31", 1), "2027-01-01", zona);
      assert.equal(sumarDias("2026-01-01", -1), "2025-12-31", zona);
      assert.deepEqual(periodoMes("2024-01-31", 1), { desde: "2024-02-01", hasta: "2024-02-29" }, zona);
      assert.deepEqual(periodoMes("2026-12-31", 1), { desde: "2027-01-01", hasta: "2027-01-31" }, zona);
      assert.deepEqual(periodoMes("2026-01-01", -1), { desde: "2025-12-01", hasta: "2025-12-31" }, zona);
    }
  } finally {
    if (original === undefined) delete process.env.TZ;
    else process.env.TZ = original;
  }
});
