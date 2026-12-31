// Playwright CLI, únicamente en la instancia local descartable con las fichas sintéticas indicadas.
async page => {
  const base = "http://127.0.0.1:18746";
  if (!page.url().startsWith(base + "/")) throw Error("Esta prueba necesita el servidor local descartable.");
  const sesion = await (await page.request.get(base + "/api/sesion/")).json();
  if (sesion.usuario?.nombre !== "prueba_accesos") throw Error("Falta el administrador ficticio de accesos.");
  const boton = name => page.getByRole("button", { name, exact: true });
  const enlace = name => page.getByRole("link", { name, exact: true });
  const campo = nombre => page.getByLabel(nombre, {exact: true});
  const guardar = async nombre => {
    const respuesta = page.waitForResponse(r => r.url() === base + "/api/accesos/" && r.request().method() === "POST");
    await boton(nombre).click();
    const res = await respuesta;
    if (!res.ok()) throw Error("Guardado rechazado " + res.status() + " " + (await res.json()).detail);
    return res.json();
  };
  const controlar = async (nombre, ancho) => {
    await page.setViewportSize({width: ancho, height: 845});
    await page.waitForFunction(() => document.documentElement.scrollWidth <= window.innerWidth + 1,
      undefined, { timeout: 1800 }).catch(() => {});
    const desborde = await page.evaluate(() => document.documentElement.scrollWidth - window.innerWidth);
    if (desborde > 1) throw Error(nombre + " excede el ancho en " + desborde + " px");
    await page.screenshot({path: "output/playwright/accesos-" + nombre + "-" + ancho + ".png", fullPage: true});
  };
  page.setDefaultTimeout(4500);
  const sufijo = String(Date.now()).slice(-6);
  const rol = "Lectura de prueba " + sufijo;
  const usuario = "prueba_" + sufijo;
  await page.goto(base + "/panel/");
  await enlace("Roles y permisos").click();
  await boton("Crear rol").click();
  await campo("Nombre del rol").fill(rol);
  await campo("Ver · Reuniones").check();
  await campo("Publicar · Reuniones").check();
  await campo("Publicar · Reuniones").uncheck();
  await controlar("matriz", 1280);
  await controlar("matriz", 320);
  const grupo = await guardar("Guardar rol");
  if (!grupo.datos.roles.find(r => r.id === grupo.id)?.permisos.includes("reuniones.view_reunion")) throw Error("No se guardó la matriz");
  await boton("Usuarios").click();
  await boton("Crear usuario").click();
  await campo("Nombre de usuario").fill(usuario);
  const ficha = grupo.datos.personas.find(p => !grupo.datos.usuarios.some(u => u.persona === p.id));
  await campo("Persona vinculada").selectOption(String(ficha.id));
  const clave = "Luz-Camino!" + Math.random().toString(36).slice(2);
  await campo("Contraseña").fill(clave);
  await campo("Repetir contraseña").fill(clave);
  await campo(rol).check();
  await controlar("usuario", 320);
  await controlar("usuario", 1280);
  const alta = await guardar("Guardar usuario");
  const u = alta.datos.usuarios.find(u => u.id === alta.id);
  if (u.persona !== ficha.id || !u.roles.includes(grupo.id) || u.personal) throw Error("Cuenta o ficha incorrecta");
  await boton("Roles y permisos").click();
  const duplicar = boton("Duplicar rol " + rol);
  await duplicar.click();
  const nombre = campo("Nombre del rol");
  if (await nombre.inputValue() !== "Copia de " + rol || !await campo("Ver · Reuniones").isChecked())
    throw Error("La copia no propone el nombre y los permisos del original");
  await boton("Cancelar").click();
  await duplicar.waitFor();
  if (!await duplicar.evaluate(b => b === document.activeElement)) throw Error("Se perdió el foco al cancelar");
  await duplicar.click();
  await nombre.fill(rol.toUpperCase());
  if (!await boton("Crear copia").isDisabled()) throw Error("Admite un nombre repetido");
  await nombre.fill("Edición de prueba " + sufijo);
  await campo("Editar · Reuniones").check();
  const copia = await guardar("Crear copia");
  const nuevo = copia.datos.roles.find(r => r.id === copia.id);
  const original = copia.datos.roles.find(r => r.id === grupo.id);
  if (!nuevo || nuevo.usuarios !== 0 || !nuevo.permisos.includes("reuniones.change_reunion") ||
      !nuevo.permisos.includes("reuniones.view_reunion") || original.usuarios !== 1 ||
      original.permisos.includes("reuniones.change_reunion") ||
      copia.datos.roles.length !== alta.datos.roles.length + 1) throw Error("Copia u original incorrectos");
  await boton("Usuarios").click();
  const visitante = await page.context().browser().newContext();
  try {
    const otra = await visitante.newPage();
    await otra.goto(base + "/cuenta/ingresar/");
    await otra.getByLabel("Usuario", {exact: true}).fill(usuario);
    await otra.getByLabel("Contraseña", {exact: true}).fill(clave);
    await otra.getByRole("button", {name: "Iniciar sesión"}).click();
    const propia = await (await otra.request.get(base + "/api/mi-ficha/")).json();
    if (propia.nombre !== ficha.nombre) throw Error("Vínculo incorrecto en Mi ficha");
    if ((await otra.request.get(base + "/api/accesos/")).status() !== 403) throw Error("Acceso inesperado al panel");
  } finally {
    await visitante.close();
  }
  await boton("Editar usuario " + usuario).waitFor();
  await controlar("directorio", 390);
  await enlace("← Volver a Administración").click();
  await boton("Personas").click();
  const cuenta = page.locator('a[href$="&persona=' + ficha.id + '"]');
  await cuenta.waitFor();
  await controlar("personas", 390);
  await cuenta.click();
  await campo("Nombre de usuario").waitFor();
  if (await campo("Nombre de usuario").inputValue() !== usuario) throw Error("Se abrió otra cuenta");
  const url = page.url();
  const libre = alta.datos.usuarios.find(u => u.usuario === "sin_ficha" && !u.persona);
  const otraFicha = alta.datos.personas.find(p => !alta.datos.usuarios.some(u => u.persona === p.id));
  if (libre && otraFicha) {
    await page.goto(base + "/panel/?accesos=usuarios&persona=" + otraFicha.id);
    await page.getByRole("combobox", { name: "Vincular una cuenta existente" }).selectOption(String(libre.id));
    const vinculo = await guardar("Guardar usuario");
    if (vinculo.datos.usuarios.find(u => u.id === libre.id)?.persona !== otraFicha.id)
      throw Error("No se vinculó la cuenta existente");
  }
  // Abrir la confirmación en un contexto aislado evita interferencias con el diálogo de la CLI.
  const contexto = await page.context().browser().newContext({ storageState: await page.context().storageState() });
  page = await contexto.newPage();
  try {
    await page.goto(url);
    await campo("Cuenta activa").uncheck();
    page.once("dialog", d => d.accept());
    const baja = await guardar("Guardar usuario");
    const final = baja.datos.usuarios.find(u => u.id === alta.id);
    if (final.activo || final.persona !== ficha.id) throw Error("Se perdió el vínculo al desactivar");
  } finally {
    await contexto.close();
  }
  return "Rol, copia, permisos, cuenta, ficha correcta, baja y ancho móvil verificados";
}
