// Playwright CLI. Todas las respuestas de la API son ficticias dentro de la prueba.
async base => {
  const origin = new URL(base.url()).origin;
  if (!['http://127.0.0.1:4173', 'http://localhost:4173', 'http://127.0.0.8:18008'].includes(origin)) {
    throw Error('Solo vista previa local o entorno ficticio .8');
  }
  const context = await base.context().browser().newContext({
    viewport: { width: 390, height: 844 }, serviceWorkers: 'block',
  });
  const casos = [], escrituras = [];
  const comprobar = (caso, condicion) => {
    if (!condicion) throw Error(caso);
    casos.push(caso);
  };
  const gruposDeTareas = {
    'Personas y grupos': {
      personas: 'Personas', nombramientos: 'Nombramientos', grupos: 'Grupos', integrantes: 'Integrantes de grupos',
      habilitados: 'Listas de habilitados', 'requisitos-puestos': 'Requisitos de puestos',
    },
    'Reuniones': {
      reuniones: 'Reuniones', partes: 'Partes del programa',
      asignaciones: 'Personas asignadas a partes', apoyos: 'Audio, video y acomodadores',
    },
    'Predicación': {
      campanias: 'Campañas', salidas: 'Salidas y conductores', exhibidores: 'Turnos de exhibidores',
    },
    'Organización': {
      limpieza: 'Semanas de limpieza', precursores: 'Precursores', responsabilidades: 'Responsabilidades',
      anuncios: 'Anuncios', agasajo: 'Agasajo de oradores',
    },
    'Territorios y lugares': {
      lugares: 'Lugares de encuentro', territorios: 'Territorios', manzanas: 'Puntos de manzanas',
      trabajos: 'Trabajo territorial', restricciones: 'Direcciones No llegar',
    },
  };
  const tareas = Object.entries(gruposDeTareas).flatMap(([grupo, opciones]) =>
    Object.entries(opciones).map(([id, titulo]) => ({
      id, titulo, grupo, crear: true, editar: true, reutilizar: ['reuniones', 'salidas'].includes(id),
    })),
  );
  const permisosCompletos = Object.fromEntries(tareas.map(t => [t.id, true]));
  const enlaces = {
    'Vida y Ministerio': '/#entre-semana', 'Reunión Pública': '/#reunion-publica',
    'Predicación': '/#predicacion', 'Limpieza': '/#limpieza',
  };

  async function abrir(limitado = false) {
    const page = await context.newPage();
    await page.route('**/api/**', async route => {
      const request = route.request();
      const url = new URL(request.url());
      const ruta = url.pathname;
      const uso = url.searchParams.get('uso');
      if (request.method() !== 'GET') {
        escrituras.push(`${request.method()} ${ruta}`);
        await route.fulfill({ status: 405, json: {} });
        return;
      }
      const respuestas = {
        '/api/sesion/': { autenticado: true, usuario: { nombre: 'uat_panel_ficticio', es_personal: true },
          cartelera: { nombre: 'Prueba', siglas: 'P', zona: 'UTC', entre_semana: '19:00', publica: '11:00', salidas: ['09:00'] } },
        '/api/permisos/': {
          administracion: true,
          edicion: limitado ? { personas: true } : permisosCompletos,
          creacion: limitado ? { salidas: true } : permisosCompletos,
          predicacion_privada: !limitado, reuniones_privadas: !limitado, borradores: !limitado,
        },
        '/api/panel/': {
          tareas: limitado ? tareas.filter(t => ['personas', 'grupos', 'salidas'].includes(t.id)).map(t => ({
            ...t, crear: t.id === 'salidas', editar: t.id === 'personas',
          })) : tareas,
        },
        '/api/panel/personas/': {
          campos: [{ nombre: 'nombre', etiqueta: 'Nombre', tipo: 'text', obligatorio: true,
            privado: false, ayuda: '', opciones: null }, {
            nombre: 'nombramiento', etiqueta: 'Nombramiento', tipo: 'select', obligatorio: false,
            privado: false, ayuda: '', opciones: [{ valor: 'anciano', etiqueta: 'Anciano' },
              { valor: 'anterior', etiqueta: 'Anterior', inactiva: true }],
          }],
          iniciales: { nombre: '' }, pagina: 1, total: 1, hay_mas: false,
          registros: [{ id: 1, titulo: 'Persona FICTICIA', contexto: '', version: 'ficticia-v1',
            datos: { nombre: 'Persona FICTICIA', nombramiento: '' } }],
        },
        '/api/panel/grupos/': { campos: [], iniciales: {}, pagina: 1, total: 0, hay_mas: false, registros: [] },
        '/api/panel/lugares/': {
          campos: [{ nombre: 'uso', etiqueta: 'Uso', tipo: 'select', obligatorio: true, privado: false, ayuda: '',
            opciones: [{ valor: 'predicacion', etiqueta: 'Predicación' }, { valor: 'exhibidores', etiqueta: 'Exhibidores' },
              { valor: 'ambos', etiqueta: 'Ambas actividades' }] }],
          iniciales: { uso: uso === 'pendiente' ? '' : uso }, pagina: 1, total: 1, hay_mas: false,
          registros: [{ id: 4, titulo: 'Lugar ' + uso, contexto: '', version: 'v1', datos: { uso } }],
        },
      };
      await route.fulfill(respuestas[ruta] ? { json: respuestas[ruta] } : { status: 404, json: {} });
    });
    await page.goto(origin + '/panel/');
    return page;
  }

  try {
    const page = await abrir();
    const panel = page.locator('.panel-trabajo');
    const boton = nombre => panel.getByRole('button', { name: nombre, exact: true });
    const personas = boton('Personas');
    await personas.waitFor();
    const lugares = ['Lugares de Predicación', 'Lugares de Exhibidores'];
    comprobar('Las tareas principales y los dos accesos de lugares están a la vista', (await Promise.all(
      [personas, boton('Grupos'), boton('Integrantes de grupos'), ...lugares.map(boton)]
        .map(control => control.isVisible()),
    )).every(Boolean));

    for (const [nombre, ruta] of Object.entries(enlaces)) {
      const enlace = panel.getByRole('link', { name: nombre, exact: true });
      await enlace.waitFor();
      comprobar(`El acceso a ${nombre} abre su sección`, await enlace.getAttribute('href') === ruta);
    }

    const mas = panel.locator('summary').filter({ hasText: /^Más herramientas$/ });
    comprobar('Más herramientas comienza cerrada', !(await mas.evaluate(el => el.parentElement.open)));
    comprobar('Las acciones secundarias quedan dentro de Más herramientas', !await boton('Partes del programa').isVisible());
    await mas.press('Enter');
    comprobar('El teclado permite acceder al detalle de partes', await boton('Partes del programa').isVisible());
    comprobar('Cada tarea habilitada aparece una sola vez', (await Promise.all(
      tareas.flatMap(t => t.id === 'lugares' ? lugares : [t.titulo]).map(async titulo => await boton(titulo).count() === 1),
    )).every(Boolean));
    comprobar('Los turnos se gestionan desde Predicación y mapa', await boton('Turnos de exhibidores').isVisible());
    comprobar('La portada y sus herramientas caben a 390 píxeles',
      await page.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth));
    await page.setViewportSize({ width: 320, height: 680 });
    const letra = page.getByRole('button', { name: 'Letra grande' });
    const contraste = page.getByRole('button', { name: 'Alto contraste' });
    await page.locator('summary[aria-label="Accesibilidad"]').click();
    await letra.click();
    await contraste.click();
    comprobar('Las herramientas caben a 320 píxeles con letra grande y alto contraste',
      await panel.evaluate(el => el.scrollWidth <= el.clientWidth));
    await contraste.click();
    await letra.click();
    await page.keyboard.press('Escape');
    await page.setViewportSize({ width: 390, height: 844 });

    await mas.press('Enter');
    const buscar = panel.getByRole('searchbox', { name: 'Buscar una tarea' });
    await buscar.fill('microfonos');
    comprobar('Busca por sinónimo sin tilde', await boton('Audio, video y acomodadores').isVisible() && !await personas.isVisible());
    await buscar.fill('esquina');
    comprobar('Encuentra lugares de Predicación buscando esquina', await boton(lugares[0]).isVisible());
    await boton(lugares[0]).click();
    await boton('Editar Lugar predicacion').waitFor();
    comprobar('El acceso a Predicación filtra el catálogo', await boton('Predicación').getAttribute('aria-pressed') === 'true');
    await boton('Por clasificar').click();
    await boton('Editar Lugar pendiente').click();
    const uso = panel.locator('#panel-uso');
    comprobar('Clasificar requiere elegir un uso válido', await uso.inputValue() === '' &&
      await uso.evaluate(el => !el.checkValidity() && !Array.from(el.options).some(o => o.value === 'pendiente')));
    await boton('Cancelar').click();
    await boton('← Volver a Administración').click();
    await buscar.fill('lugares exhibidores');
    await boton(lugares[1]).click();
    await boton('Editar Lugar exhibidores').waitFor();
    await boton('Crear nuevo').click();
    comprobar('El alta toma el uso del acceso a Exhibidores', await uso.inputValue() === 'exhibidores');
    await boton('Cancelar').click();
    await boton('← Volver a Administración').click();
    await buscar.fill('editar persona');
    comprobar('Encuentra personas por la acción', await personas.isVisible());
    await buscar.fill('partes');
    comprobar('Busca en las herramientas cerradas', await boton('Partes del programa').isVisible());
    await buscar.fill('inexistente');
    comprobar('Orienta cuando no encuentra tareas', await panel.getByText(/No se encontraron tareas/).isVisible());
    await buscar.fill('ficha');
    await personas.press('Enter');
    const encabezado = panel.locator('#titulo-tarea-administracion');
    await page.waitForFunction(() => document.activeElement?.id === 'titulo-tarea-administracion');
    comprobar('El teclado entra en la tarea y enfoca su encabezado', await encabezado.innerText() === 'Personas');
    const orden = panel.getByRole('combobox', { name: 'Ordenar por' });
    await panel.locator('.lista-personas').waitFor();
    comprobar('El directorio muestra cada nombre una vez y comienza en orden alfabético',
      await orden.inputValue() === 'nombre' && await panel.getByText('Persona FICTICIA', { exact: true }).count() === 1);
    const porCargo = page.waitForResponse(r => r.url().includes('/api/panel/personas/') &&
      new URL(r.url()).searchParams.get('orden') === 'nombramiento');
    await orden.selectOption('nombramiento');
    await porCargo;
    const marcar = panel.getByRole('checkbox', { name: 'Seleccionar a Persona FICTICIA' });
    await marcar.check();
    await boton('Asignar nombramiento').click();
    const dialogo = panel.getByRole('dialog');
    comprobar('El lote exige una selección explícita y omite nombramientos inactivos',
      await boton('Confirmar cambios').isDisabled() && !(await dialogo.getByText('Anterior').count()));
    await dialogo.getByLabel('Nuevo nombramiento').selectOption('anciano');
    comprobar('La revisión muestra la ficha y el cambio antes de guardar',
      (await dialogo.innerText()).includes('Sin completar → Anciano') && await boton('Confirmar cambios').isEnabled());
    await boton('Cancelar').click();
    comprobar('Cancelar mantiene la selección sin guardar', await marcar.isChecked() && escrituras.length === 0);
    await boton('Limpiar selección').click();
    await boton('Editar Persona FICTICIA').press('Enter');
    comprobar('El orden queda bloqueado mientras hay una edición', await orden.isDisabled());
    const nombre = panel.locator('#panel-nombre');
    await page.waitForFunction(() => document.activeElement?.id === 'panel-nombre');
    await nombre.fill('Cambio FICTICIO sin guardar');
    await panel.getByText('Cambios sin guardar', { exact: true }).waitFor();
    let descartes = 0;
    page.once('dialog', async dialog => {
      if (dialog.type() === 'confirm' && /cambios sin guardar/i.test(dialog.message())) descartes++;
      await dialog.dismiss();
    });
    const volver = panel.getByRole('button', { name: /Volver a Administración/ });
    comprobar('El menú deja sitio a la tarea', !await buscar.isVisible() && await volver.isVisible());
    await volver.press('Enter');
    comprobar('Rechazar el descarte conserva la tarea y el valor local',
      descartes === 1 && await encabezado.innerText() === 'Personas' &&
      await nombre.inputValue() === 'Cambio FICTICIO sin guardar');
    page.once('dialog', dialog => dialog.accept());
    await volver.press('Enter');
    await page.waitForFunction(() => document.activeElement?.id === 'acceso-panel-personas');
    comprobar('El regreso conserva búsqueda y foco', await buscar.inputValue() === 'ficha' && await personas.isVisible());

    const limitada = (await abrir(true)).locator('.panel-trabajo');
    await limitada.getByRole('button', { name: 'Personas', exact: true }).waitFor();
    const predicacion = limitada.getByRole('link', { name: 'Predicación', exact: true });
    await predicacion.waitFor();
    const principales = limitada.getByRole('navigation', { name: 'Tareas de edición', exact: true });
    comprobar('El catálogo limitado ofrece solo las tareas principales que puede editar', (await Promise.all(
      ['Grupos', 'Integrantes de grupos', ...lugares].map(async name =>
        await principales.getByRole('button', { name, exact: true }).count() === 0),
    )).every(Boolean));
    await limitada.locator('summary').filter({ hasText: /^Más herramientas$/ }).press('Enter');
    comprobar('El catálogo limitado conserva la consulta de grupos y omite las direcciones restringidas',
      await limitada.getByRole('button', { name: 'Grupos', exact: true }).isVisible() &&
      await limitada.getByRole('button', { name: 'Direcciones No llegar', exact: true }).count() === 0);
    comprobar('Crear salidas habilita Predicación sin abrir otros editores', (await Promise.all(
      ['Vida y Ministerio', 'Reunión Pública', 'Limpieza'].map(async name =>
        await limitada.getByRole('link', { name, exact: true }).count() === 0),
    )).every(Boolean));
    await limitada.getByRole('searchbox').fill('restricciones');
    comprobar('La búsqueda respeta los permisos', await limitada.getByText(/No se encontraron tareas/).isVisible());
    await limitada.getByRole('searchbox').fill('editar grupos');
    comprobar('Buscar por acción no ofrece editar grupos de solo lectura', await limitada.getByText(/No se encontraron tareas/).isVisible());
    await limitada.getByRole('searchbox').fill('grupos');
    await limitada.getByRole('button', { name: 'Grupos', exact: true }).click();
    await limitada.getByText('No hay registros.', { exact: true }).waitFor();
    comprobar('La consulta de grupos no ofrece crear', !await limitada.getByRole('button', { name: 'Crear nuevo' }).isVisible());
    comprobar('Explorar y descartar el cambio local mantiene la API sin escrituras', escrituras.length === 0);
    return casos;
  } finally {
    await context.close();
  }
}
