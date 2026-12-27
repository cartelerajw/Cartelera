// Playwright CLI sobre la compilación local. Simula sesión, carga lenta, error y reintento.
async (page) => {
  const { origin, hostname } = new URL(page.url());
  if (hostname !== "127.0.0.1") throw Error("Solo prueba local");
  const resultados = [];
  let responder;
  const sesion = {
    autenticado: false,
    cartelera: {
      nombre: "Prueba", siglas: "CD", zona: "America/Montevideo",
      entre_semana: "19:30", publica: "10:00", salidas: [],
    },
  };
  await page.route("**/api/**", async route => {
    const url = new URL(route.request().url());
    if (url.origin !== origin || route.request().method() !== "GET") return route.abort();
    if (url.pathname === "/api/sesion/") return route.fulfill({ json: sesion });
    if (url.pathname !== "/api/territorios/") return route.abort();
    if (responder) {
      await responder;
      return route.fulfill({ status: 503, json: {} });
    }
    return route.fulfill({ json: { resultados: [], pagina: 1, hay_mas: false } });
  });
  async function comprobar(rol) {
    const aviso = page.locator(".mapa-aviso").and(page.getByRole(rol));
    await aviso.waitFor({ timeout: 4000 });
    const contraste = await aviso.evaluate(el => {
      const estilo = getComputedStyle(el);
      function luminancia(rgb) {
        const [r, g, b] = rgb.match(/\d+/g).map(n => {
          const x = Number(n) / 255;
          return x <= 0.04045 ? x / 12.92 : ((x + 0.055) / 1.055) ** 2.4;
        });
        return 0.2126 * r + 0.7152 * g + 0.0722 * b;
      }
      const a = luminancia(estilo.color), b = luminancia(estilo.backgroundColor);
      const rect = el.getBoundingClientRect();
      if (rect.left < 0 || rect.right > innerWidth || rect.bottom > innerHeight)
        throw Error("Aviso fuera de pantalla");
      return (Math.max(a, b) + 0.05) / (Math.min(a, b) + 0.05);
    });
    if (contraste < 4.5) throw Error(rol + " sin contraste suficiente");
    return contraste.toFixed(1);
  }
  for (const width of [1280, 360]) {
    await page.setViewportSize({ width, height: 760 });
    for (const tema of ["oscuro", "claro", "alto-contraste"]) {
      await page.evaluate(t => {
        localStorage.setItem("cartelera-tema", t === "claro" ? "claro" : "oscuro");
        localStorage.setItem("contraste", String(t === "alto-contraste"));
      }, tema);
      let liberar;
      responder = new Promise(resolve => { liberar = resolve; });
      await page.goto(origin + "/?prueba=" + tema + "#territorios");
      const carga = await comprobar("status");
      liberar();
      const error = await comprobar("alert");
      responder = null;
      await page.getByRole("button", { name: "Reintentar", exact: true }).click();
      await page.locator(".consulta-mapa .vacio").waitFor({ timeout: 4000 });
      if (await page.locator(".mapa-aviso").count()) throw Error("Aviso persistente");
      resultados.push({ width, tema, carga, error });
    }
  }
  return resultados;
}
