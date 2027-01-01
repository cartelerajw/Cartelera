// Playwright CLI en el servidor descartable de cuentas. Solo credenciales de las dos cuentas de prueba.
async base => {
  const origen = "http://127.0.0.1:18774";
  const comprobar = (ok, razon) => { if (!ok) throw Error(razon); };
  comprobar(new URL(base.url()).origin === origen, "Solo servidor de prueba");
  const contexto = await base.context().browser().newContext();
  const pagina = await contexto.newPage();
  pagina.setDefaultTimeout(12000);
  const errores = [];
  const fixture = "Bosque-Azul!Prueba-732";
  const nueva = "Cambio-Temporal!Local-973";
  const b = name => pagina.getByRole("button", {name, exact:true});
  const link = name => pagina.getByRole("link", {name, exact:true});
  const campo = id => pagina.locator("#id_" + id);
  const ruta = path => origen + path;
  const capturar = async nombre => {
    for (const width of [1280,390,320]) {
      await pagina.setViewportSize({width,height:920});
      await pagina.evaluate(() => document.fonts.ready);
      comprobar(await pagina.evaluate(() => document.documentElement.scrollWidth <= innerWidth + 1),
        "Desborde en " + nombre + " a " + width);
      if (nombre === "avisos") {
        const volver = await pagina.locator(".encabezado-seccion .volver").boundingBox();
        const acciones = await link("Cambiar contraseña").boundingBox();
        comprobar(volver.y + volver.height <= acciones.y || volver.x + volver.width <= acciones.x,
          "Enlaces superpuestos a " + width);
      }
      await pagina.screenshot({path:"output/playwright/cuenta-" + nombre + "-" + width + ".png"});
    }
  };
  const ingresar = async usuario => {
    await pagina.goto(ruta("/cuenta/ingresar/?next=/%23mi-ficha"));
    await campo("username").fill(usuario);
    await campo("password").fill(fixture);
    await b("Iniciar sesión").click();
    await link("Cambiar contraseña").waitFor();
  };
  const claves = async valor => {
    await campo("new_password1").fill(valor);
    await campo("new_password2").fill(valor);
  };
  const salir = async () => {
    const menu = pagina.locator(".mapa-cuenta summary");
    if (await menu.isVisible()) await menu.click();
    await b("Cerrar sesión").click();
    await link("Iniciar sesión").waitFor();
  };
  const avisos = pagina.locator(".preferencias-avisos");
  const elegir = async (canal, estado) => {
    await avisos.locator("select").selectOption(canal);
    await b(canal ? "Autorizar avisos" : "Dejar de recibir avisos").click();
    await avisos.getByText("Preferencia guardada.").waitFor();
    comprobar((await avisos.locator("summary").innerText()).includes(estado), "Preferencia guardada incorrecta");
  };
  try {
    pagina.on("pageerror", e => errores.push(e.name));
    await contexto.route("**/*", r => {
      const req = r.request();
      const url = new URL(req.url());
      if (url.origin === origen && (req.method() === "GET" || (req.method() === "POST" &&
        ["/cuenta/ingresar/", "/cuenta/salir/", "/cuenta/contrasena/", "/cuenta/codigo/",
         "/cuenta/recuperar/", "/api/mi-ficha/avisos/"].includes(url.pathname)))) return r.continue();
      errores.push("Solicitud ajena a la prueba");
      return r.abort();
    });
    await ingresar("cuenta_ficticia");
    const anterior = await contexto.newPage();
    await anterior.goto(ruta("/#mi-ficha"));
    const desactualizada = anterior.locator(".preferencias-avisos");
    await desactualizada.locator("summary").click();
    await desactualizada.locator("select").selectOption("whatsapp");
    await pagina.bringToFront();
    await avisos.locator("summary").click();
    await elegir("whatsapp", "WhatsApp");
    await pagina.reload();
    await avisos.locator("summary").filter({hasText:"WhatsApp"}).click();
    await elegir("correo", "Correo electrónico");
    await capturar("avisos");
    await elegir("", "Sin avisos");
    await anterior.bringToFront();
    await desactualizada.getByRole("button", {name:"Autorizar avisos"}).click();
    await desactualizada.getByRole("alert").filter({hasText:"Tu ficha cambió"}).waitFor();
    await desactualizada.getByRole("button", {name:"Actualizar ficha"}).click();
    await desactualizada.getByRole("alert").waitFor({state:"hidden"});
    await desactualizada.locator("summary").filter({hasText:"Sin avisos"}).waitFor();
    await anterior.close();
    await pagina.bringToFront();
    await link("Cambiar contraseña").click();
    await b("Guardar contraseña").waitFor();
    await capturar("cambiar");
    await campo("old_password").fill(fixture);
    await claves(nueva);
    await b("Guardar contraseña").click();
    await pagina.getByRole("heading", {name:"Contraseña actualizada"}).waitFor();
    await link("Generar código de recuperación").click();
    await b("Generar código").waitFor();
    await capturar("generar");
    await campo("old_password").fill(nueva);
    await b("Generar código").click();
    const elemento = pagina.locator("#codigo-recuperacion");
    const codigo = await elemento.innerText();
    comprobar(codigo.length === 39 && !pagina.url().includes(codigo), "Código visible solo en la entrega");
    await elemento.focus();
    comprobar(await elemento.evaluate(c => window.getSelection().toString() === c.textContent), "Selección manual");
    await link("Volver a Mi ficha").click();
    await avisos.locator("summary").waitFor();
    await salir();
    await link("Iniciar sesión").click();
    await link("Olvidé mi contraseña").click();
    await b("Restablecer contraseña").waitFor();
    await capturar("recuperar");
    const recuperar = async clave => {
      await campo("username").fill("cuenta_ficticia");
      await campo("codigo").fill(codigo);
      await claves(clave);
      await b("Restablecer contraseña").click();
    };
    await recuperar(fixture);
    await pagina.getByRole("heading", {name:"Contraseña restablecida"}).waitFor();
    const sesion = await (await pagina.request.get(ruta("/api/sesion/"))).json();
    comprobar(!sesion.autenticado, "No iniciar sesión automáticamente");
    await pagina.goto(ruta("/cuenta/recuperar/"));
    await recuperar(nueva);
    await pagina.getByRole("alert").waitFor();
    comprobar(!await campo("codigo").inputValue(), "Se conserva un código usado");
    await ingresar("cuenta_ficticia");
    await avisos.locator("summary").filter({hasText:"Sin avisos"}).waitFor();
    await salir();
    await ingresar("sin_ficha_ficticia");
    await pagina.getByRole("alert").waitFor();
    comprobar(!await avisos.count(), "Preferencias sin ficha");
    await link("Código de recuperación").click();
    await b("Generar código").waitFor();
    comprobar(!errores.length, errores.join());
    return "Cuentas con y sin ficha, preferencias, cambio de contraseña, recuperación y uso único verificados";
  } finally {
    await contexto.close();
  }
}
