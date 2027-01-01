// Playwright CLI. Solo usa los archivos de la aplicación local. Simula la API y
// captura los clics antes de que puedan salir a WhatsApp o al cliente de correo.
async base => {
  const origen = "http://127.0.0.1:18774";
  const probar = (ok, paso) => { if (!ok) throw Error(paso); };
  probar(new URL(base.url()).origin === origen, "Se requiere el servidor de prueba local");
  const contexto = await base.context().browser().newContext({viewport:{width:360, height:780}});
  try {
    const pagina = await contexto.newPage();
    pagina.setDefaultTimeout(8000);
    const errores = [], consultas = [];
    pagina.on("pageerror", e => errores.push(e.name));
    await pagina.addInitScript(() => {
      window.simulacion = { clics:[], bloquear:false };
      const capturar = otra => {
        otra.HTMLAnchorElement.prototype.click = function() {
          window.simulacion.clics.push({
            url:this.href, privado:!this.isConnected && this.relList.contains("noreferrer") &&
              this.referrerPolicy === "no-referrer", aislado:otra !== window && otra.opener === null,
          });
        };
      };
      capturar(window);
      const abrir = window.open.bind(window);
      window.open = (url, destino) => {
        if (window.simulacion.bloquear || url !== "about:blank" || destino !== "_blank") return null;
        const otra = abrir(url, destino);
        if (otra) capturar(otra);
        return otra;
      };
    });
    const ruta = "/api/editores/predicacion/1/avisos/";
    const salida = {id:1, fecha:"2027-01-14", hora:"10:00", estado:"publicado",
      modalidad:"presencial", lugar:"Plaza ficticia", conductor:"Ana", auxiliar:"Luz"};
    const avisos = ["whatsapp","correo"].map((canal, i) => ({
      canal, persona:i+1, nombre:i ? "Luz" : "Ana", version:String(i+1).repeat(64),
      mensaje:i ? "Hola, Luz.\nAuxiliar" : "Hola, Ana.\nConductor", avisado:false, motivo:"", evento:"Asignación",
    }));
    const destinos = ["59899123456","luz+avisos@example.org"];
    let estado = 200, retener = false, liberar, avisar;
    const pendiente = new Promise(resolve => { avisar = resolve; });
    await contexto.route("**/*", async r => {
      const req = r.request(), url = new URL(req.url());
      if (url.origin === origen) {
        const path = url.pathname;
        if (req.method() === "GET") {
          if (path === "/" || path.startsWith("/assets/")) return r.continue();
          if (path === "/api/sesion/") return r.fulfill({json:{autenticado:true, usuario:{nombre:"prueba"},
            cartelera:{nombre:"Prueba", siglas:"PR", zona:"America/Montevideo", entre_semana:"19:30",
              publica:"10:00", salidas:[]}}});
          if (path === "/api/permisos/") return r.fulfill({json:{avisos_salidas:true}});
          if (path === "/api/salidas/") return r.fulfill({json:{resultados:[salida], total:1, pagina:1, hay_mas:false}});
          if (path === ruta) return r.fulfill({json:{...salida, tipo:"Salida", avisos, sin_ficha:0}});
        }
        if (req.method() === "POST" && path === ruta) {
          const datos = req.postDataJSON();
          consultas.push(datos);
          const aviso = avisos[datos.persona-1];
          if (datos.accion !== "abrir" || datos.version !== aviso?.version) errores.push("Acción inesperada");
          if (retener) await new Promise(resolve => { liberar = resolve; avisar(); });
          const json = estado === 200 ? {canal:aviso.canal, destino:destinos[datos.persona-1], mensaje:aviso.mensaje}
            : {detail:"Autorización retirada"};
          return r.fulfill({status:estado, json}).catch(e => { if (!retener) throw e; });
        }
      }
      errores.push("Solicitud ajena a la prueba");
      return r.abort();
    });
    const boton = name => pagina.getByRole("button", {name, exact:true});
    const dialogo = pagina.getByRole("dialog");
    const clics = () => pagina.evaluate(() => window.simulacion.clics);
    const preparar = async nombre => {
      await boton("Preparar aviso").click();
      await boton(nombre).waitFor();
      probar(!await dialogo.locator("a").count(), "No debe guardarse el enlace en el diálogo");
    };
    await pagina.goto(origen + "/#predicacion");
    await boton("Revisar avisos").click();
    await preparar("Abrir WhatsApp");
    estado = 409;
    await boton("Abrir WhatsApp").click();
    await dialogo.getByRole("alert").filter({hasText:"cambiaron"}).waitFor();
    probar(consultas.length === 2 && !(await clics()).length, "Revocación entre los dos clics");
    estado = 200;
    await preparar("Abrir WhatsApp");
    await pagina.evaluate(() => { window.simulacion.bloquear = true; });
    await boton("Abrir WhatsApp").click();
    await dialogo.getByRole("alert").filter({hasText:"emergentes"}).waitFor();
    probar(!(await clics()).length, "Se bloqueó la pestaña");
    await pagina.evaluate(() => { window.simulacion.bloquear = false; });
    const antes = consultas.length;
    await preparar("Abrir WhatsApp");
    const nueva = pagina.waitForEvent("popup");
    await boton("Abrir WhatsApp").click();
    const pestaña = await nueva;
    await pagina.waitForFunction(() => window.simulacion.clics.length === 1);
    const [wa] = await clics(), enlace = new URL(wa.url);
    probar(consultas.length === antes + 2 && wa.privado && wa.aislado && enlace.origin === "https://wa.me" &&
      enlace.pathname === "/" + destinos[0] && enlace.searchParams.get("text") === avisos[0].mensaje,
      "WhatsApp debe revalidar y abrirse sin referencia ni acceso a la página original");
    await pestaña.close();
    await pagina.bringToFront();
    await dialogo.getByRole("combobox").selectOption("2");
    await preparar("Abrir correo");
    await boton("Abrir correo").click();
    await pagina.waitForFunction(() => window.simulacion.clics.length === 2);
    const correo = (await clics())[1], mail = new URL(correo.url);
    probar(consultas.length === antes + 4 && correo.privado && mail.protocol === "mailto:" &&
      decodeURIComponent(mail.pathname) === destinos[1] && mail.searchParams.get("body") === "Hola, Luz.\r\nAuxiliar",
      "El correo requiere una segunda consulta y solo prepara el mensaje");
    await preparar("Abrir correo");
    retener = true;
    await boton("Abrir correo").click();
    await pendiente;
    await boton("Cerrar").click();
    await dialogo.waitFor({state:"hidden"});
    liberar();
    await boton("Revisar avisos").click();
    await boton("Preparar aviso").waitFor();
    probar((await clics()).length === 2 && contexto.pages().length === 1, "Cierre sin abrir el destino");
    probar(!errores.length, errores.join());
    return "Último clic, revocación, ventana bloqueada, WhatsApp, correo y cancelación comprobados sin envíos";
  } finally {
    await contexto.close();
  }
}
