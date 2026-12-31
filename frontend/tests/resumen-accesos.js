// Playwright CLI. Administrador y cuentas de prueba en el servidor descartable de accesos.
// ana y belen comparten dos roles, belen también puede publicar por permiso individual.
async base => {
  const origen = "http://127.0.0.1:18763";
  if (new URL(base.url()).origin !== origen) throw Error("Prueba de accesos solo en la base ficticia");
  const contexto = await base.context().browser().newContext({ storageState: await base.context().storageState() });
  try {
    const page = await contexto.newPage();
    page.setDefaultTimeout(5000);
    const sesion = await (await page.request.get(origen + "/api/sesion/")).json();
    const probar = (ok, paso) => { if (!ok) throw Error(paso); };
    probar(sesion.usuario?.nombre === "prueba_accesos", "Falta el administrador ficticio");
    const envios = [];
    page.on("request", r => { if (r.method() !== "GET" && r.url().includes("/api/accesos/")) envios.push(r.method()); });
    const boton = name => page.getByRole("button", {name, exact: true});
    const campo = name => page.getByLabel(name, {exact: true});
    const resumen = page.locator(".resumen-usuario");
    const contenido = async texto => (await resumen.innerText()).includes(texto);
    const capturar = async (nombre, selector, anchos) => {
      for (const width of anchos) {
        await page.setViewportSize({width, height: 850});
        await selector.evaluate(el => el.scrollIntoView({block:"center"}));
        probar(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth + 1), "Desborde " + nombre + width);
        await page.screenshot({path:"output/playwright/resumen-" + nombre + "-" + width + ".png"});
      }
    };
    await page.goto(origen + "/panel/?accesos=usuarios");
    await campo("Filtrar por programa").selectOption("reuniones");
    await campo("Filtrar por acción").selectOption("publicar");
    const lista = page.locator(".usuarios-lista");
    const visibles = await lista.innerText();
    probar(["ana_prueba", "belen_prueba", "prueba_accesos"].every(n => visibles.includes(n)), "Roles y superusuario");
    probar(!/carlos_prueba|diana_prueba|elena_prueba/.test(visibles), "Descarta inactivos y permisos insuficientes");
    await campo("Buscar usuario, persona o rol").fill("belen de prueba");
    probar(await lista.locator("li").count() === 1, "Combinación con nombre sin tildes");
    await boton("Permisos de belen_prueba").click();
    probar(await contenido("Publicar existentes"), "Puede publicar con los dos roles");
    await resumen.locator("summary").click();
    const fuentes = await resumen.locator(".origen-permisos").innerText();
    probar(fuentes.includes("Publicación de prueba · Individual"), "Dos orígenes de la publicación");
    await resumen.locator("summary").click();
    await capturar("cuenta", resumen, [320,390,1280]);
    await boton("Limpiar filtros").click();
    await boton("Permisos de diana_prueba").click();
    probar(await contenido("No puede iniciar sesión") && !await contenido("Publicar existentes"), "Cuenta inactiva");
    await boton("Permisos de gloria_prueba").click();
    await resumen.locator(".acceso-incompleto summary").click();
    probar(await contenido("Ver · Personas") && await contenido("Editar · Partes del programa"), "Dependencias");
    await boton("Permisos de federico_prueba").click();
    probar(await contenido("Exhibidores"), "Permiso general de lugares");
    await boton("Editar usuario carlos_prueba").click();
    await resumen.locator(".acceso-incompleto summary").click();
    probar(await contenido("Para publicar necesita"), "Publicación sola no alcanza");
    await campo("Preparar reuniones").check();
    probar(await contenido("Vista previa") && await contenido("Publicar existentes"), "Combinación en vivo");
    await campo("Cuenta activa").uncheck();
    probar(await contenido("No puede iniciar sesión"), "Simular baja");
    await campo("Cuenta activa").check();
    await campo("Preparar reuniones").uncheck();
    await boton("Cancelar").click();
    await boton("Roles y permisos").click();
    await boton("Editar rol Publicación de prueba").click();
    await page.locator(".roles-miembros summary").click();
    const miembros = await page.locator(".roles-miembros").innerText();
    probar(miembros.includes("Belén de Prueba") && miembros.includes("Cuenta inactiva"), "Personas y cuentas del rol");
    await campo("Solo filas con permisos marcados").check();
    probar(await page.locator(".roles-matriz tbody tr").count() === 1, "Filtrar solo las filas con selección");
    await campo("Buscar permiso").fill("predicacion");
    await page.getByText("No hay permisos que coincidan con estos filtros.").waitFor();
    await campo("Buscar permiso").press("Enter");
    await boton("Limpiar filtros").click();
    probar(await campo("Publicar · Reuniones").isChecked(), "Conserva los permisos ocultos");
    await campo("Buscar permiso").fill("publicar reuniones");
    await capturar("filtros", page.locator(".roles-filtros"), [320,1280]);
    await boton("Limpiar filtros").click();
    await campo("Publicar · Reuniones").uncheck();
    await page.locator(".roles-cambios summary").click();
    const detalle = page.locator(".roles-cambios-detalle");
    const cambio = await detalle.innerText();
    probar(cambio.includes("ana_prueba") && cambio.includes("Publicar existentes"), "Pierde acceso efectivo");
    probar(!/belen_prueba|carlos_prueba|diana_prueba/.test(cambio), "No anuncia pérdidas inexistentes");
    await capturar("rol", detalle, [1280,390,320]);
    await page.locator(".roles-cambios summary").click();
    await campo("Publicar · Reuniones").check();
    probar(await boton("Guardar rol").isDisabled() && !await detalle.count(), "Deshacer limpia los cambios");
    probar(!envios.length, "Ninguna escritura para consultar o previsualizar");
    return "Filtros, origen, requisitos, cuenta inactiva e impacto por persona comprobados sin escrituras";
  } finally {
    await contexto.close();
  }
}
