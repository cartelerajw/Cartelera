// Playwright CLI en panel local autenticado. Geometría ficticia y sin escrituras.
async page => {
  const origen = new URL(page.url()).origin;
  if (!["http://127.0.0.1:4173","http://127.0.0.1:18473"].includes(origen)) throw Error("Solo prueba local");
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
    await tab.route("**/api/editores/limites/", route => {
      if (route.request().method() === "GET") return route.fulfill({json:{revision:"prueba", piezas}});
      if (route.request().postDataJSON().confirmar) return route.abort();
      return route.fulfill({status:400, json:{
        detail:"Se superponen los territorios A y B.",
        conflicto:{piezas:["t1","t2"], zona:{type:"MultiPolygon", coordinates:[piezas[0].geometria.coordinates]}},
      }});
    });
    await boton("Editar límites").click();
    await mapa.getByLabel("Territorio o manzana").selectOption({index:1});
    await juntos.click();
    await tab.keyboard.press("Delete");
    await boton("Guardar límites").click();
    await boton("Ver cruce").click();
    comprobar("El mapa marca la zona afectada", await mapa.locator(".limites-cruce").count() === 1);
    await boton("Cerrar").click();
    comprobar("La confirmación de salida oculta el error", await mapa.getByRole("alert").count() === 0);
    await boton("Seguir editando").click();
    comprobar("Se conserva el error al retomar", await boton("Ver cruce").isVisible());
    await boton("Deshacer").click();
    comprobar("Al deshacer se limpia la marca", await mapa.locator(".limites-cruce").count() === 0);
    await boton("Cerrar").click();

    const manzanas = piezas.map((p, i) => ({...p,id:"m"+(i+1),letras:["X"],puntos:[i+1]}));
    let simulaciones = 0;
    await tab.route("**/api/editores/limites/", route => {
      if (route.request().method() === "GET") return route.fulfill({json:{
        revision:"prueba", piezas:manzanas, alta_manzana:true, alta_territorio:true,
      }});
      const {confirmar,pasos} = route.request().postDataJSON();
      if (confirmar || pasos[0].accion !== "dibujar") return route.abort();
      simulaciones++;
      const [a,b,c] = pasos[0].trazo;
      const mitad = p => p.map((n,i) => (n + c[i])/2);
      return route.fulfill({status:400, json:{
        detail:"Se superponen dos manzanas.",
        conflicto:{piezas:["n1","m1"], zona:{type:"MultiPolygon", coordinates:[[[mitad(a),mitad(b),c,mitad(a)]]]},
          recorte:[a,b,mitad(b),mitad(a)]},
      }});
    });
    await tab.setViewportSize({width:390,height:844});
    await boton("Editar límites").click();
    await mapa.locator("path.leaflet-interactive").first().click();
    const selector = mapa.getByLabel("Territorio o manzana");
    comprobar("Un toque elige la manzana", await selector.inputValue() === "m1");
    comprobar("Los controles caben en móvil", await mapa.locator("header,footer").evaluateAll(els =>
      els.every(el => el.scrollWidth <= el.clientWidth && el.scrollHeight <= el.clientHeight)));
    await boton("Renombrar").click();
    comprobar("La etiqueta queda lista para editar", await mapa.getByLabel("Etiqueta nueva").evaluate(el =>
      el.value === "X" && el === document.activeElement && el.selectionStart === 0 && el.selectionEnd === 1));
    await tab.keyboard.press("Escape");
    comprobar("Escape vuelve al mapa sin pedir descartar una herramienta intacta", await boton("Trasladar").isVisible());
    await boton("Trasladar").click();
    comprobar("El traslado parte de la selección", (await mapa.getByRole("status").innerText()).includes("A · X"));
    await boton("Cancelar").click();
    await boton("Ver perímetro").click();
    comprobar("Se puede volver al territorio", await selector.inputValue() === "p1");
    await boton("Dibujar manzana").click();
    await mapa.getByLabel("Letra nueva").fill("Y");
    const lienzo = mapa.locator(".leaflet-container");
    for (const [x,y] of [[90,140],[220,130],[180,260]]) await lienzo.click({position:{x,y}});
    await boton("Aplicar al borrador").click();
    await boton("Recortar zona roja").click();
    const trazo = mapa.locator(".limite-punto.trazo");
    comprobar("El recorte modifica solo el dibujo", await trazo.count() === 4 && simulaciones === 1);
    await boton("Deshacer recorte").click();
    comprobar("Deshacer recupera los puntos y la etiqueta", await trazo.count() === 3 &&
      await mapa.getByLabel("Letra nueva").inputValue() === "Y" && simulaciones === 1);
    return casos;
  } finally {
    await tab.close();
  }
}
