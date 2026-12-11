// Playwright CLI con sesión uat_ en .8. Solo prepara programas ficticios.
async base => {
  const origin = 'http://127.0.0.8:18008', endpoint = '/api/editores/reuniones/';
  if (new URL(base.url()).origin !== origin) throw Error('Solo entorno ficticio .8');
  const context = await base.context().browser().newContext({ storageState: await base.context().storageState() });
  const page = await context.newPage(), casos = [];
  const comprobar = (nombre, condicion) => {
    if (!condicion) throw Error(nombre);
    casos.push(nombre);
  };
  const escrituras = [];
  page.on('request', solicitud => {
    if (['POST', 'PUT', 'DELETE', 'PATCH'].includes(solicitud.method()) && solicitud.url().includes(endpoint)) {
      escrituras.push(solicitud.method());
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
    const headers = { 'X-CSRFToken': csrf };

    async function get(ruta) {
      const respuesta = await page.request.get(origin + endpoint + ruta);
      if (!respuesta.ok()) throw Error('Consultar reunión ' + respuesta.status());
      return respuesta.json();
    }
    const catalogo = await get('?tipo=publica');
    const persona = catalogo.personas.find(p => p.activo);
    if (!persona || !catalogo.puede_acceso_virtual) throw Error('Catálogo ficticio incompleto');
    const marca = 'BASE FICTICIA ' + Date.now();
    const partes = [
      { seccion: 'Apertura', tipo_actividad: 'cancion', titulo: 'Canción FICTICIA 1', texto: '', duracion_minutos: 3, asignaciones: [] },
      { seccion: 'Discurso público', tipo_actividad: 'expositiva', titulo: 'Discurso FICTICIO', texto: 'Referencia FICTICIA', duracion_minutos: 30,
        asignaciones: [{ rol: 'Orador', persona: persona.id, requerido: true }] },
      { seccion: 'Datos', tipo_actividad: 'informativa', titulo: 'Congregación', texto: 'Congregación FICTICIA original', duracion_minutos: null, asignaciones: [] },
    ];
    const datos = {
      tipo: 'publica', titulo: marca, fecha: '2026-12-06', hora: '11:30',
      notas: 'NOTA PÚBLICA FICTICIA', acceso_virtual: 'ACCESO FICTICIO',
      usa_imagenes: true, partes, apoyos: [{ funcion: 'audio', persona: persona.id }], accion: 'borrador',
    };
    async function crear(cambios = {}) {
      const respuesta = await page.request.post(origin + endpoint, { headers, data: { ...datos, ...cambios } });
      if (respuesta.status() !== 201) throw Error('Crear programa ficticio ' + respuesta.status());
      return respuesta.json();
    }
    const fuente = await crear();
    const futuro = await crear({ titulo: marca + ' futuro', fecha: '2026-12-20' });
    const cancelar = { ...datos, titulo: marca + ' cancelado', fecha: '2026-12-05' };
    const cancelado = await crear(cancelar);
    const respuestaCancelada = await page.request.put(`${origin}${endpoint}${cancelado.id}/`, {
      headers: { ...headers, 'If-Match': cancelado.version }, data: { ...cancelar, accion: 'cancelar' },
    });
    if (!respuestaCancelada.ok()) throw Error('Cancelar programa ficticio ' + respuestaCancelada.status());
    const fuenteVM = await crear({
      tipo: 'entre_semana', titulo: marca + ' VM', fecha: '2026-12-04', hora: '19:30',
      partes: [{ ...partes[1], seccion: 'Tesoros de la Biblia' }],
    });

    const usarBase = page.getByRole('button', { name: 'Usar programa anterior como base', exact: true });
    const lista = page.getByLabel('Programa de origen', { exact: true });
    const preparar = page.getByRole('button', { name: 'Preparar copia', exact: true });
    const conservarTextos = page.getByLabel('Conservar temas, referencias y notas públicas', { exact: true });
    const conservarCanciones = page.getByLabel('Conservar canciones', { exact: true });
    const fecha = page.locator('#datos-programa-editor input[type=date]');

    async function seleccionar(id) {
      await usarBase.click();
      await lista.locator(`option[value="${id}"]`).waitFor({ state: 'attached' });
      await lista.selectOption(String(id));
    }
    async function prepararCopia() {
      await preparar.click();
      await page.waitForFunction(() => document.activeElement?.matches('#datos-programa-editor input[type=date]'));
      if (await fecha.inputValue() !== '') throw Error('La copia conserva la fecha de origen');
    }
    async function guardarCopia() {
      const registros = (await get('?tipo=publica')).registros;
      // Usar un domingo distinto de los programas que la sesión ya tenga preparados.
      const fechaLibre = Array.from({ length: 52 }, (_, semana) =>
        new Date(Date.UTC(2027, 0, 10 + semana * 7)).toISOString().slice(0, 10))
        .find(dia => registros.every(r => r.fecha !== dia));
      if (!fechaLibre) throw Error('Se requiere una fecha ficticia libre');
      await fecha.fill(fechaLibre);
      const guardado = page.waitForResponse(r => r.request().method() === 'POST' && r.url().endsWith(endpoint));
      await page.getByRole('button', { name: 'Guardar cambios', exact: true }).click();
      const respuesta = await guardado;
      if (respuesta.status() !== 201) throw Error('Guardar copia ficticia ' + respuesta.status());
      const copia = await respuesta.json();
      if (copia.estado !== 'borrador' || copia.fecha !== fechaLibre || copia.id === fuente.id) throw Error('La copia no es un borrador independiente');
      await page.getByText('Programa guardado correctamente.', { exact: false }).first().waitFor();
      return copia;
    }

    await page.goto(origin + '/#reunion-publica');
    await seleccionar(fuente.id);
    const rotulo = await lista.locator(`option[value="${fuente.id}"]`).textContent();
    comprobar('El selector identifica el programa anterior por fecha y título', rotulo.includes(marca) && /\b6\b/.test(rotulo));
    comprobar('El selector excluye reuniones futuras y canceladas',
      await lista.locator(`option[value="${futuro.id}"], option[value="${cancelado.id}"]`).count() === 0);
    comprobar('Conservar textos y canciones exige una selección explícita', !await conservarTextos.isChecked() && !await conservarCanciones.isChecked());
    await prepararCopia();
    const discurso = page.getByLabel('Tema del discurso', { exact: true });
    const cancion = page.getByLabel('Canción', { exact: true });
    const congregacion = page.getByLabel('Congregación', { exact: true });
    comprobar('Preparar enfoca la fecha vacía y conserva la hora sin guardar', escrituras.length === 0 &&
      await page.locator('#datos-programa-editor input[type=time]').inputValue() === '11:30');
    comprobar('La hoja no arrastra los valores de tema, canción ni congregación por defecto',
      await discurso.inputValue() === '' && await cancion.inputValue() === '' && await congregacion.inputValue() === '');
    await congregacion.fill('Congregación FICTICIA nueva');
    const copia = await guardarCopia();
    const filasCongregacion = copia.partes.filter(p => p.titulo === 'Congregación');
    comprobar('Editar Congregación reutiliza la fila estructural copiada', copia.partes.length === 3 &&
      filasCongregacion.length === 1 && filasCongregacion[0].texto === 'Congregación FICTICIA nueva');
    comprobar('Los puestos conservan su clasificación y pierden personas, apoyos y acceso',
      copia.partes[1].duracion_minutos === 30 && copia.partes[1].asignaciones[0].rol === 'Orador' &&
      copia.partes[1].asignaciones[0].requerido === true && copia.partes[1].asignaciones[0].persona === null &&
      copia.apoyos.length === 0 && copia.acceso_virtual === '' && copia.notas === '');
    comprobar('La reunión original y sus identificadores quedan intactos después de guardar',
      escrituras.join(',') === 'POST' && (await get(`${fuente.id}/`)).version === fuente.version &&
      copia.partes.every(p => fuente.partes.every(original => original.id !== p.id)) &&
      copia.partes[1].asignaciones[0].id !== fuente.partes[1].asignaciones[0].id);

    await page.getByRole('button', { name: 'Volver a la cartelera de esta sección', exact: true }).click();
    await seleccionar(fuente.id);
    await conservarTextos.check();
    await conservarCanciones.check();
    await prepararCopia();
    const segundaCopia = await guardarCopia();
    comprobar('Con las opciones elegidas se conservan textos públicos y canción, sin arrastrar el acceso',
      segundaCopia.notas === datos.notas && segundaCopia.partes[1].titulo === partes[1].titulo &&
      segundaCopia.partes[1].texto === partes[1].texto && segundaCopia.partes[0].titulo === partes[0].titulo &&
      segundaCopia.acceso_virtual === '');

    await page.goto(origin + '/#entre-semana');
    await seleccionar(fuenteVM.id);
    comprobar('Vida y Ministerio muestra solo programas de su tipo', await lista.locator(`option[value="${fuente.id}"]`).count() === 0);
    await prepararCopia();
    comprobar('La opción de Vida y Ministerio también prepara la hoja sin escribir',
      await page.getByLabel('Tema de actividad 1', { exact: true }).inputValue() === '' && escrituras.join(',') === 'POST,POST');
    return { casos };
  } finally { await context.close(); }
}
