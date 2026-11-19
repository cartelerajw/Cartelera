// Requiere contexto anónimo nuevo del entorno técnico. Solo lecturas HTTP.
async (page) => {
  const origen = new URL(page.url()).origin;
  if (origen !== "http://127.0.0.4:18004") throw Error("Solo entorno ficticio");
  const resultados = [],
    errores = [];
  page.on("pageerror", (e) => errores.push(e.message));
  const ok = (caso, valor) => {
    if (!valor) throw Error(caso);
    resultados.push({ caso, resultado: "APROBADO" });
  };
  const sesion = await page.request.get(`${origen}/api/sesion/`);
  const datosSesion = await sesion.json();
  if (datosSesion.autenticado) throw Error("La prueba requiere sesión anónima");
  for (const endpoint of [
    "salidas",
    "reuniones",
    "limpieza",
    "grupos",
    "precursores",
    "responsabilidades",
    "territorios",
  ]) {
    const r = await page.request.get(
      `${origen}/api/${endpoint}/?desde=2026-11-01&hasta=2026-11-30`,
    );
    ok(`${endpoint}: consulta pública accesible`, r.status() === 200);
    const texto = JSON.stringify(await r.json());
    ok(
      `${endpoint}: sin campos privados estructurados`,
      ![
        "notas_privadas",
        "telefono_conductor",
        "telefono_auxiliar",
        "acceso_virtual",
      ].some((c) => texto.includes(`"${c}":`)),
    );
  }
  for (const ruta of [
    "panel/",
    "editores/reuniones/",
    "editores/predicacion/",
    "borradores/",
    "mi-ficha/",
    "territorios/actividad/",
    "personas/1/asignaciones/",
    "salidas/1/telefonos/",
    "privado/salidas/1/",
  ]) {
    const r = await page.request.get(`${origen}/api/${ruta}`);
    ok(`${ruta}: acceso anónimo rechazado`, r.status() === 403);
  }
  const pdf = await page.request.get(
    `${origen}/api/salidas/pdf/?desde=2026-11-01&hasta=2026-11-30`,
  );
  const bytes = await pdf.body();
  ok(
    "PDF público generado",
    pdf.status() === 200 &&
      pdf.headers()["content-type"].includes("application/pdf") &&
      bytes.subarray(0, 5).toString() === "%PDF-",
  );
  for (const ancho of [1280, 390]) {
    await page.setViewportSize({
      width: ancho,
      height: ancho === 390 ? 844 : 900,
    });
    for (const seccion of [
      "inicio",
      "entre-semana",
      "reunion-publica",
      "predicacion",
      "territorios",
      "limpieza",
      "grupos",
      "precursores",
      "responsabilidades",
      "apoyo",
    ]) {
      await page.goto(
        `${origen}/?consulta-cierre=${ancho}-${seccion}#${seccion}`,
      );
      await page
        .locator("main h1")
        .waitFor({ state: seccion === "territorios" ? "attached" : "visible" });
      if (seccion !== "inicio")
        await page.waitForFunction(
          () =>
            !document
              .querySelector('main [role="status"]')
              ?.textContent?.includes("Cargando información"),
        );
      ok(
        `${seccion}/${ancho}: sin herramientas de edición`,
        (await page.locator(".admin-figma,.admin-lapiz").count()) === 0,
      );
      ok(
        `${seccion}/${ancho}: sin desbordamiento`,
        await page.evaluate(
          () => document.documentElement.scrollWidth <= innerWidth,
        ),
      );
      ok(
        `${seccion}/${ancho}: sin error de consulta`,
        (await page.locator('main [role="alert"]').count()) === 0,
      );
    }
  }
  ok("Sin excepciones JavaScript", errores.length === 0);
  return resultados;
};
