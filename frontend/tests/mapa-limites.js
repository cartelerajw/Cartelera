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
    const revisiones = [];
    await tab.route("**/api/editores/limites/", route => {
      if (route.request().method() === "GET") return route.fulfill({json:{
        revision:"prueba", piezas, pasos_normales:1, max_pasos:3, tolerancia_metros:.1,
      }});
      if (route.request().postDataJSON().confirmar) return route.abort();
      revisiones.push(route.request().postDataJSON());
      if (revisiones.at(-1).ampliar_ajuste) {
        return route.fulfill({json:{piezas, avisos:["Vista previa de ajuste de hasta 50 cm"]}});
      }
      return route.fulfill({status:400, json:{
        detail:"Se superponen los territorios A y B.",
        conflicto:{piezas:["t1","t2"], ajuste_opcional_cm:50,
          zona:{type:"MultiPolygon", coordinates:[piezas[0].geometria.coordinates]}},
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
    comprobar("Queda espacio para corregir al alcanzar el límite ordinario",
      (await mapa.locator("footer").innerText()).includes("2 ajustes disponibles") && revisiones[0].ajustar_bordes);
    await boton("Probar ajuste de hasta 50 cm").click();
    await boton("Volver al borrador").waitFor();
    comprobar("Probar ajuste conserva el lote y no guarda", !revisiones[0].ampliar_ajuste && revisiones[1].ampliar_ajuste &&
      !revisiones[1].confirmar && JSON.stringify(revisiones[0].pasos) === JSON.stringify(revisiones[1].pasos));
    await boton("Volver al borrador").click();
    await puntos.nth(1).click();
    await tab.keyboard.press("Delete");
    await mapa.getByLabel("Ajustar a bordes").uncheck();
    await boton("Guardar límites").click();
    await boton("Ver cruce").waitFor();
    comprobar("La revisión conserva el lote y permite desactivar el imán",
      revisiones[2].pasos.length === 2 && !revisiones[2].ajustar_bordes && !revisiones[2].ampliar_ajuste &&
      !await boton("Probar ajuste de hasta 50 cm").count());
    await boton("Deshacer").click();
    comprobar("Al deshacer se limpia la marca", await mapa.locator(".limites-cruce").count() === 0);
    await boton("Deshacer").click();
    await boton("Cerrar").click();

    const manzanas = piezas.map((p, i) => ({...p,id:"m"+(i+1),letras:["X"],puntos:[i+1]}));
    const lotes = [];
    let simulaciones = 0;
    await tab.route("**/api/editores/limites/", route => {
      if (route.request().method() === "GET") return route.fulfill({json:{
        revision:"prueba", piezas:manzanas, alta_manzana:true, alta_territorio:true,
      }});
      const {confirmar,pasos} = route.request().postDataJSON();
      if (!confirmar && pasos.length === 1 && pasos[0].accion === "renombrar_manzana") {
        return route.fulfill({json:{piezas:[{...manzanas[0],letras:[pasos[0].letra]},manzanas[1]]}});
      }
      if (pasos[0].accion === "simplificar_varias") lotes.push(route.request().postDataJSON());
      if (pasos[0].accion === "simplificar_varias" ||
          (!confirmar && pasos.length === 1 && pasos[0].accion === "simplificar" && pasos[0].objetivo === "m1")) {
        const [primera, segunda] = manzanas;
        const aro = primera.geometria.coordinates[0].filter((_,i) => ![1,2,3].includes(i));
        return route.fulfill({json:{revision:"guardado", piezas:[{...primera,geometria:{type:"Polygon",coordinates:[aro]}}, segunda]}});
      }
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
    await boton("← Volver a Administración").click();
    await tab.getByRole("searchbox",{name:"Buscar una tarea"}).fill("");
    comprobar("Administración no duplica el enlace de consulta del mapa",
      await tab.locator('.inicio-administracion a[href$="#territorios"]').count() === 0);
    await boton("Editar mapa").click();
    const zonas = mapa.locator("path.leaflet-interactive");
    await zonas.first().waitFor();
    comprobar("Administración abre directamente el mapa a tamaño real", (await zonas.first().boundingBox()).width > 100);
    await boton("Simplificar varias").click();
    await zonas.first().click();
    await zonas.last().click();
    await zonas.last().click();
    comprobar("Se puede desmarcar una zona", (await mapa.getByRole("status").innerText()).includes("selección · 1"));
    await zonas.last().click();
    await boton("Simplificar selección").click();
    await boton("Deshacer").waitFor();
    comprobar("Dos manzanas en un solo ajuste sin publicar", lotes.length === 1 && !lotes[0].confirmar &&
      lotes[0].pasos.length === 1 && lotes[0].pasos[0].objetivos.join() === "m1,m2");
    await boton("Deshacer").click();
    comprobar("Deshacer revierte el conjunto", await boton("Guardar límites").isDisabled());
    await boton("Rehacer").click();
    await boton("Guardar límites").click();
    await boton("Guardar y continuar").click();
    await mapa.getByText("Cambios guardados.").waitFor();
    comprobar("Guardar y continuar inicia un borrador limpio", lotes[2].confirmar && await boton("Deshacer").isDisabled());
    await boton("Simplificar varias").click();
    await mapa.getByLabel("Tipo de selección").selectOption("p");
    await zonas.first().click();
    await zonas.last().click();
    await boton("Simplificar selección").click();
    await boton("Cerrar").waitFor();
    comprobar("El siguiente lote usa la nueva revisión y los dos perímetros", lotes[3].revision === "guardado" &&
      lotes[3].pasos.length === 1 && lotes[3].pasos[0].objetivos.join() === "p1,p2");
    await boton("Cerrar").click();
    await tab.getByRole("searchbox",{name:"Buscar una tarea"}).fill("territorios");
    await boton("Territorios").click();
    await tab.setViewportSize({width:390,height:844});
    await boton("Editar límites").click();
    await mapa.locator("path.leaflet-interactive").first().click();
    const selector = mapa.getByLabel("Territorio o manzana");
    comprobar("Un toque elige la manzana", await selector.inputValue() === "m1");
    comprobar("Los controles caben en móvil", await mapa.locator("header,footer").evaluateAll(els =>
      els.every(el => el.scrollWidth <= el.clientWidth && el.scrollHeight <= el.clientHeight)));
    await boton("Borrar puntos").click();
    await boton("Manzana siguiente").click();
    comprobar("Se pasa a la siguiente manzana en modo borrado", await selector.inputValue() === "m2" &&
      await boton("Terminar de borrar").isVisible());
    await boton("Manzana anterior").click();
    await boton("Terminar de borrar").click();
    await boton("Simplificar puntos · 10").click();
    await mapa.getByText(/De 10 a 7 puntos/).waitFor();
    comprobar("La simplificación queda en un solo ajuste pendiente", (await mapa.locator("footer").innerText()).includes("Sin guardar · 1 ajuste"));
    await boton("Deshacer").click();
    comprobar("Deshacer recupera todos los puntos", await boton("Simplificar puntos · 10").isVisible() && await boton("Guardar límites").isDisabled());
    await boton("Rehacer").click();
    comprobar("Rehacer recupera la simplificación", (await mapa.locator("footer").innerText()).includes("De 10 a 7 puntos"));
    await boton("Deshacer").click();
    await boton("Renombrar").click();
    comprobar("La etiqueta queda lista para editar", await mapa.getByLabel("Etiqueta nueva").evaluate(el =>
      el.value === "X" && el === document.activeElement && el.selectionStart === 0 && el.selectionEnd === 1));
    await tab.keyboard.press("Escape");
    comprobar("Escape vuelve al mapa sin pedir descartar una herramienta intacta", await boton("Trasladar").isVisible());
    await boton("Renombrar").click();
    const etiqueta = mapa.getByLabel("Etiqueta nueva");
    await etiqueta.fill("Z");
    await etiqueta.press("Control+Enter");
    await mapa.locator("footer select:first-of-type option:checked").filter({hasText:"B"}).waitFor({state:"attached"});
    comprobar("Ctrl+Enter pasa al próximo territorio con la etiqueta seleccionada", await etiqueta.evaluate(el =>
      el.value === "X" && el === document.activeElement && el.selectionEnd === 1));
    await tab.keyboard.press("Escape");
    comprobar("Salir de la siguiente etiqueta conserva el ajuste anterior", (await mapa.locator("footer").innerText()).includes("1 ajuste"));
    await boton("Deshacer").click();
    await boton("Manzana anterior").click();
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
