// Playwright CLI en panel local autenticado. Geometría ficticia y sin escrituras.
async page => {
  const origen = new URL(page.url()).origin;
  if (origen !== "http://127.0.0.1:4173") throw Error("Solo prueba local");
  const tab = await page.context().newPage();
  const casos = [];
  const comprobar = (texto, pasa) => {
    if (!pasa) throw Error(texto);
    casos.push(texto);
  };
  try {
    tab.setDefaultTimeout(5000);
    const boton = name => tab.getByRole("button", {name,exact:true});
    const piezas = [
      [[0,0],[.3,0],[.31,0],[.6,0],[1,0],[1,.5],[1,1],[.5,1],[0,1],[0,.6],[0,0]],
      [[1,0],[2,0],[2,1],[1,1],[1,.5],[1,0]],
    ].map((aro,i) => ({
      id:"t"+(i+1),territorio:i+1,codigo:i?"B":"A",letras:[],editable:true,
      color:i?"#dfbd67":"#76a5d9", geometria:{type:"Polygon",
        coordinates:[aro.map(([x,y]) => [-56+x/1000,-34+y/1000])]},
    }));
    let solicitudes = 0;
    await tab.route("**/tile.openstreetmap.org/**", route => route.fulfill({
      contentType:"image/svg+xml",
      body:'<svg xmlns="http://www.w3.org/2000/svg" width="256" height="256"></svg>',
    }));
    await tab.route("**/api/**", route => {
      if (route.request().method() !== "GET") {
        solicitudes++;
        return route.abort();
      }
      if (route.request().url().endsWith("/api/editores/limites/")) {
        return route.fulfill({json:{revision:"prueba", piezas}});
      }
      return route.continue();
    });
    await tab.setViewportSize({width:1280,height:830});
    await tab.goto(origen+"/panel/");
    await tab.getByRole("searchbox",{name:"Buscar una tarea"}).fill("territorios");
    await boton("Territorios").click();
    await boton("Editar límites").click();
    const mapa = tab.locator("dialog.editor-limites");
    const puntos = mapa.locator(".limite-punto:not(.intermedio)");
    const juntos = mapa.locator('.limite-punto[data-cantidad="2"]');
    await mapa.getByLabel("Territorio o manzana").selectOption({index:1});
    await boton("Borrar puntos").click();
    await juntos.waitFor();
    const cantidad = await puntos.count();
    await mapa.locator(".protegido").first().click();
    comprobar("El cruce protegido explica el bloqueo", (await mapa.getByRole("alert").innerText()).includes("cruce"));
    await juntos.click();
    comprobar("Se retira solo uno de los dos puntos agrupados", !await juntos.count() && await puntos.count() === cantidad);
    await puntos.nth(1).click();
    await puntos.nth(1).click();
    comprobar("Se pueden quitar varios puntos seguidos", await puntos.count() === cantidad-2);
    await boton("Terminar de borrar").click();
    await puntos.first().click();
    await tab.keyboard.press("Delete");
    comprobar("Supr elimina el punto seleccionado", await puntos.count() === cantidad-3);
    await tab.keyboard.press("Control+z");
    comprobar("Deshacer recupera el vértice", await puntos.count() === cantidad-2);
    await tab.keyboard.press("Control+Shift+z");
    comprobar("Rehacer repite la operación", await puntos.count() === cantidad-3);
    await boton("Cerrar").click();
    await boton("Descartar").click();
    comprobar("Editar y descartar no envía solicitudes de escritura ni validación", solicitudes === 0);
    return casos;
  } finally {
    await tab.close();
  }
};
