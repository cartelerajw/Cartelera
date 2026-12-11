// Playwright CLI con sesión uat_ en .8. Solo crea y modifica un borrador ficticio.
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

    const titulo = 'SECCIONES FICTICIAS ' + Date.now();
    const parte = (seccion, tema, texto = '') => ({
      seccion, titulo: tema, texto, tipo_actividad: 'otra', duracion_minutos: null, asignaciones: [],
    });
    const partes = [
      { ...parte('Encabezado', 'Referencia', 'Referencia FICTICIA preservada'), tipo_actividad: 'informativa' },
      parte('Apertura', 'Apertura FICTICIA'),
      parte('Tesoros de la Biblia', 'Tesoros FICTICIO primero'),
      { ...parte('Excepción de archivo', 'Tema histórico FICTICIO', 'Contenido FICTICIO histórico'), duracion_minutos: 5 },
      parte('TESOROS DE LA BIBLIA', 'Tesoros FICTICIO último'),
      parte('Nuestra vida cristiana', 'Nuestra vida FICTICIA'),
      parte('Cierre', 'Cierre FICTICIO'),
    ];
    const respuesta = await page.request.post(origin + endpoint, {
      headers: { 'X-CSRFToken': csrf }, data: { tipo: 'entre_semana', fecha: '2026-12-11', hora: '19:30',
        titulo, partes, notas: '', usa_imagenes: false, apoyos: [], accion: 'borrador' },
    });
    if (respuesta.status() !== 201) throw Error('Preparar borrador ficticio ' + respuesta.status());
    const inicial = await respuesta.json(), ruta = endpoint + inicial.id + '/';
    await page.goto(origin + '/#entre-semana');
    await page.locator('.programas-proximos article').filter({ hasText: titulo })
      .getByRole('button', { name: 'Editar', exact: true }).click();
    const seccion = page.getByLabel('Sección para nueva actividad', { exact: true });
    const agregar = page.getByRole('button', { name: 'Agregar actividad', exact: true });
    const tema = n => page.getByLabel(`Tema de actividad ${n}`, { exact: true });
    async function insertar(n, texto) {
      await agregar.click();
      await page.waitForFunction(n => document.activeElement?.getAttribute('aria-label') === `Tema de actividad ${n}`, n);
      const campo = tema(n);
      if (await campo.inputValue()) throw Error('El foco llegó a una fila existente');
      await page.keyboard.type(texto);
      return campo.inputValue();
    }

    comprobar('Agregar actividad propone Apertura', await seccion.inputValue() === 'Apertura');
    comprobar('La sección predeterminada inserta debajo de Apertura y recibe lo escrito',
      await insertar(3, 'Apertura FICTICIA agregada') === 'Apertura FICTICIA agregada' &&
      await tema(4).inputValue() === 'Tesoros FICTICIO primero');
    await seccion.selectOption({ label: 'Tesoros de la Biblia' });
    comprobar('Una sección repetida agrega la actividad después de su última fila',
      await insertar(7, 'Tesoros FICTICIO agregado') === 'Tesoros FICTICIO agregado' &&
      await tema(6).inputValue() === 'Tesoros FICTICIO último' && await tema(8).inputValue() === 'Nuestra vida FICTICIA');
    await seccion.selectOption({ label: 'Seamos mejores maestros' });
    comprobar('Una sección que falta aparece antes del siguiente bloque canónico',
      await insertar(8, 'Maestros FICTICIO agregado') === 'Maestros FICTICIO agregado' &&
      await tema(9).inputValue() === 'Nuestra vida FICTICIA');
    await seccion.selectOption({ label: 'Excepción de archivo' });
    await agregar.click();
    await page.waitForFunction(() => document.activeElement?.getAttribute('aria-label') === 'Tema de actividad 6');
    await page.getByRole('button', { name: 'Quitar actividad nueva 6', exact: true }).click();
    comprobar('También se puede agregar y quitar una fila vacía en una sección anterior personalizada',
      await tema(6).inputValue() === 'Tesoros FICTICIO último');
    comprobar('La hoja sigue siendo visible sin desborde en móvil',
      await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth + 1));
    const lectura = await page.request.get(origin + ruta);
    comprobar('Agregar y escribir conserva los cambios únicamente en la hoja',
      escrituras === 0 && lectura.ok() && (await lectura.json()).version === inicial.version);

    const guardado = page.waitForResponse(r => r.request().method() === 'PUT' && r.url().endsWith(ruta));
    await page.getByRole('button', { name: 'Guardar cambios', exact: true }).click();
    const r = await guardado;
    if (!r.ok()) throw Error('Guardar borrador ficticio ' + r.status());
    const final = await r.json(), ids = new Set(inicial.partes.map(p => p.id));
    comprobar('Guardar conserva el orden, los identificadores y el contenido de todas las filas anteriores',
      escrituras === 1 && final.estado === 'borrador' &&
      JSON.stringify(final.partes.filter(p => ids.has(p.id))) === JSON.stringify(inicial.partes));
    comprobar('Las tres actividades nuevas quedan guardadas en sus secciones y posiciones',
      final.partes.length === 10 &&
      final.partes[2].seccion === 'Apertura' && final.partes[2].titulo === 'Apertura FICTICIA agregada' &&
      final.partes[6].seccion === 'TESOROS DE LA BIBLIA' && final.partes[6].titulo === 'Tesoros FICTICIO agregado' &&
      final.partes[7].seccion === 'Seamos mejores maestros' && final.partes[7].titulo === 'Maestros FICTICIO agregado');
    return { casos };
  } finally { await context.close(); }
}
