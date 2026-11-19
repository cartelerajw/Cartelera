// Catálogo sintético en respuestas de lectura; ninguna escritura llega al servidor.
async (page) => {
  const origen = new URL(page.url()).origin;
  if (origen !== "http://127.0.0.4:18004") throw Error("Solo entorno ficticio");
  const resultados = [];
  const ok = (caso, valor) => {
    if (!valor) throw Error(caso);
    resultados.push({ caso, resultado: "APROBADO" });
  };
  let escrituras = 0;
  await page.route("**/api/panel/**", async (route) => {
    if (route.request().method() !== "GET") {
      escrituras++;
      return route.abort();
    }
    const respuesta = await route.fetch();
    if (!route.request().url().includes("/grupos/?"))
      return route.fulfill({ response: respuesta });
    const datos = await respuesta.json();
    datos.campos.find((c) => c.nombre === "superintendente").opciones =
      Array.from({ length: 60 }, (_, i) => ({
        valor: String(20000 + i),
        etiqueta: i === 0 ? "Ángela Ficticia" : `Persona ficticia ${i}`,
      }));
    datos.registros[0].datos.superintendente = 20000;
    return route.fulfill({ response: respuesta, json: datos });
  });
  await page.goto(`${origen}/panel/`);
  await page.getByRole("button", { name: "Grupos", exact: true }).click();
  await page.locator(".admin-lapiz").first().click();
  const buscar = page.getByLabel("Buscar en superintendente", { exact: true });
  const select = page.locator("#panel-superintendente");
  const selector = select.locator("..");
  await buscar.fill("SIN COINCIDENCIAS FICTICIAS");
  const estado = selector.getByRole("status");
  await estado.waitFor();
  ok(
    "Se informa ausencia de coincidencias",
    (await estado.innerText()).includes("No hay coincidencias."),
  );
  ok(
    "Se explica la conservación de la selección",
    (await estado.innerText()).includes("La selección actual se conserva"),
  );
  ok(
    "Buscar no desasigna a la persona",
    (await select.inputValue()) === "20000",
  );
  ok(
    "El resultado está asociado a la búsqueda y al control",
    (await buscar.getAttribute("aria-describedby")) ===
      (await estado.getAttribute("id")) &&
      (await select.getAttribute("aria-describedby")).includes(
        await estado.getAttribute("id"),
      ),
  );
  await buscar.fill("  angela ficticia  ");
  ok(
    "Busca sin acentos y omite espacios exteriores",
    (await select.locator("option").count()) === 2,
  );
  ok(
    "Cuenta coincidencias y no muestra conservación innecesaria",
    (await estado.innerText()).trim() === "1 opción coincide.",
  );
  await buscar.fill("Persona ficticia 25");
  ok(
    "La selección anterior permanece disponible junto al resultado",
    (await select.locator("option").count()) === 3,
  );
  await select.selectOption("20025");
  ok(
    "Se puede elegir la coincidencia",
    (await select.inputValue()) === "20025",
  );
  await buscar.fill("");
  ok(
    "Limpiar restaura todas las opciones",
    (await select.locator("option").count()) === 61 &&
      (await selector.getByRole("status").count()) === 0,
  );
  await page.setViewportSize({ width: 390, height: 844 });
  await buscar.fill("inexistente");
  ok(
    "La explicación funciona en móvil",
    (await estado.isVisible()) && (await select.inputValue()) === "20025",
  );
  ok("Sin escrituras", escrituras === 0);
  return resultados;
};
