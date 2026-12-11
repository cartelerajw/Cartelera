// Playwright CLI con sesión uat_ en .8. Solo crea y modifica borradores ficticios.
async base => {
  const origin = 'http://127.0.0.8:18008', endpoint = '/api/editores/reuniones/';
  if (new URL(base.url()).origin !== origin) throw Error('Solo entorno ficticio .8');
  const context = await base.context().browser().newContext({ storageState: await base.context().storageState() });
  const page = await context.newPage(), casos = [], escrituras = [];
  const comprobar = (nombre, condicion) => {
    if (!condicion) throw Error(nombre);
    casos.push(nombre);
  };
  page.on('request', r => {
    if (r.url().includes(endpoint) && ['POST', 'PUT', 'PATCH', 'DELETE'].includes(r.method())) {
      escrituras.push({ metodo: r.method(), ruta: new URL(r.url()).pathname });
    }
  });
  try {
    await page.clock.install({ time: new Date('2026-12-08T15:00:00Z') });
    await page.setViewportSize({ width: 390, height: 844 });
    await page.goto(origin);
    const sesion = await (await page.request.get(origin + '/api/sesion/')).json();
    if (!sesion.usuario?.nombre?.startsWith('uat_')) throw Error('Cuenta no ficticia');
    const csrf = (await context.cookies()).find(c => c.name === 'csrftoken')?.value;
    if (!csrf) throw Error('Falta CSRF');

    async function get(ruta) {
      const r = await page.request.get(origin + endpoint + ruta);
      if (!r.ok()) throw Error('Consultar reunión ' + r.status());
      return r.json();
    }
    const { personas } = await get('?tipo=entre_semana');
    const activas = personas.filter(p => p.activo);
    const persona = activas.find(p => activas.filter(otra => otra.nombre === p.nombre).length === 1);
    if (!persona) throw Error('Falta una persona ficticia con nombre identificable');
    const marca = Date.now();
    async function abrir(tipo, hash, fecha, hora, partes) {
      const titulo = `PUESTOS FICTICIOS ${tipo} ${fecha} ${marca}`;
      const r = await page.request.post(origin + endpoint, {
        headers: { 'X-CSRFToken': csrf }, data: {
          tipo, fecha, hora, titulo, partes, notas: '', usa_imagenes: false, apoyos: [], accion: 'borrador',
        },
      });
      if (r.status() !== 201) throw Error('Preparar borrador ficticio ' + r.status());
      await page.goto(origin + '/#' + hash);
      await page.locator('.programas-proximos article').filter({ hasText: titulo })
        .getByRole('button', { name: 'Editar', exact: true }).click();
      return r.json();
    }
    const puesto = (rol, requerido, persona = null) => ({ rol, requerido, persona });
    const actividad = (titulo, asignaciones, seccion = 'Apertura') => ({
      seccion, titulo: `Actividad FICTICIA ${titulo}`, texto: '', tipo_actividad: 'otra',
      duracion_minutos: null, asignaciones,
    });
    const siguiente = page.getByRole('button', { name: 'Siguiente puesto necesario', exact: true });
    const selector = (i, j) => `#puesto-editor-${i}-${j} input[role=combobox]`;
    const esperarFoco = (i, j) => page.waitForFunction(
      destino => document.activeElement?.matches(destino), selector(i, j),
    );
    async function asignar(i, j) {
      await page.locator(selector(i, j)).fill(persona.nombre);
      await page.getByRole('option', { name: persona.nombre, exact: true }).click();
    }

    const vm = await abrir('entre_semana', 'entre-semana', '2026-12-11', '19:30', [
      actividad('opcional', [puesto('Ayudante opcional', false)]),
      actividad('primera necesaria', [puesto('Puesto por definir', null), puesto('Estudiante', true)]),
      actividad('ya asignada', [puesto('Participante asignado', true, persona.id)]),
      actividad('segunda necesaria', [puesto('Lector', true)]),
    ]);
    await siguiente.press('Enter');
    await esperarFoco(1, 1);
    await siguiente.click();
    await esperarFoco(3, 0);
    comprobar('El atajo recorre en orden los puestos necesarios vacíos', true);
    await siguiente.click();
    await esperarFoco(1, 1);
    comprobar('El atajo vuelve al primer pendiente al llegar al final', true);

    await asignar(1, 1);
    await siguiente.click();
    await esperarFoco(3, 0);
    await asignar(3, 0);
    await siguiente.waitFor({ state: 'hidden' });
    const antes = await get(vm.id + '/');
    comprobar('Completar los necesarios retira el atajo y conserva las ediciones sin guardar',
      escrituras.length === 0 && antes.version === vm.version &&
      antes.partes[1].asignaciones[1].persona === null && antes.partes[3].asignaciones[0].persona === null);

    const guardado = page.waitForResponse(r => r.request().method() === 'PUT' && r.url().endsWith(endpoint + vm.id + '/'));
    await page.getByRole('button', { name: 'Guardar cambios', exact: true }).click();
    const respuesta = await guardado;
    if (!respuesta.ok()) throw Error('Guardar borrador ficticio ' + respuesta.status());
    const final = await respuesta.json();
    comprobar('Guardar persiste solo las asignaciones elegidas y mantiene los puestos opcionales intactos',
      escrituras.length === 1 && escrituras[0].metodo === 'PUT' && final.estado === 'borrador' &&
      final.partes[1].asignaciones[1].persona === persona.id && final.partes[3].asignaciones[0].persona === persona.id &&
      final.partes[0].asignaciones[0].persona === null && final.partes[0].asignaciones[0].requerido === false &&
      final.partes[1].asignaciones[0].persona === null && final.partes[1].asignaciones[0].requerido === null);
    await page.getByText('Programa guardado correctamente.', { exact: false }).first().waitFor();

    await abrir('publica', 'reunion-publica', '2026-12-13', '10:00', [
      actividad('discurso', [puesto('Orador', true)], 'Discurso público'),
      actividad('oración', [puesto('Oración especial', true)], 'Cierre'),
    ]);
    await siguiente.click();
    await esperarFoco(0, 0);
    await page.locator('.hoja-publica-campos').waitFor();
    await siguiente.click();
    await esperarFoco(1, 0);
    comprobar('Pública abre Más opciones para enfocar un puesto fuera de la hoja habitual',
      await page.getByRole('button', { name: 'Más opciones del programa', exact: true }).getAttribute('aria-pressed') === 'true');
    await siguiente.press('Enter');
    await esperarFoco(0, 0);
    comprobar('El atajo sigue disponible en Más opciones y navegar no escribe', escrituras.length === 1);

    await abrir('entre_semana', 'entre-semana', '2026-12-18', '19:30', [
      { ...actividad('referencia', [puesto('Puesto del encabezado', true)], 'Encabezado'), tipo_actividad: 'informativa' },
    ]);
    await siguiente.click();
    await esperarFoco(0, 0);
    comprobar('Vida y Ministerio permite llegar a un puesto anterior asociado al encabezado',
      await page.getByRole('button', { name: 'Más opciones del programa', exact: true }).getAttribute('aria-pressed') === 'true');
    return { casos };
  } finally { await context.close(); }
}
