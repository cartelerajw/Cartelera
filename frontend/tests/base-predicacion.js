// Playwright CLI con sesión uat_ en .8. Usa salidas ficticias.
async base => {
  const origin = 'http://127.0.0.8:18008', endpoint = '/api/editores/predicacion/';
  if (new URL(base.url()).origin !== origin) throw Error('Solo entorno ficticio .8');
  const context = await base.context().browser().newContext({ storageState: await base.context().storageState() });
  const page = await context.newPage(), casos = [];
  const comprobar = (nombre, condicion) => { if (!condicion) throw Error(nombre); casos.push(nombre); };
  const sumar = (fecha, dias) => new Date(Date.parse(fecha) + dias * 86400000).toISOString().slice(0, 10);
  try {
    await page.setViewportSize({ width: 390, height: 844 });
    await page.goto(origin);
    const sesion = await (await page.request.get(origin + '/api/sesion/')).json();
    if (!sesion.usuario?.nombre?.startsWith('uat_')) throw Error('Cuenta no ficticia');
    const csrf = (await context.cookies()).find(c => c.name === 'csrftoken')?.value;
    if (!csrf) throw Error('Falta CSRF');
    const get = async desde => {
      const response = await page.request.get(`${origin}${endpoint}?desde=${desde}&hasta=${sumar(desde, 6)}`);
      if (!response.ok()) throw Error('GET ' + response.status());
      return response.json();
    };
    const post = async (semana, filas, accion, objetivos = []) => {
      const response = await page.request.post(origin + endpoint, {
        headers: { 'X-CSRFToken': csrf, 'If-Match': semana.version },
        data: { desde: semana.desde, hasta: semana.hasta, filas, eliminar: [], accion, objetivos },
      });
      if (!response.ok()) throw Error(accion + ' ' + response.status());
      return response.json();
    };

    // Un intervalo vacío permite repetir el ensayo sin tocar casos anteriores.
    let desde = '2027-06-07', origen, destino, opcion;
    for (let intento = 0; intento < 5; intento++, desde = sumar(desde, 21)) {
      [origen, destino, opcion] = await Promise.all([get(desde), get(sumar(desde, 7)), get(sumar(desde, 14))]);
      if (![origen, destino, opcion].some(semana => semana.filas.length)) break;
    }
    if ([origen, destino, opcion].some(semana => semana.filas.length)) throw Error('Se requieren tres semanas ficticias vacías');
    const [conductor, auxiliar] = origen.personas.filter(p => p.activo);
    const lugar = origen.lugares[0], territorio = origen.territorios[0];
    if (!conductor || !auxiliar || !lugar || !territorio || !origen.puede_privado) throw Error('Catálogo ficticio incompleto');
    const fila = { fecha: sumar(origen.desde, 2), hora: '10:30', modalidad: 'presencial', lugar: lugar.id,
      conductor: conductor.id, auxiliar: auxiliar.id, territorios: [territorio.id],
      notas: 'NOTA FICTICIA', notas_privadas: 'RESTRINGIDO FICTICIO', estado: 'borrador' };
    const creadas = await post(origen, [fila, { ...fila, hora: '15:30' }], 'guardar');
    const cancelada = creadas.filas.find(f => f.hora.startsWith('15:30'));
    const guardadas = await post(creadas, creadas.filas, 'cancelar', [cancelada.id]);

    await page.goto(origin + '/#predicacion');
    await page.getByRole('button', { name: 'Editar semana y borradores', exact: true }).click();
    const elegir = async fecha => {
      await page.getByLabel('Semana (elige un día)', { exact: true }).fill(fecha);
      await page.waitForFunction(fecha => document.querySelector('.admin-predicacion .barra-editor')?.textContent?.startsWith(fecha + ' a '), fecha);
    };
    await elegir(destino.desde);
    const copiar = page.getByRole('button', { name: 'Usar semana anterior como base', exact: true });
    await copiar.press('Enter');
    const filas = page.locator('.hoja-tabla-predicacion tbody tr');
    await filas.first().waitFor();
    comprobar('La copia rápida omite la salida cancelada', await filas.count() === 1);
    comprobar('Conserva día relativo, horario y lugar',
      await filas.first().getByLabel('Fecha', { exact: true }).inputValue() === sumar(destino.desde, 2) &&
      await filas.first().getByLabel('Hora', { exact: true }).inputValue() === '10:30' &&
      await filas.first().getByLabel('Encuentro de salida 1', { exact: true }).inputValue() === String(lugar.id));
    await page.waitForFunction(() => document.activeElement?.matches('#salida-editor-0 input[role=combobox]'));
    comprobar('Enfoca el conductor pendiente y oculta la acción rápida al llenar la hoja', await copiar.count() === 0);
    comprobar('Copiar prepara cambios locales sin guardar', (await get(destino.desde)).filas.length === 0);
    await page.getByRole('button', { name: 'Guardar cambios', exact: true }).click();
    await page.getByText('Programa del periodo guardado correctamente.', { exact: true }).waitFor();
    const [nueva] = (await get(destino.desde)).filas;
    comprobar('Guarda como borrador con un identificador nuevo y limpia datos variables y privados',
      nueva.estado === 'borrador' && !guardadas.filas.some(f => f.id === nueva.id) &&
      nueva.conductor === null && nueva.auxiliar === null && nueva.territorios.length === 0 &&
      ['notas', 'notas_privadas', 'telefono_conductor', 'telefono_auxiliar', 'acceso_virtual'].every(c => nueva[c] === ''));
    comprobar('La semana original permanece igual', (await get(origen.desde)).version === guardadas.version);

    await elegir(opcion.desde);
    await page.getByRole('button', { name: 'Más opciones de la semana', exact: true }).click();
    await page.getByText('Vacío, plantilla y semana anterior', { exact: true }).click();
    await page.getByLabel('Semana de base', { exact: true }).fill(origen.desde);
    await page.getByLabel('Conservar notas públicas', { exact: true }).check();
    await page.getByLabel('Conservar territorios', { exact: true }).check();
    await page.getByRole('button', { name: 'Agregar salidas desde esa semana', exact: true }).click();
    await page.getByRole('button', { name: 'Guardar cambios', exact: true }).click();
    await page.getByText('Programa del periodo guardado correctamente.', { exact: true }).waitFor();
    const avanzada = (await get(opcion.desde)).filas;
    comprobar('Más opciones conserva las selecciones explícitas de notas y territorios', avanzada.length === 2 && avanzada.every(f =>
      f.notas === fila.notas && f.territorios.includes(territorio.id) && f.notas_privadas === '' && f.conductor === null));

    await elegir('2027-10-04');
    await page.getByRole('button', { name: 'Preparar semana', exact: true }).click();
    if ((await get('2027-09-27')).filas.length || (await get('2027-10-04')).filas.length) throw Error('Semanas reservadas no vacías');
    await copiar.click();
    await page.getByText('La semana elegida no tiene salidas para usar como base.', { exact: true }).waitFor();
    comprobar('Una semana sin salidas informa el resultado y permite Agregar salida', await copiar.isEnabled() &&
      await page.getByRole('button', { name: 'Agregar salida', exact: true }).isEnabled() && await filas.count() === 0);
    return { casos };
  } finally { await context.close(); }
}
