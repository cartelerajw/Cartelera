// Playwright CLI con sesión uat_ en .8. Solo crea borradores ficticios para la búsqueda.
async base => {
  const origin = 'http://127.0.0.8:18008', endpoint = '/api/editores/reuniones/';
  if (new URL(base.url()).origin !== origin) throw Error('Solo entorno ficticio .8');
  const context = await base.context().browser().newContext({ storageState: await base.context().storageState() });
  const page = await context.newPage(), casos = [];
  const comprobar = (caso, condicion) => {
    if (!condicion) throw Error(caso);
    casos.push(caso);
  };
  let escrituras = 0;
  page.on('request', r => {
    if (r.url().includes(endpoint) && ['POST', 'PUT', 'PATCH', 'DELETE'].includes(r.method())) escrituras++;
  });
  try {
    await page.clock.install({ time: new Date('2026-12-09T15:00:00Z') });
    await page.setViewportSize({ width: 390, height: 844 });
    await page.goto(origin);
    const sesion = await (await page.request.get(origin + '/api/sesion/')).json();
    if (!sesion.usuario?.nombre?.startsWith('uat_')) throw Error('Cuenta no ficticia');
    const csrf = (await context.cookies()).find(c => c.name === 'csrftoken')?.value;
    if (!csrf) throw Error('Falta CSRF');
    async function preparar(tipo, titulo, fecha, hora) {
      const respuesta = await page.request.post(origin + endpoint, {
        headers: { 'X-CSRFToken': csrf }, data: {
          tipo, titulo, fecha, hora, notas: '', usa_imagenes: false, partes: [], apoyos: [], accion: 'borrador',
        },
      });
      if (respuesta.status() !== 201) throw Error('Preparar programa ficticio ' + respuesta.status());
    }
    const marca = Date.now();
    const anterior = `Océano FICTICIO ${marca}`;
    const estaSemana = `Semana FICTICIA ${marca}`;
    const futuro = `Futuro FICTICIO ${marca}`;
    const anteriorVM = `Árbol FICTICIO ${marca}`;
    await preparar('publica', anterior, '2026-12-06', '10:00');
    await preparar('publica', estaSemana, '2026-12-07', '10:00');
    await preparar('publica', futuro, '2026-12-20', '10:00');
    await preparar('entre_semana', anteriorVM, '2026-12-04', '19:30');

    await page.goto(origin + '/#reunion-publica');
    const buscar = page.getByLabel('Buscar programa por título o fecha', { exact: true });
    const resultado = titulo => page.locator('.programas-proximos article').filter({ hasText: titulo });
    const editarAnterior = resultado(anterior).getByRole('button', { name: 'Editar', exact: true });
    await resultado(estaSemana).waitFor();
    comprobar('La lista inicial incluye esta semana y las futuras, aunque ya haya pasado el lunes',
      await buscar.inputValue() === '' && await resultado(futuro).isVisible() && !await resultado(anterior).isVisible());

    const consulta = `oceano FICTICIO ${marca}`;
    await buscar.fill(consulta);
    await editarAnterior.waitFor();
    comprobar('Buscar por título sin tilde encuentra el borrador anterior y cabe en móvil',
      !await resultado(futuro).isVisible() && await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth + 1));
    await editarAnterior.press('Enter');
    await page.locator('#datos-programa-editor input[type=date]').waitFor();
    await page.waitForFunction(() => document.activeElement?.matches('.barra-editor'));
    comprobar('Editar abre el resultado elegido y sitúa el foco en la hoja',
      await page.locator('#datos-programa-editor input[type=date]').inputValue() === '2026-12-06');
    await page.getByRole('button', { name: 'Volver a la cartelera de esta sección', exact: true }).click();
    await page.waitForFunction(valor => document.activeElement?.matches('input[type=search]') &&
      document.activeElement.value === valor, consulta);
    await editarAnterior.waitFor();
    comprobar('Al volver se conserva la búsqueda y el foco vuelve al cuadro',
      await buscar.evaluate(el => el === document.activeElement) && await buscar.inputValue() === consulta);

    const sinCoincidencias = page.getByText('No hay programas que coincidan con la búsqueda.', { exact: true });
    for (const fecha of ['06/12/2026', '2026-12-06']) {
      await buscar.fill(`sin coincidencia ${marca}`);
      await sinCoincidencias.waitFor();
      await buscar.fill(fecha);
      await editarAnterior.waitFor();
      comprobar(`Buscar por ${fecha} encuentra la reunión del día correcto`, !await resultado(estaSemana).isVisible());
    }
    await buscar.fill(`sin coincidencia ${marca}`);
    await sinCoincidencias.waitFor();
    await page.getByRole('button', { name: 'Limpiar búsqueda', exact: true }).click();
    await resultado(estaSemana).waitFor();
    comprobar('Limpiar restaura la lista original', await buscar.inputValue() === '' && !await resultado(anterior).isVisible());

    await page.goto(origin + '/#entre-semana');
    await buscar.fill(marca.toString());
    await resultado(anteriorVM).waitFor();
    comprobar('Vida y Ministerio busca sus propios borradores y editar sin cambios no escribe',
      !await resultado(anterior).isVisible() && escrituras === 0);

    const publico = await base.context().browser().newContext();
    try {
      const visitante = await publico.newPage();
      await visitante.goto(origin + '/#reunion-publica');
      await visitante.locator('.consulta-reunion-publica').waitFor();
      comprobar('La visita sin sesión conserva la consulta pública sin buscador de edición',
        await visitante.getByLabel('Buscar programa por título o fecha', { exact: true }).count() === 0);
    } finally { await publico.close(); }
    return { casos };
  } finally { await context.close(); }
}
