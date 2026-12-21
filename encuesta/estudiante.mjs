import * as K from './catalogo.mjs?v=23';
import {WHATSAPP_TITULACION, VERSION_CONSENTIMIENTO} from './config.js';
import {h, selector, campo, aviso, ocupado, enlaceWhatsApp} from './ui.mjs';
const vista = document.getElementById('vista'), wa = document.getElementById('whatsapp');
// El SDK se carga aparte para que el formulario aparezca aunque la red sea lenta.
const servicio = () => Promise.all([import('./firebase.mjs'), import('./datos.mjs?v=23')]).then(([f, d]) => ({api: d.estudiante(f.fs, f.db), mensajeError: d.mensajeError}));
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
      perfil = p; situacionGraduacion();
    }, error);
  }}, h('h2', {}, 'Identifíquese'), campo('Número de cédula o pasaporte', cedula, 'Si es extranjero, escriba el documento con el que se matriculó.'),
  h('label', {class: 'marca'}, acepto, h('span', {}, 'Acepto que el Instituto Superior Tecnológico Japón use mis datos y respuestas para dar seguimiento a mi titulación y mejorar sus servicios.')), msg, boton));
  cedula.focus({preventScroll: true});
}

const ficha = p => h('dl', {class: 'ficha'}, [['Nombres', p.nombres], ['Apellidos', p.apellidos], ['Carrera', K.carreraLegible(p.carrera)], ['Período académico', p.periodo], ['Sede', p.sede]].filter(x => x[1]).map(([a, b]) => h('div', {}, h('dt', {}, a), h('dd', {}, b))));

const pares = o => Object.entries(o);
const mismo = a => a.map(x => [x, x]);
function situacionGraduacion() {
  const eleccion = selector({required: true}, [['si', 'Sí, ya me gradué'], ['no', 'No, todavía no me he graduado']]);
  const msg = h('p', {hidden: true, role: 'alert'});
  paso(1, h('form', {class: 'panel', novalidate: true, onsubmit: ev => {
    ev.preventDefault();
    if (!eleccion.value) return aviso(msg, 'Indique si ya se graduó.', 'error');
    encuesta(eleccion.value === 'si');
  }}, h('h2', {}, '¿Ya se graduó?'), ficha(perfil), h('button', {type: 'button', class: 'enlace', onclick: identificar}, 'No soy yo, cambiar cédula'),
  campo('¿Usted ya se graduó en el Instituto Superior Tecnológico Japón?', eleccion), msg, h('button', {}, 'Continuar')));
}

function encuesta(graduado) {
  const msg = h('p', {hidden: true, role: 'alert'}), boton = h('button', {}, 'Enviar respuesta');
  const modalidad = selector({name: 'modalidad'}, mismo(graduado ? K.MODALIDADES_GRADUADOS : [...K.MODALIDADES_ACTIVAS, K.SIN_MODALIDAD]));
  const impedimento = selector({name: 'impedimento'}, pares(K.IMPEDIMENTOS));
  const detalle = h('div', {}), etapa = h('div', {});
  const fila = ([k, q], i) => h('fieldset', {class: 'requisito'}, h('legend', {}, (i + 1) + '. ' + q.nombre),
    h('div', {}, K.opcionesActuales(k).map(d => h('label', {class: d}, h('input', {type: 'radio', name: 'req_' + k, value: d}), h('span', {}, K.ESTADOS_REQUISITO[d])))));
  const escala = [[1,'1 — Muy insatisfecho'],[2,'2 — Insatisfecho'],[3,'3 — Neutral'],[4,'4 — Satisfecho'],[5,'5 — Muy satisfecho']];
  const siNo = [[ 'si', 'Sí' ], ['no', 'No']];
  const pintaEtapa = () => {
    const opciones = K.ETAPAS_MODALIDAD[modalidad.value];
    etapa.replaceChildren(...(K.necesitaEtapa(impedimento.value) && opciones
      ? [campo('¿En qué etapa está su modalidad de titulación?', selector({name: 'etapaModalidad'}, pares(opciones)))] : []));
  };
  const pintarDetalle = () => {
    const i = impedimento.value;
    const tramite = selector({name: 'tramitePendiente'}, pares(K.TRAMITES)), otro = h('div', {});
    tramite.addEventListener('change', () => otro.replaceChildren(...(tramite.value === 'otro' ? [campo('¿Qué trámite?', h('input', {name: 'otroTramite', maxlength: 300}))] : [])));
    detalle.replaceChildren(
      ...(K.necesitaRequisitos(i) ? [h('h3', {}, 'Estado de sus requisitos'), h('p', {class: 'nota'}, 'Indique qué requisitos tiene completos, cuáles le faltan o si no conoce su estado.'), ...Object.entries(K.REQUISITOS_ACTUALES).map(fila)] : []),
      etapa,
      ...(i === 'tramites' ? [campo('¿Qué trámite está esperando?', tramite), otro, campo('¿Desde cuándo está esperando? (si recuerda la fecha)', h('input', {name: 'esperaDesde', type: 'date', max: K.hoy()})), campo('¿Ha recibido alguna comunicación institucional?', selector({name: 'recibioComunicacion'}, siNo))] : [])
    );
    pintaEtapa();
  };
  modalidad.addEventListener('change', pintaEtapa);
  impedimento.addEventListener('change', pintarDetalle);
  const form = h('form', {class: 'panel', novalidate: true},
    h('h2', {}, graduado ? 'Su experiencia de titulación' : '¿Qué le falta para graduarse?'),
    h('p', {class: 'nota'}, perfil.nombres + ' ' + perfil.apellidos + ' · ' + K.carreraLegible(perfil.carrera)),
    campo(graduado ? '¿Mediante qué modalidad se graduó?' : '¿Qué modalidad de titulación seleccionó?', modalidad),
    ...(graduado ? [
      campo('¿Ya se incorporó?', selector({name: 'tituloEstado'}, pares(K.TITULO_ESTADOS))),
      h('h3', {}, 'Encuesta de satisfacción'),
      h('p', {class: 'nota'}, 'Califique estos cinco aspectos de su experiencia.'),
      ...Object.entries(K.ASPECTOS_ACTUALES).map(([k, n]) => campo(n, selector({name: 'sat_' + k}, escala))),
      campo('¿Qué tan probable es que recomiende estudiar en el Instituto Japón?', selector({name: 'nps'}, Array.from({length: 11}, (_, n) => [n, n === 0 ? '0 — Nada probable' : n === 10 ? '10 — Muy probable' : String(n)]))),
      campo('¿Qué debemos mejorar? (opcional)', h('textarea', {name: 'mejora', maxlength: 1500, rows: 3}))
    ] : [
      campo('¿Qué le impide graduarse actualmente?', impedimento), detalle,
      campo('¿Cuándo desea culminar su titulación?', selector({name: 'intencion'}, mismo(K.INTENCIONES))),
      campo('¿Necesita asesoramiento del área de Titulación?', selector({name: 'necesitaAyuda'}, siNo)),
      campo('¿Tiene alguna novedad o un dato mal registrado? (opcional)', h('textarea', {name: 'observaciones', maxlength: 1500, rows: 3}))
    ]),
    msg, h('div', {class: 'acciones'}, h('button', {type: 'button', class: 'secundario', onclick: situacionGraduacion}, 'Anterior'), boton));
  const leer = () => {
    const d = new FormData(form);
    const valor = k => d.get(k) || '';
    const booleano = k => valor(k) === 'si' ? true : valor(k) === 'no' ? false : undefined;
    return {versionEncuesta: 23, cedula: perfil.cedula, consentimiento: VERSION_CONSENTIMIENTO, graduadoDeclarado: graduado,
      modalidad: valor('modalidad'), tituloEstado: valor('tituloEstado'),
      satisfaccion: Object.fromEntries(Object.keys(K.ASPECTOS_ACTUALES).map(k => [k, Number(valor('sat_' + k))])),
      nps: valor('nps') === '' ? undefined : Number(valor('nps')), mejora: valor('mejora'),
      impedimento: valor('impedimento'), requisitos: Object.fromEntries(Object.keys(K.REQUISITOS_ACTUALES).map(k => [k, valor('req_' + k)])),
      etapaModalidad: valor('etapaModalidad'), tramitePendiente: valor('tramitePendiente'), otroTramite: valor('otroTramite'), esperaDesde: valor('esperaDesde'),
      recibioComunicacion: booleano('recibioComunicacion'), intencion: valor('intencion'), necesitaAyuda: booleano('necesitaAyuda'), observaciones: valor('observaciones')};
  };
  form.addEventListener('input', () => aviso(msg));
  form.onsubmit = ev => {
    ev.preventDefault();
    const {respuesta, errores} = K.validarRespuesta(leer());
    if (errores.length) { aviso(msg, errores.length > 3 ? 'Faltan ' + errores.length + ' respuestas. ' + errores[0] : errores.join('. ') + '.', 'error'); return; }
    ocupado(boton, msg, async () => {
      // Bloquea regresar durante el envío para no duplicar la respuesta.
      const anterior = form.querySelector('button[type="button"]'); anterior.disabled = true;
      try { await (await api()).enviar(respuesta); listo(respuesta); } finally { anterior.disabled = false; }
    }, error);
  };
  paso(2, form);
}

function listo(r) {
  const faltan = Object.entries(r.requisitos ?? {}).filter(([, v]) => ['proceso', 'pendiente'].includes(v)).map(([k]) => K.REQUISITOS_ACTUALES[k].nombre);
  paso(3, h('section', {class: 'panel'}, h('h2', {}, 'Información enviada'), h('p', {}, 'Gracias, ' + perfil.nombres + '. El área de Titulación recibió su información.'),
    r.graduadoDeclarado ? h('p', {}, 'Gracias por compartir su experiencia. Sus respuestas nos ayudarán a mejorar el proceso de titulación.') :
      [faltan.length > 0 && h('div', {}, h('p', {}, 'Requisitos que indicó como pendientes o en proceso:'), h('ul', {}, faltan.map(t => h('li', {}, t)))),
      r.etapaModalidad && h('p', {}, 'Etapa de titulación: ' + K.ETAPAS_MODALIDAD[r.modalidad]?.[r.etapaModalidad]),
      r.tramitePendiente && h('p', {}, 'Trámite reportado: ' + K.TRAMITES[r.tramitePendiente]),
      h('p', {}, 'Revisaremos su situación. Si necesita asesoramiento, escríbanos con el botón de abajo.')],
    h('p', {}, 'Si su situación cambia, puede volver a responder. Se conserva su historial.'),
    h('button', {type: 'button', class: 'secundario', onclick: identificar}, 'Terminar')));
}
identificar();
