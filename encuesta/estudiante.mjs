import * as K from './catalogo.mjs?v=20';
import {WHATSAPP_TITULACION, VERSION_CONSENTIMIENTO} from './config.js';
import {h, selector, campo, aviso, ocupado, enlaceWhatsApp} from './ui.mjs';
const vista = document.getElementById('vista'), wa = document.getElementById('whatsapp');
// El SDK se carga aparte para que el formulario aparezca aunque la red sea lenta.
const servicio = () => Promise.all([import('./firebase.mjs'), import('./datos.mjs')]).then(([f, d]) => ({api: d.estudiante(f.fs, f.db), mensajeError: d.mensajeError}));
servicio().catch(() => {});
let perfil = null, mensajeError = () => 'No hay conexión con Firebase. Revisa tu internet e inténtalo otra vez.';
async function api() { const x = await servicio(); mensajeError = x.mensajeError; return x.api; }
const error = e => e?.code === 'permission-denied' ? 'La encuesta todavía no está habilitada. Escribe a Titulación con el botón de abajo.' : e?.code || e?.name === 'TypeError' ? mensajeError(e) : e.message;

function paso(n, ...nodos) {
  document.querySelectorAll('#pasos li').forEach((li, i) => { li.className = i < n ? 'hecho' : i === n ? 'actual' : ''; if (i === n) li.setAttribute('aria-current', 'step'); else li.removeAttribute('aria-current'); });
  vista.replaceChildren(...nodos);
  wa.href = enlaceWhatsApp(WHATSAPP_TITULACION, perfil ? `Hola, soy ${perfil.nombres} ${perfil.apellidos}, de la carrera ${perfil.carrera}. Necesito asesoramiento para culminar mi titulación.` : 'Hola, necesito asesoramiento para culminar mi titulación.');
  if (n) { const t = vista.querySelector('h2'); t.tabIndex = -1; t.focus(); }
}

function identificar() {
  perfil = null;
  const msg = h('p', {hidden: true, role: 'alert'}), boton = h('button', {}, 'Continuar');
  const cedula = h('input', {name: 'cedula', maxlength: 24, autocomplete: 'off', autocapitalize: 'characters', spellcheck: 'false', required: true});
  const acepto = h('input', {type: 'checkbox', required: true});
  paso(0, h('form', {class: 'panel', novalidate: true, onsubmit: ev => {
    ev.preventDefault();
    ocupado(boton, msg, async () => {
      const doc = K.normalizarDocumento(cedula.value);
      if (doc.length < 5 || doc.length > 20 || !/\d/.test(doc)) throw new Error('Escribe los 10 dígitos de tu cédula o el número completo de tu pasaporte.');
      if (!acepto.checked) throw new Error('Para continuar debes aceptar el tratamiento de tus datos.');
      const p = await (await api()).perfil(K.cedulaConFormato(doc) ? doc : K.idDocumento(doc));
      if (!p) throw new Error(/^\d+$/.test(doc) && doc.length !== 10 ? `Escribiste ${doc.length} dígitos. Si tienes cédula ecuatoriana, deben ser 10. Si tu documento es extranjero, revísalo o escribe a Titulación con el botón de abajo.` : 'No encontramos ese documento en la base de Titulación. Revísalo o escribe a Titulación con el botón de abajo.');
      perfil = p; encuesta();
    }, error);
  }}, h('h2', {}, 'Identifícate'), campo('Número de cédula o pasaporte', cedula, 'Si eres extranjero, escribe el documento con el que te matriculaste.'),
  h('label', {class: 'marca'}, acepto, h('span', {}, 'Acepto que el Instituto Superior Tecnológico Japón use mis datos y respuestas para dar seguimiento a mi titulación y mejorar sus servicios.')), msg, boton));
  cedula.focus({preventScroll: true});
}

const ficha = p => h('dl', {class: 'ficha'}, [['Nombres', p.nombres], ['Apellidos', p.apellidos], ['Carrera', p.carrera], ['Período académico', p.periodo], ['Sede', p.sede]].filter(x => x[1]).map(([a, b]) => h('div', {}, h('dt', {}, a), h('dd', {}, b))));
const escala = (nombre, desde, hasta, texto) => h('fieldset', {class: 'escala'}, h('legend', {}, texto), h('div', {}, Array.from({length: hasta - desde + 1}, (_, i) => h('label', {}, h('input', {type: 'radio', name: nombre, value: i + desde}), h('span', {}, i + desde)))));

function encuesta() {
  const msg = h('p', {hidden: true, role: 'alert'}), boton = h('button', {}, 'Enviar respuestas'), detalle = h('div', {class: 'detalle'});
  const estado = selector({name: 'estado'}, Object.entries(K.ESTADOS).sort((a, b) => a[0] - b[0]), 'Selecciona tu estado');
  const form = h('form', {class: 'panel', novalidate: true}, h('h2', {}, 'Tu estado de titulación'), ficha(perfil), h('button', {type: 'button', class: 'enlace', onclick: identificar}, 'No soy yo, cambiar cédula'), campo('¿En qué etapa te encuentras?', estado), detalle, msg, boton);
  boton.hidden = true;
  const dias = () => {
    const nodo = form.querySelector('#dias'); if (!nodo) return;
    const e = K.espera(leer()); nodo.hidden = !e;
    if (e) nodo.textContent = `${e.proceso}: ${e.dias} ${e.dias === 1 ? 'día' : 'días'}`;
  };
  const fecha = (f, n, futura) => campo(K.etiquetaFecha(f.replace('*', ''), n) + (f.endsWith('*') ? '' : ' (opcional)'), h('input', {type: 'date', name: f.replace('*', ''), max: futura ? null : K.hoy(), oninput: dias}));
  estado.onchange = () => {
    const n = Number(estado.value), p = K.PREGUNTAS[n]; aviso(msg); boton.hidden = !p;
    if (!p) { detalle.replaceChildren(); return; }
    const correo = h('div', {class: 'detalle'});
    const otro = campo('¿Cuál es el otro motivo?', h('input', {name: 'otroMotivo', maxlength: 300})); otro.hidden = true;
    const alMarcar = ev => {
      const cajas = [...form.querySelectorAll('[name=motivos]')];
      if (ev.target.checked) for (const c of cajas) if (ev.target.value === K.NINGUNO ? K.REQUISITOS.includes(c.value) : K.REQUISITOS.includes(ev.target.value) && c.value === K.NINGUNO) c.checked = false;
      otro.hidden = !cajas.find(c => c.value === K.OTRO).checked;
    };
    detalle.replaceChildren(...[
      campo('Modalidad de titulación', selector({name: 'modalidad'}, (Number(estado.value) === K.GRADUADO ? K.MODALIDADES : [...K.MODALIDADES_ACTIVAS, K.SIN_MODALIDAD]).map(m => [m, m]))),
      ...p.fechas.map(f => fecha(f, n, (f.startsWith('fechaDefensa') || f.startsWith('fechaIncorporacion')) && n < 8)),
      p.notificado && h('fieldset', {class: 'opciones'}, h('legend', {}, n === 4 ? '¿Ya te notificaron por correo la fecha de examen o defensa?' : '¿Ya te notificaron por correo la fecha de incorporación?'), ['Sí', 'No'].map(t => h('label', {class: 'marca'}, h('input', {type: 'radio', name: 'notificado', value: t, onchange: () => { correo.replaceChildren(...(t === 'Sí' ? [fecha('fechaNotificacion*', n), fecha(n === 4 ? 'fechaDefensa' : 'fechaIncorporacion', n, true)] : [])); dias(); }}), h('span', {}, t)))),
      p.notificado && correo,
      p.fechas.length > 0 && n !== 9 && h('p', {id: 'dias', class: 'dias', hidden: true, role: 'status'}),
      p.motivos && h('fieldset', {class: 'opciones motivos'}, h('legend', {}, '¿Por qué no te has graduado todavía? Marca todo lo que aplique.'), K.MOTIVOS.map(m => h('label', {class: 'marca'}, h('input', {type: 'checkbox', name: 'motivos', value: m.nombre, onchange: alMarcar}), h('span', {}, m.nombre)))),
      p.motivos && otro,
      p.intencion && campo('¿Cuándo deseas culminar tu titulación?', selector({name: 'intencion'}, K.INTENCIONES.map(m => [m, m]))),
      p.satisfaccion && h('section', {class: 'detalle'}, h('h3', {}, 'Tu satisfacción'), h('p', {class: 'nota'}, '1: muy insatisfecho · 5: muy satisfecho'), Object.entries(K.ASPECTOS).map(([k, t]) => escala('sat_' + k, 1, 5, t)), h('p', {class: 'nota'}, '0: nada probable · 10: muy probable'), escala('nps', 0, 10, '¿Recomendarías el instituto?'), campo('¿Qué debería mejorar el instituto?', h('textarea', {name: 'mejora', maxlength: 1500, rows: 3}))),
      campo('Observaciones adicionales (opcional)', h('textarea', {name: 'observaciones', maxlength: 1500, rows: 3}))
    ].filter(Boolean));
  };
  function leer() {
    const d = new FormData(form), num = k => d.get(k) == null ? null : Number(d.get(k));
    return {
      cedula: perfil.cedula, consentimiento: VERSION_CONSENTIMIENTO, estado: Number(estado.value) || null, modalidad: d.get('modalidad'), motivos: d.getAll('motivos'), otroMotivo: d.get('otroMotivo') || '',
      ...Object.fromEntries(Object.keys(K.FECHAS).map(k => [k, d.get(k) || ''])), notificado: d.get('notificado') == null ? null : d.get('notificado') === 'Sí', intencion: d.get('intencion'),
      satisfaccion: Object.fromEntries(Object.keys(K.ASPECTOS).map(k => [k, num('sat_' + k)])), nps: num('nps'), mejora: d.get('mejora') || '', observaciones: d.get('observaciones') || ''
    };
  }
  form.addEventListener('input', () => aviso(msg));
  form.onsubmit = ev => {
    ev.preventDefault();
    const r = leer(), {errores} = K.validarRespuesta(r);
    if (errores.length) { aviso(msg, errores.length > 3 ? `Faltan ${errores.length} datos. Empieza por: ${errores[0]}.` : errores.join('. ') + '.', 'error'); return; }
    ocupado(boton, msg, async () => { await (await api()).enviar(r); listo(r); }, error);
  };
  paso(1, form);
}

function listo(r) {
  const ayuda = r.intencion === 'Necesito asesoramiento';
  paso(2, h('section', {class: 'panel'}, h('h2', {}, 'Respuestas enviadas'), h('p', {}, `Gracias, ${perfil.nombres}. Titulación recibió tu información.`),
    h('p', {}, ayuda ? 'Pediste asesoramiento: escribe ahora por WhatsApp para recibir ayuda más pronto.' : 'Si tu situación cambia, vuelve a esta página y responde otra vez. Se tomará en cuenta tu respuesta más reciente.'),
    h('button', {type: 'button', class: 'secundario', onclick: identificar}, 'Terminar')));
}
identificar();
