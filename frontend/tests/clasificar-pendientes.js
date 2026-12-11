// Playwright CLI con sesión uat_ en .8. Solo crea y publica un programa ficticio.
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
    const ruta = new URL(r.url()).pathname;
    if (ruta.startsWith(endpoint) && ruta !== endpoint + 'previsualizar/' &&
        ['POST', 'PUT', 'PATCH', 'DELETE'].includes(r.method())) escrituras.push(r.method());
  });
  try {
    await page.clock.install({ time: new Date('2026-12-09T15:00:00Z') });
    await page.setViewportSize({ width: 390, height: 844 });
    await page.goto(origin);
    const sesion = await (await page.request.get(origin + '/api/sesion/')).json();
    if (!sesion.usuario?.nombre?.startsWith('uat_')) throw Error('Cuenta no ficticia');
    const csrf = (await context.cookies()).find(c => c.name === 'csrftoken')?.value;
    if (!csrf) throw Error('Falta CSRF');
    const respuestaCatalogo = await page.request.get(origin + endpoint + '?tipo=entre_semana');
    if (!respuestaCatalogo.ok()) throw Error('Consultar catálogo ficticio ' + respuestaCatalogo.status());
    const activas = (await respuestaCatalogo.json()).personas.filter(p => p.activo);
    const persona = activas.find(p => activas.filter(otra => otra.nombre === p.nombre).length === 1);
    if (!persona) throw Error('Falta una persona ficticia con nombre identificable');
    const titulo = 'PUBLICACIÓN FICTICIA SIN CLASIFICADOR ' + Date.now();
    const puesto = (rol, requerido) => ({ rol, requerido, persona: null });
    const creado = await page.request.post(origin + endpoint, {
      headers: { 'X-CSRFToken': csrf }, data: {
        tipo: 'entre_semana', fecha: '2026-12-11', hora: '19:30', titulo, notas: '',
        usa_imagenes: false, apoyos: [], accion: 'borrador', partes: [{
          seccion: 'Apertura', titulo: 'Actividad FICTICIA', texto: '', tipo_actividad: 'otra', duracion_minutos: null,
          asignaciones: [puesto('Lector auxiliar', null), puesto('Estudiante', true), puesto('Ayudante', false)],
        }],
      },
    });
    if (creado.status() !== 201) throw Error('Preparar programa ficticio ' + creado.status());
    const inicial = await creado.json();
    const ruta = endpoint + inicial.id + '/';
    const leer = async () => {
      const r = await page.request.get(origin + ruta);
      if (!r.ok()) throw Error('Consultar borrador ficticio ' + r.status());
      return r.json();
    };
    await page.goto(origin + '/#entre-semana');
    await page.locator('.programas-proximos article').filter({ hasText: titulo })
      .getByRole('button', { name: 'Editar', exact: true }).click();
    await page.getByLabel('Tema de actividad 1', { exact: true }).waitFor();
    const boton = nombre => page.getByRole('button', { name: nombre, exact: true });
    const sinClasificador = async () =>
      await page.locator('.clasificacion-conjunta, [id^="puesto-editor-"] select').count() === 0 &&
      await page.getByRole('button', { name: /Clasificar puestos|Revisar clasificación/i }).count() === 0;
    comprobar('La hoja compacta no ofrece controles de clasificación', await sinClasificador());
    await boton('Más opciones del programa').click();
    const destino = '#puesto-editor-0-1 input[role=combobox]';
    await page.locator(destino).waitFor();
    comprobar('Más opciones conserva los participantes y quita el selector de clasificación', await sinClasificador());
    await boton('Preparar programa').click();

    await boton('Revisar para publicar').click();
    const confirmar = boton('Confirmar publicación');
    await confirmar.waitFor();
    const corregir = boton('Corregir este pendiente');
    comprobar('Solo el puesto histórico necesario y vacío bloquea la publicación',
      await confirmar.isDisabled() && await corregir.count() === 1 && await sinClasificador());
    await corregir.press('Enter');
    await page.waitForFunction(selector => document.activeElement?.matches(selector), destino);
    comprobar('Corregir el pendiente enfoca el selector de la persona', await page.locator(destino).isVisible());
    await page.locator(destino).fill(persona.nombre);
    await page.getByRole('option', { name: persona.nombre, exact: true }).click();
    await boton('Revisar para publicar').click();
    await confirmar.waitFor();
    comprobar('Asignar al puesto necesario habilita la publicación aunque el resto siga vacío',
      await confirmar.isEnabled() && escrituras.length === 0 && (await leer()).version === inicial.version);

    const guardada = page.waitForResponse(r => r.request().method() === 'PUT' && r.url().endsWith(ruta));
    await confirmar.click();
    const r = await guardada;
    if (!r.ok()) throw Error('Publicar reunión ficticia ' + r.status());
    const final = await leer(), asignaciones = final.partes[0].asignaciones;
    comprobar('Publicar conserva las clasificaciones históricas y los puestos opcionales vacíos',
      escrituras.join(',') === 'PUT' && final.estado === 'publicado' &&
      JSON.stringify(asignaciones.map(a => [a.id, a.requerido, a.persona])) ===
      JSON.stringify(inicial.partes[0].asignaciones.map((a, i) => [a.id, a.requerido, i === 1 ? persona.id : null])));
    return { casos };
  } finally { await context.close(); }
}
