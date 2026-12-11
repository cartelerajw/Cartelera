// Playwright CLI con sesión uat_ en .8. Solo crea y modifica un borrador ficticio.
async base => {
  const origin = 'http://127.0.0.8:18008', endpoint = '/api/editores/reuniones/';
  if (new URL(base.url()).origin !== origin) throw Error('Solo entorno ficticio .8');
  const context = await base.context().browser().newContext({ storageState: await base.context().storageState() });
  const page = await context.newPage(), casos = [], escrituras = [];
  const comprobar = (caso, condicion) => {
    if (!condicion) throw Error(caso);
    casos.push(caso);
  };
  page.on('request', r => {
    if (r.url().includes(endpoint) && ['POST', 'PUT', 'PATCH', 'DELETE'].includes(r.method())) escrituras.push(r.method());
  });
  try {
    await page.clock.install({ time: new Date('2026-12-09T15:00:00Z') });
    await page.setViewportSize({ width: 390, height: 844 });
    await page.goto(origin);
    const sesion = await (await page.request.get(origin + '/api/sesion/')).json();
    if (!sesion.usuario?.nombre?.startsWith('uat_')) throw Error('Cuenta no ficticia');
    const csrf = (await context.cookies()).find(c => c.name === 'csrftoken')?.value;
    if (!csrf) throw Error('Falta CSRF');
    async function leer(ruta) {
      const r = await page.request.get(origin + ruta);
      if (!r.ok()) throw Error('Consultar reunión ' + r.status());
      return r.json();
    }
    const catalogo = await leer(endpoint + '?tipo=entre_semana');
    const persona = catalogo.personas.find(p => p.activo);
    if (!persona) throw Error('Falta persona ficticia activa');
    const titulo = 'REORDEN FICTICIO ' + Date.now();
    const parte = (seccion, letra) => ({
      seccion, titulo: `Tema FICTICIO ${letra}`, texto: `Referencia FICTICIA ${letra}`,
      tipo_actividad: 'otra', duracion_minutos: null, asignaciones: [],
    });
    const partes = [
      { ...parte('Apertura', 'A'), duracion_minutos: 5, asignaciones: [
        { rol: 'Participante principal', persona: persona.id, requerido: true },
        { rol: 'Ayudante opcional', persona: null, requerido: false },
        { rol: 'Puesto por definir', persona: null, requerido: null },
      ] },
      parte('Apertura', 'B'), parte('Apertura', 'C'), parte('APERTURA', 'D'),
      parte('Tesoros de la Biblia', 'E'), parte('Tesoros de la Biblia', 'F'), parte('Apertura', 'G'),
      parte('Encabezado', 'H'), { ...parte('Encabezado', 'I'), tipo_actividad: 'informativa' },
      parte('Encabezado', 'J'),
    ];
    const creado = await page.request.post(origin + endpoint, {
      headers: { 'X-CSRFToken': csrf }, data: { tipo: 'entre_semana', fecha: '2026-12-11', hora: '19:30', titulo,
        notas: '', usa_imagenes: false, apoyos: [], partes, accion: 'borrador' },
    });
    if (creado.status() !== 201) throw Error('Crear programa ficticio ' + creado.status());
    const inicial = await creado.json(), ruta = endpoint + inicial.id + '/';
    await page.goto(origin + '/#entre-semana');
    await page.locator('.programas-proximos article').filter({ hasText: titulo })
      .getByRole('button', { name: 'Editar', exact: true }).click();
    const boton = nombre => page.getByRole('button', { name: nombre, exact: true });
    const tema = n => page.getByLabel(`Tema de actividad ${n}`, { exact: true });
    const referencia = n => page.getByLabel(`Referencia de actividad ${n}`, { exact: true });
    const mover = (direccion, n) => boton(`${direccion} actividad ${n}`);
    const esperarFoco = etiqueta => page.waitForFunction(etiqueta =>
      document.activeElement?.getAttribute('aria-label') === etiqueta, etiqueta);
    await tema(1).waitFor();
    const reordenar = boton('Reordenar actividades');
    comprobar('Reordenar permanece desactivado al abrir la hoja',
      await reordenar.getAttribute('aria-pressed') === 'false' && !await mover('Bajar', 1).isVisible());

    await reordenar.press('Enter');
    await mover('Bajar', 1).waitFor();
    comprobar('Los límites respetan el bloque contiguo y el nombre literal de la sección',
      await reordenar.getAttribute('aria-pressed') === 'true' && await mover('Subir', 1).isDisabled() &&
      await mover('Bajar', 3).isDisabled() && !await mover('Subir', 4).isVisible() && !await mover('Bajar', 4).isVisible() &&
      await mover('Bajar', 6).isDisabled() && !await mover('Subir', 7).isVisible() && !await mover('Bajar', 7).isVisible());
    comprobar('El encabezado informativo reservado separa sus dos filas vecinas',
      !await tema(9).isVisible() && !await mover('Bajar', 8).isVisible() && !await mover('Subir', 10).isVisible());
    await mover('Bajar', 1).press('Enter');
    await esperarFoco('Bajar actividad 2');
    comprobar('Mover con el teclado sigue la misma fila y enfoca el próximo movimiento',
      await tema(1).inputValue() === 'Tema FICTICIO B' && await tema(2).inputValue() === 'Tema FICTICIO A');
    await page.keyboard.press('Enter');
    await esperarFoco('Tema de actividad 3');
    comprobar('Al alcanzar el límite el foco pasa al tema de la fila movida',
      await tema(3).inputValue() === 'Tema FICTICIO A' && await referencia(3).inputValue() === 'Referencia FICTICIA A' &&
      await mover('Bajar', 3).isDisabled() && await tema(4).inputValue() === 'Tema FICTICIO D');

    await page.getByLabel('Sección para nueva actividad', { exact: true }).selectOption({ label: 'Tesoros de la Biblia' });
    await boton('Agregar actividad').click();
    await esperarFoco('Tema de actividad 7');
    await page.keyboard.type('Tema FICTICIO nuevo');
    await referencia(7).fill('Referencia FICTICIA nueva');
    await mover('Subir', 7).press('Enter');
    await esperarFoco('Subir actividad 6');
    comprobar('También se puede mover una actividad nueva con sus datos pendientes',
      await tema(6).inputValue() === 'Tema FICTICIO nuevo' && await referencia(6).inputValue() === 'Referencia FICTICIA nueva' &&
      await tema(7).inputValue() === 'Tema FICTICIO F');
    await reordenar.press('Enter');
    comprobar('Cerrar los controles conserva el orden local en móvil',
      !await mover('Subir', 6).isVisible() && await tema(6).inputValue() === 'Tema FICTICIO nuevo' &&
      await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth + 1));
    comprobar('Los movimientos no envían escrituras antes de Guardar',
      escrituras.length === 0 && (await leer(ruta)).version === inicial.version);

    const guardado = page.waitForResponse(r => r.request().method() === 'PUT' && r.url().endsWith(ruta));
    await boton('Guardar cambios').click();
    const r = await guardado;
    if (!r.ok()) throw Error('Guardar borrador ficticio ' + r.status());
    const final = await leer(ruta), porPosicion = [1, 2, 0, 3, 4, null, 5, 6, 7, 8, 9];
    comprobar('Un solo guardado conserva el nuevo orden con IDs, datos, roles y clasificaciones previos',
      escrituras.join(',') === 'PUT' && final.estado === 'borrador' && final.partes.length === porPosicion.length &&
      porPosicion.every((antes, despues) => antes === null ||
        JSON.stringify(final.partes[despues]) === JSON.stringify(inicial.partes[antes])) &&
      final.partes[5].seccion === 'Tesoros de la Biblia' && final.partes[5].titulo === 'Tema FICTICIO nuevo' &&
      final.partes[5].texto === 'Referencia FICTICIA nueva' && !inicial.partes.some(p => p.id === final.partes[5].id));
    return { casos };
  } finally { await context.close(); }
}
