// Playwright CLI con sesión uat_ y origen .8. Crea solo borradores ficticios.
async base => {
  const origin = 'http://127.0.0.8:18008';
  if (new URL(base.url()).origin !== origin) throw Error('Solo entorno ficticio .8');
  const context = await base.context().browser().newContext({ storageState: await base.context().storageState() });
  const page = await context.newPage(), casos = [];
  try {
    await page.clock.install({ time: new Date('2026-12-08T15:00:00Z') });
    await page.setViewportSize({ width: 390, height: 844 });
    await page.goto(origin);
    const sesion = await (await page.request.get(origin + '/api/sesion/')).json();
    if (!sesion.usuario?.nombre?.startsWith('uat_')) throw Error('Cuenta no ficticia');
    const csrf = (await context.cookies()).find(c => c.name === 'csrftoken')?.value;
    if (!csrf) throw Error('Falta CSRF');
    async function enfocado(nombre, selector) {
      await page.waitForFunction(selector => document.activeElement?.matches(selector), selector);
      casos.push(nombre);
    }
    const ensayo = Date.now();
    let secuencia = 0;
    const endpoint = '/api/editores/reuniones/';
    async function abrir(tipo, hash, partes) {
      const titulo = `REVISION FICTICIA ${tipo} ${ensayo} ${++secuencia}`;
      const r = await page.request.post(origin + endpoint, {
        headers: { 'X-CSRFToken': csrf }, data: { tipo, titulo, fecha: '2026-12-13', hora: '10:00',
          notas: '', usa_imagenes: false, partes, apoyos: [], accion: 'borrador' },
      });
      if (r.status() !== 201) throw Error('Crear ' + tipo + ' ' + r.status());
      const seccion = origin + '/#' + hash;
      if (page.url() === seccion) await page.reload();
      else await page.goto(seccion);
      await page.locator('.programas-proximos article').filter({ hasText: titulo })
        .getByRole('button', { name: 'Editar', exact: true }).click();
      return r.json();
    }
    const parte = { seccion: 'Apertura', titulo: 'Actividad FICTICIA', texto: '',
      tipo_actividad: 'otra', duracion_minutos: null, asignaciones: [] };
    const puesto = (rol, requerido) => ({ rol, requerido, persona: null });
    const revisar = () => page.getByRole('button', { name: 'Revisar para publicar', exact: true }).press('Enter');
    const corregir = texto => page.locator('.revision-publicacion li').filter({ hasText: texto })
      .getByRole('button', { name: 'Corregir este pendiente', exact: true }).press('Enter');
    const confirmar = page.getByRole('button', { name: 'Confirmar publicación', exact: true });
    const temaFaltante = numero => new RegExp(`Completa el tema o texto de la actividad ${numero}\\b`);
    const vm = await abrir('entre_semana', 'entre-semana', [
      ...Array.from({ length: 7 }, () => parte),
      { ...parte, asignaciones: [puesto('Estudiante', true), puesto('Ayudante', null)] },
    ]);
    const tema = page.getByLabel('Tema de actividad 8', { exact: true });
    await tema.fill('Cambio FICTICIO sin guardar');
    await revisar();
    await enfocado('La revisión de VM recibe el foco', '#revision-publicacion-editor');
    await corregir('Estudiante');
    await enfocado('Puesto necesario vacío lleva al selector de persona', '#puesto-editor-7-0 input[role=combobox]');
    if (await tema.inputValue() !== 'Cambio FICTICIO sin guardar') throw Error('Se perdió el cambio local');
    const r = await page.request.get(origin + endpoint + vm.id + '/');
    if (!r.ok() || (await r.json()).version !== vm.version) throw Error('Se guardó al corregir');
    casos.push('Corregir conserva el cambio local sin escribir');
    page.once('dialog', dialog => dialog.accept());
    await page.getByRole('button', { name: 'Volver a la cartelera de esta sección', exact: true }).click();

    const vaciaVM = await abrir('entre_semana', 'entre-semana', [
      { ...parte, seccion: 'Encabezado', tipo_actividad: 'informativa', titulo: 'Referencia', texto: 'Referencia semanal FICTICIA' },
      { ...parte, seccion: 'Tesoros de la Biblia', titulo: '', texto: '' },
    ]);
    await page.getByLabel('Referencia semanal', { exact: true }).waitFor();
    if (await page.locator('#actividad-editor-0').count()) throw Error('La primera fila del caso debe estar oculta en la hoja');
    await revisar();
    await page.getByRole('heading', { name: '1 pendiente que impide publicar', exact: true }).waitFor();
    casos.push('Un único tema faltante muestra el aviso en singular');
    await corregir(temaFaltante(2));
    await enfocado('Corregir enfoca el tema de la actividad 2 aunque la primera fila esté oculta',
      '#actividad-editor-1 textarea[aria-label="Tema de actividad 2"]');
    await page.keyboard.type('Tema FICTICIO completado');
    await revisar();
    await confirmar.waitFor();
    const sinGuardar = await page.request.get(origin + endpoint + vaciaVM.id + '/');
    if (!await confirmar.isEnabled() || !sinGuardar.ok() || (await sinGuardar.json()).version !== vaciaVM.version) {
      throw Error('Completar el tema en revisión debe quitar el bloqueo sin guardar');
    }
    casos.push('Completar el tema quita el bloqueo y deja intacto el borrador guardado');
    page.once('dialog', dialog => dialog.accept());

    await abrir('publica', 'reunion-publica', [{ ...parte, asignaciones: [puesto('Oración especial', true)] }]);
    await revisar();
    await corregir('Oración especial');
    await enfocado('Pública abre Más opciones para el puesto que no figura en la hoja', '#puesto-editor-0-0 input[role=combobox]');
    await revisar();
    await page.getByRole('button', { name: 'Seguir editando', exact: true }).press('Enter');
    await enfocado('Seguir editando devuelve el foco al botón de revisión', '#revisar-publicacion-reunion');

    const consulta = await page.request.get(origin + endpoint + '?tipo=publica');
    const orador = consulta.ok() && (await consulta.json()).personas.find(p => p.activo);
    if (!orador) throw Error('Falta orador ficticio');
    await abrir('publica', 'reunion-publica', [
      { ...parte, seccion: 'Discurso público', tipo_actividad: 'expositiva', titulo: '',
        asignaciones: [{ rol: 'Orador', requerido: true, persona: orador.id }] },
      { ...parte, tipo_actividad: 'cancion', titulo: '' },
      { ...parte, seccion: 'Cierre', tipo_actividad: 'informativa', titulo: '' },
    ]);
    await revisar();
    await corregir(temaFaltante(1));
    await enfocado('Pública enfoca el tema del discurso en la hoja principal aunque ya haya orador',
      '.hoja-publica-campos input[aria-label="Tema del discurso"]');
    await page.keyboard.type('Discurso FICTICIO completado');
    await revisar();
    await corregir(temaFaltante(2));
    await enfocado('Pública enfoca la canción en la hoja principal', '.hoja-publica-campos input[aria-label="Canción"]');
    await page.keyboard.type('23');
    await revisar();
    await corregir(temaFaltante(3));
    await enfocado('Para una actividad fuera de la hoja principal, Pública abre Más opciones y enfoca el tema',
      '#actividad-editor-2 .editor-cabecera > label:first-of-type input');
    page.once('dialog', dialog => dialog.accept());

    await page.goto(origin + '/#predicacion');
    await page.getByRole('button', { name: 'Editar semana y borradores', exact: true }).click();
    await page.getByLabel('Semana (elige un día)', { exact: true }).fill('2027-04-05');
    await page.waitForFunction(() => document.querySelector('.admin-predicacion .barra-editor')?.textContent?.includes('2027-04-05 a 2027-04-11'));
    await page.getByRole('button', { name: 'Agregar salida', exact: true }).click();
    const filas = page.locator('.hoja-tabla-predicacion tbody tr');
    const indice = (await filas.count()) - 1;
    await filas.last().getByLabel('Hora', { exact: true }).fill('12:30');
    await filas.last().getByLabel(`Modalidad de salida ${indice + 1}`, { exact: true }).selectOption('telefonica');
    await revisar();
    await enfocado('La revisión de Predicación recibe el foco', '#revision-publicacion-editor');
    await corregir(`Salida ${indice + 1}:`);
    await enfocado('El pendiente de Predicación vuelve a su salida', `#salida-editor-${indice}`);
    if (await filas.last().getByLabel('Hora', { exact: true }).inputValue() !== '12:30') throw Error('Se perdió la hora');
    casos.push('Volver de la revisión conserva la salida nueva');
    return { casos };
  } finally { await context.close(); }
}
