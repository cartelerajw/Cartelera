/* Prototipo estático: no peticiones a la API, guardados ni publicación. */
const e = s => String(s ?? '').replace(/[&<>"']/g, c => ({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const tipo = new URLSearchParams(location.search).get('programa') === 'publica' ? 'publica' : 'vida';
const doc = window.EJEMPLOS_CARTELERA[tipo];
document.getElementById('titulo').textContent = tipo === 'vida' ? 'Vida y Ministerio' : 'Reunión Pública';
document.querySelector('.programa').classList.add('programa-'+tipo);
document.getElementById('fecha-programa').textContent = new Date(doc.fecha+'T12:00:00').toLocaleDateString('es-UY',{weekday:'long',day:'numeric',month:'long',year:'numeric'});
document.getElementById('hora-programa').textContent = doc.hora.slice(0,5)+' · '+(doc.fin_previsto ? 'Fin previsto: '+doc.fin_previsto.slice(11,16) : 'Horario final pendiente de completar duraciones');
const color = seccion => ({'Tesoros de la Biblia':'tesoros','Seamos mejores maestros':'maestros','Nuestra vida cristiana':'vida'}[seccion] || 'neutral');
let seccionAnterior;
document.getElementById('actividades').innerHTML = doc.partes.map((p,i)=>{
  const nombre=p.seccion.trim() || 'Sin sección';
  // Solo agrupaciones consecutivas. Nunca se cambia el orden original.
  const titulo=nombre!==seccionAnterior?`<h3 class="seccion-titulo ${color(nombre)}">${e(nombre)}</h3>`:'';
  seccionAnterior=nombre;
  const horario=[p.hora_prevista?.slice(11,16),p.duracion_minutos!=null?`${p.duracion_minutos} min`:null].filter(Boolean).join(' · ');
  return titulo+`<section class="actividad ${p.asignaciones.length?'':'sin-puestos'}" aria-labelledby="parte-${i}"><div><h4 id="parte-${i}">${e(p.titulo || nombre)}</h4>${horario?`<p class="meta">${e(horario)}</p>`:''}${p.texto?`<p>${e(p.texto)}</p>`:''}</div><dl class="asignaciones">${p.asignaciones.map(a=>`<div><dt>${e(a.rol)}</dt><dd>${e(a.persona || 'Pendiente')}</dd></div>`).join('')}</dl></section>`;
}).join('');
if(doc.apoyos.length) document.getElementById('apoyos').innerHTML='<h3>Apoyo para la reunión</h3><dl>'+doc.apoyos.map(a=>`<div><dt>${e(a.funcion)}</dt><dd>${e(a.persona)}</dd></div>`).join('')+'</dl>';
document.getElementById('nota').textContent=doc.notas;
document.querySelectorAll('[data-ejemplo]').forEach(b=>b.addEventListener('click',()=>{document.getElementById('estado').textContent='Demostración visual: esta acción conservará el comportamiento actual de la aplicación. Aquí no se guarda ni publica.';}));
document.getElementById('mes').addEventListener('change',()=>{document.getElementById('estado').textContent='El selector es una muestra visual; el programa ficticio se mantiene para comparar diseños.';});
for(const [id,clase] of [['letra','letra-grande'],['contraste','alto-contraste']]) document.getElementById(id).addEventListener('click',event=>{const activo=document.documentElement.classList.toggle(clase);event.currentTarget.setAttribute('aria-pressed',String(activo));});
document.getElementById('sesion').addEventListener('click',event=>{const activo=event.currentTarget.textContent==='Iniciar sesión';document.querySelectorAll('.solo-editor').forEach(n=>n.hidden=!activo);event.currentTarget.textContent=activo?'Cerrar demostración':'Iniciar sesión';});
