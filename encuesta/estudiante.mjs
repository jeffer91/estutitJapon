import * as K from './catalogo.mjs?v=22';
import {WHATSAPP_TITULACION, VERSION_CONSENTIMIENTO} from './config.js';
import {h, selector, campo, aviso, ocupado, enlaceWhatsApp} from './ui.mjs';
const vista = document.getElementById('vista'), wa = document.getElementById('whatsapp');
// El SDK se carga aparte para que el formulario aparezca aunque la red sea lenta.
const servicio = () => Promise.all([import('./firebase.mjs'), import('./datos.mjs?v=22')]).then(([f, d]) => ({api: d.estudiante(f.fs, f.db), mensajeError: d.mensajeError}));
servicio().catch(() => {});
let perfil = null, mensajeError = () => 'No hay conexión con Firebase. Revise su internet e inténtelo otra vez.';
async function api() { const x = await servicio(); mensajeError = x.mensajeError; return x.api; }
const error = e => e?.code === 'permission-denied' ? 'La encuesta todavía no está habilitada. Escriba a Titulación con el botón de abajo.' : e?.code || e?.name === 'TypeError' ? mensajeError(e) : e.message;

function paso(n, ...nodos) {
  document.querySelectorAll('#pasos li').forEach((li, i) => { li.className = i < n ? 'hecho' : i === n ? 'actual' : ''; if (i === n) li.setAttribute('aria-current', 'step'); else li.removeAttribute('aria-current'); });
  vista.replaceChildren(...nodos);
  wa.href = enlaceWhatsApp(WHATSAPP_TITULACION, perfil ? `Hola, soy ${perfil.nombres} ${perfil.apellidos}, de la carrera ${K.carreraLegible(perfil.carrera)}. Necesito asesoramiento para culminar mi titulación.` : 'Hola, necesito asesoramiento para culminar mi titulación.');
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
      if (doc.length < 5 || doc.length > 20 || !/\d/.test(doc)) throw new Error('Escriba los 10 dígitos de su cédula o el número completo de su pasaporte.');
      if (!acepto.checked) throw new Error('Para continuar debe aceptar el tratamiento de sus datos.');
      const p = await (await api()).perfil(K.cedulaConFormato(doc) ? doc : K.idDocumento(doc));
      if (!p) throw new Error(/^\d+$/.test(doc) && doc.length !== 10 ? `Escribió ${doc.length} dígitos. Si tiene cédula ecuatoriana, deben ser 10. Si su documento es extranjero, revíselo o escriba a Titulación con el botón de abajo.` : 'No encontramos ese documento en la base de Titulación. Revíselo o escriba a Titulación con el botón de abajo.');
      perfil = p; encuesta();
    }, error);
  }}, h('h2', {}, 'Identifíquese'), campo('Número de cédula o pasaporte', cedula, 'Si es extranjero, escriba el documento con el que se matriculó.'),
  h('label', {class: 'marca'}, acepto, h('span', {}, 'Acepto que el Instituto Superior Tecnológico Japón use mis datos y respuestas para dar seguimiento a mi titulación y mejorar sus servicios.')), msg, boton));
  cedula.focus({preventScroll: true});
}

const ficha = p => h('dl', {class: 'ficha'}, [['Nombres', p.nombres], ['Apellidos', p.apellidos], ['Carrera', K.carreraLegible(p.carrera)], ['Período académico', p.periodo], ['Sede', p.sede]].filter(x => x[1]).map(([a, b]) => h('div', {}, h('dt', {}, a), h('dd', {}, b))));

function encuesta() {
  const msg = h('p', {hidden: true, role: 'alert'}), boton = h('button', {}, 'Enviar');
  const fila = ([k, q], i) => h('fieldset', {class: 'requisito'}, h('legend', {}, `${i + 1}. ${q.nombre}`), h('div', {}, K.opcionesDe(k).map(d => h('label', {class: d}, h('input', {type: 'radio', name: 'req_' + k, value: d}), h('span', {}, K.DECLARA[d])))));
  const form = h('form', {class: 'panel', novalidate: true}, h('h2', {}, 'Estado de su expediente'), ficha(perfil), h('button', {type: 'button', class: 'enlace', onclick: identificar}, 'No soy yo, cambiar cédula'),
    h('p', {class: 'aviso'}, 'Indique cómo está cada requisito. ', h('b', {}, h('u', {}, 'Muy importante: si no completa todos los requisitos y aprueba su titulación, no podrá graduarse.'))), Object.entries(K.EXPEDIENTE).map(fila),
    campo('Proceso de titulación', selector({name: 'modalidad'}, [...K.MODALIDADES_ACTIVAS, K.SIN_MODALIDAD].map(m => [m, m]))),
    campo('¿Tiene alguna novedad o un dato mal registrado? (opcional)', h('textarea', {name: 'observaciones', maxlength: 1500, rows: 3}), 'Con gusto lo revisamos y validamos con usted.'), msg, boton);
  const leer = () => { const d = new FormData(form); return {cedula: perfil.cedula, consentimiento: VERSION_CONSENTIMIENTO, requisitos: Object.fromEntries(Object.keys(K.EXPEDIENTE).map(k => [k, d.get('req_' + k) ?? ''])), modalidad: d.get('modalidad') || '', observaciones: d.get('observaciones') || ''}; };
  form.addEventListener('input', () => aviso(msg));
  form.onsubmit = ev => {
    ev.preventDefault();
    const r = leer(), {errores} = K.validarRespuesta(r);
    if (errores.length) { aviso(msg, errores.length > 3 ? `Faltan ${errores.length} respuestas. Empiece por: ${errores[0].replace('Marque una opción en: ', '')}.` : errores.join('. ') + '.', 'error'); return; }
    ocupado(boton, msg, async () => { await (await api()).enviar(r); listo(r); }, error);
  };
  paso(1, form);
}

function listo(r) {
  const faltan = Object.entries(K.EXPEDIENTE).filter(([k]) => ['proceso', 'pendiente'].includes(r.requisitos[k])).map(([, q]) => q.nombre);
  paso(2, h('section', {class: 'panel'}, h('h2', {}, 'Información enviada'), h('p', {}, `Gracias, ${perfil.nombres}. El área de Titulación recibió su información.`),
    faltan.length > 0 && h('div', {}, h('p', {}, 'Le falta completar:'), h('ul', {}, faltan.map(t => h('li', {}, t)))),
    h('p', {}, faltan.length ? 'Estamos para ayudarle de forma personalizada: escríbanos con el botón de abajo.' : 'Validaremos sus requisitos y le contactaremos si hay alguna diferencia.'),
    h('p', {}, 'Si su situación cambia, vuelva a llenar este formulario. Se toma en cuenta la respuesta más reciente.'),
    h('button', {type: 'button', class: 'secundario', onclick: identificar}, 'Terminar')));
}
identificar();
