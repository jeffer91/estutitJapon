import * as K from './catalogo.mjs?v=23';
import {h, selector, campo, tabla, aviso, ocupado, telefonoWhatsApp, enlaceWhatsApp} from './ui.mjs';
import {unir, filtrar, calcular, fechaLocal, REQ} from './indicadores.mjs?v=23';
import {CURSOS, EJES, ESTADO_CURSO, leerMatriz, sumar} from './matriz.mjs?v=23';
import {TIPOS, SITUACION, tipoArchivo, leerMatriculas, matriculasDe, leerIes, leerDocentes, igualPlano} from './archivos.mjs?v=23';
import {DOCS, FILTRO_DOCS, leerMatrizTitulacion, porAgregarDe, revisionesDe, soloTramite} from './titulacion.mjs?v=23';
import {loQueFalta, textoPendientes, componer, consta, difiere, textoProceso, enTexto, enHtml} from './mensaje.mjs?v=23';
import {gruposCorreo, destinatariosVigentes, diagnosticoCorreo} from './correo-seguimiento.mjs?v=35';
import {vistaIndicadores} from './vista-indicadores.mjs?v=23';
import {PERIODO_ACTUAL} from './config.js';
import {validarImportacion, filaEncabezado, CAMPOS, NIVEL_TITULACION, NIVEL_LISTA, cuenta} from './validar-importacion.mjs?v=23';
import {HOJAS, libro, plantilla} from './exportar.mjs?v=23';
import {generarClave, huellaDeClave, claveConFormato} from './cripto.mjs';
import {fusionar, cuerpo, puedeSerExtranjero} from './novedades.mjs?v=23';
import {bloqueReglas} from './reglas.mjs';
import {leerCopia, guardarCopia, borrarCopia} from './cache.mjs';
const vista = document.getElementById('vista'), sesion = document.getElementById('sesion');
const firebase = () => Promise.all([import('./firebase.mjs'), import('./datos.mjs?v=27')]).then(([f, d]) => ({...f, ...d}));
let api = null, clave = '', datos = null, lista = [], filtros = {}, seccion = 'indicadores', error = e => e.message, reposo;
const REGLAS_URL = 'https://console.firebase.google.com/project/japon-49890/firestore/rules';
const MINUTOS = 20;
async function conectar(c) { const f = await firebase(); error = f.mensajeError; return {f, api: await f.administracion(f.fs, f.db, c)}; }
const aviso0 = () => h('p', {hidden: true, role: 'alert'});
const entero = n => n == null ? '—' : n.toLocaleString('es-EC');
const decimal = n => n == null ? '—' : n.toLocaleString('es-EC', {minimumFractionDigits: 1, maximumFractionDigits: 1});
function descargar(blob, nombre) { const a = h('a', {href: URL.createObjectURL(blob), download: nombre}); document.body.append(a); a.click(); a.remove(); setTimeout(() => URL.revokeObjectURL(a.href), 2000); }

// ---------- Acceso ----------
function cerrarSesion(motivo = '') {
  api = null; clave = ''; datos = null; lista = []; filtros = {}; sincronizando = null; ultimaSincronizacion = 0; clearTimeout(reposo);
  document.querySelectorAll('dialog').forEach(d => d.remove()); sesion.replaceChildren(); ingreso(motivo);
}
function contarReposo() { if (!api) return; clearTimeout(reposo); reposo = setTimeout(() => cerrarSesion(`La sesión se cerró tras ${MINUTOS} minutos sin actividad.`), MINUTOS * 6e4); }
for (const t of ['pointerdown', 'keydown']) addEventListener(t, contarReposo);

// Clave recordada solo en este equipo, si la persona lo elige. «Salir» la olvida.
const RECUERDO = 'estutit-encuesta-clave';
const recordada = () => { try { return localStorage.getItem(RECUERDO) || ''; } catch { return ''; } };
const recordar = c => { try { if (c) localStorage.setItem(RECUERDO, c); else localStorage.removeItem(RECUERDO); } catch { /* sin almacenamiento */ } };
// Activa solo si Firebase niega el acceso público.
async function activarModulo({f, api: a}) {
  const abiertas = await f.comprobarReglas(f.fs, f.db);
  if (abiertas.length) throw new Error('No se activó: otras reglas del proyecto permiten acceso público. Corrige esto en Firebase: ' + abiertas.join(', ') + '.');
  await a.activar();
}
function ingreso(nota = '') {
  const msg = aviso0(), boton = h('button', {}, 'Entrar'), c = h('input', {type: 'password', name: 'clave', autocomplete: 'current-password', required: true, value: recordada()}), guardar = h('input', {type: 'checkbox', checked: !!recordada()});
  vista.replaceChildren(h('form', {class: 'panel estrecho', onsubmit: ev => { ev.preventDefault(); ocupado(boton, msg, async () => {
    const x = await conectar(c.value);
    if (!await x.api.entrar()) await activarModulo(x); // primer ingreso con la huella ya publicada
    recordar(guardar.checked ? c.value : ''); await abrir(x.api, c.value);
  }, e => error(e)); }}, h('h1', {}, 'Administración de titulación'), h('input', {type: 'text', name: 'usuario', autocomplete: 'username', value: 'titulacion', class: 'oculto', tabindex: -1, 'aria-hidden': 'true'}),
  campo('Clave administrativa', c), h('label', {class: 'marca'}, guardar, h('span', {}, 'Recordar en este equipo (no lo uses en equipos compartidos)')), msg, boton, h('button', {type: 'button', class: 'enlace', onclick: configurar}, 'Primera configuración')));
  aviso(msg, nota);
}
async function abrir(a, c) {
  api = a; clave = c; contarReposo();
  datos = await leerCopia(c);
  sesion.replaceChildren(h('button', {class: 'secundario', onclick: ev => actualizar(ev.currentTarget)}, 'Actualizar'), h('button', {class: 'secundario', onclick: () => { recordar(''); cerrarSesion(); }}, 'Salir'));
  if (location.hash === '#importar') seccion = 'importar';
  await traer(); if (api) marco();
}
// El panel solo toma en cuenta a quienes están en titulación.
const enTitulacion = () => unir(datos).filter(e => cuenta(e.nivel));
let sincronizando = null, ultimaSincronizacion = 0;
function traer() {
  if (sincronizando) return sincronizando;
  const p = traerDatos(); sincronizando = p; p.finally(() => { if (sincronizando === p) sincronizando = null; }).catch(() => {}); return p;
}
async function traerDatos() {
  const a = api;
  const base = await a.sincronizar(datos);
  const buzon = await a.recogerBuzon(base);
  const nuevos = buzon.recibidas ? await a.sincronizar(base) : base;
  if (api !== a) return buzon; // la sesión se cerró mientras tanto
  datos = nuevos; lista = enTitulacion(); ultimaSincronizacion = Date.now(); guardarCopia(clave, datos);
  return buzon;
}
async function actualizar(boton) {
  const msg = document.getElementById('general'); if (!msg) return;
  await ocupado(boton, msg, async () => {
    const b = await traer(); if (!api) return; mostrar();
    aviso(msg, b.recibidas ? `${b.recibidas} respuestas nuevas.` : 'No hay respuestas nuevas.');
    if (b.descartadas) msg.append(` Se descartaron ${b.descartadas} envíos no válidos o de cédulas que no están en la base.`);
  }, e => error(e));
}

// Bloque de reglas listo para copiar
function bloque(...huellas) {
  const t = bloqueReglas(...huellas), b = h('button', {type: 'button', class: 'secundario'}, 'Copiar reglas');
  b.onclick = async () => { await navigator.clipboard.writeText(t); b.textContent = 'Reglas copiadas'; };
  return [h('pre', {tabindex: 0}, t), h('div', {class: 'acciones'}, b, h('a', {class: 'boton secundario', target: '_blank', rel: 'noopener', href: REGLAS_URL}, 'Abrir reglas en Firebase'))];
}
function mostrarClave(c, nombre) {
  const b = h('button', {type: 'button', class: 'secundario'}, 'Copiar clave');
  b.onclick = async () => { await navigator.clipboard.writeText(c); b.textContent = 'Clave copiada'; };
  return [h('output', {class: 'clave'}, c), h('div', {class: 'acciones'}, b, h('button', {type: 'button', class: 'secundario', onclick: () => descargar(new Blob([`Clave administrativa de titulación\r\n${c}\r\n\r\nGuárdala en un lugar seguro. Da acceso a todos los datos de estudiantes.\r\n`], {type: 'text/plain'}), nombre)}, 'Descargar clave'))];
}
function configurar() {
  const msg = aviso0(), lugar = h('div', {class: 'detalle'}), reglas = h('div', {class: 'detalle'}), activar = h('button', {type: 'button'}, 'Comprobar y activar');
  const c = h('input', {type: 'text', autocomplete: 'off', spellcheck: 'false', placeholder: 'XXXXX-XXXXX-XXXXX-XXXXX-XXXXX-XXXXX'});
  const pintar = async () => reglas.replaceChildren(...(claveConFormato(c.value) ? bloque(await huellaDeClave(c.value)) : [h('p', {class: 'nota'}, 'Genera o escribe la clave para ver las reglas.')]));
  c.oninput = pintar;
  activar.onclick = () => ocupado(activar, msg, async () => {
    const x = await conectar(c.value);
    await activarModulo(x); seccion = 'importar'; await abrir(x.api, c.value);
  }, e => error(e));
  pintar();
  vista.replaceChildren(h('section', {class: 'panel'}, h('h1', {}, 'Primera configuración'),
    h('h2', {}, '1. Crea la clave administrativa'), h('p', {}, 'Se genera en este navegador y no se envía a nadie. Quien la tenga verá todos los datos. Si se pierde, no se puede recuperar desde aquí.'),
    h('div', {class: 'acciones'}, h('button', {type: 'button', onclick: () => { const n = generarClave(); c.value = n; lugar.replaceChildren(...mostrarClave(n, 'clave-titulacion.txt')); pintar(); }}, 'Generar clave')), lugar, campo('Clave administrativa', c),
    h('h2', {}, '2. Publica las reglas en Firebase'), h('p', {}, 'Pega este bloque dentro de «match /databases/{database}/documents». Si ya existen líneas para estutit_encuesta_perfiles, estutit_encuestas o estutit_seguimiento, reemplázalas. No borres las reglas de las demás aplicaciones.'), reglas,
    h('h2', {}, '3. Activa el módulo'), h('p', {}, 'Antes de activar se comprueba en Firebase que nadie sin la clave pueda listar, leer el expediente o modificar datos. Las reglas pueden tardar un minuto en aplicarse.'), msg,
    h('div', {class: 'acciones'}, activar, h('button', {type: 'button', class: 'secundario', onclick: () => ingreso()}, 'Volver'))));
}

// ---------- Panel ----------
const SECCIONES = {indicadores: ['Indicadores', verIndicadores], estudiantes: ['Estudiantes', verEstudiantes], pendientes: ['Pendientes', verPendientes], novedades: ['Novedades', verNovedades], correos: ['Correos', verCorreos], importar: ['Importar', verImportar], exportar: ['Exportar', verExportar], clave: ['Clave', verClave]};
function marco() {
  vista.replaceChildren(h('h1', {}, 'Administración de titulación'), h('nav', {'aria-label': 'Secciones'}, Object.entries(SECCIONES).map(([k, [t]]) => h('button', {'data-s': k, onclick: () => { seccion = k; aviso(document.getElementById('general')); mostrar(); if (k === 'correos') actualizarCorreo(); }}, t))),
    h('p', {id: 'general', hidden: true, role: 'status'}), h('div', {id: 'ajenos'}), h('div', {id: 'filtros'}), h('div', {id: 'contenido'}));
  mostrar();
}
function mostrar() {
  vista.querySelectorAll('nav button').forEach(b => { if (b.dataset.s === seccion) b.setAttribute('aria-current', 'page'); else b.removeAttribute('aria-current'); if (b.dataset.s === 'pendientes') { const n = abiertos(lista).length; b.textContent = n ? `Pendientes (${entero(n)})` : 'Pendientes'; } if (b.dataset.s === 'novedades') { const n = novedades().lista.filter(x => x.estado === 'pendiente').length; b.textContent = n ? `Novedades (${entero(n)})` : 'Novedades'; } });
  avisoAjenos();
  const usa = ['indicadores', 'estudiantes', 'pendientes', 'correos', 'exportar'].includes(seccion) && lista.length;
  document.getElementById('filtros').replaceChildren(...(usa ? [barraFiltros()] : []));
  contenido();
}
function confirmarQuitar(cedulas, quienes) {
  const usados = cedulas.filter(c => datos.seguimiento[c] || Object.values(datos.respuestas).some(r => r.cedula === c)).length;
  return confirm(`Se quitarán definitivamente ${entero(cedulas.length)} estudiantes ${quienes}.${usados ? ` ${entero(usados)} ya tienen respuestas o seguimiento, que también se borrarán.` : ''} No se puede deshacer. ¿Continuar?`);
}
// Fichas guardadas que no cuentan en el panel: de otros niveles, o cargadas antes de que se guardara el nivel.
function avisoAjenos() {
  const p = Object.values(datos.perfiles), otros = p.filter(x => x.nivel && !cuenta(x.nivel)).map(x => x.cedula), sin = p.filter(x => !x.nivel).map(x => x.cedula), msg = aviso0(), prog = h('progress', {hidden: true});
  const boton = (texto, lista, quienes, clase) => { const b = h('button', {class: clase}, texto); b.onclick = () => ocupado(b, msg, async () => {
    if (!confirmarQuitar(lista, quienes)) return;
    prog.hidden = false; prog.max = lista.length; prog.value = 0;
    try { await api.quitar(lista, datos, k => { prog.value = k; contarReposo(); }); } finally { prog.hidden = true; await traer().catch(() => {}); }
    mostrar(); aviso(document.getElementById('general'), `${entero(lista.length)} estudiantes quitados.`);
  }, e => error(e)); return b; };
  document.getElementById('ajenos').replaceChildren(...(otros.length + sin.length ? [h('section', {class: 'panel ajenos'}, h('h2', {}, lista.length ? `El panel cuenta solo a los ${entero(lista.length)} estudiantes de nivel 4` : 'Todavía no hay estudiantes de nivel 4'),
    otros.length > 0 && h('p', {}, `Hay ${entero(otros.length)} guardados de otros niveles. No se cuentan y puedes quitarlos.`),
    sin.length > 0 && h('p', {}, `Hay ${entero(sin.length)} guardados sin nivel, porque se cargaron antes de que el panel lo leyera. Sube otra vez sus Excel en «Importar»: los de nivel 4 aparecerán y los demás se quitarán.`),
    msg, h('div', {class: 'acciones'}, sin.length > 0 && seccion !== 'importar' && h('button', {onclick: () => { seccion = 'importar'; mostrar(); }}, 'Ir a Importar'), otros.length > 0 && boton(`Quitar ${entero(otros.length)} de otros niveles`, otros, 'de otros niveles', 'secundario'), sin.length > 0 && boton(`Quitar ${entero(sin.length)} sin nivel`, sin, 'sin nivel registrado; algunos podrían ser de nivel 4', 'secundario'), prog))] : []));
}
const contenido = () => document.getElementById('contenido').replaceChildren(...[SECCIONES[seccion][1](filtrar(lista, filtros))].flat());
const vacio = () => h('section', {class: 'panel'}, h('h2', {}, 'Todavía no hay estudiantes'), h('p', {}, 'Importa el Excel o CSV con la base de estudiantes para empezar.'), h('button', {onclick: () => { seccion = 'importar'; mostrar(); }}, 'Importar estudiantes'));

function barraFiltros() {
  const unicos = k => [...new Set(lista.map(e => e[k]).filter(Boolean))].sort((a, b) => a.localeCompare(b, 'es')).map(x => [x, x]);
  const cuenta = h('p', {class: 'nota', role: 'status'}), resumen = h('summary', {});
  const contar = () => { cuenta.textContent = `${entero(filtrar(lista, filtros).length)} de ${entero(lista.length)} estudiantes`; const n = Object.keys(filtros).filter(k => !['texto','carrera','estado'].includes(k) && filtros[k]).length; resumen.textContent = n ? `Más filtros (${n} activos)` : 'Más filtros'; };
  const pon = (k, v) => { if (v) filtros[k] = v; else delete filtros[k]; pagina = 0; contar(); contenido(); };
  const sel = (k, t, pares) => campo(t, selector({onchange: e => pon(k, e.target.value)}, pares, 'Todos', filtros[k]));
  const inp = (k, t, a) => campo(t, h('input', {...a, value: filtros[k] || '', oninput: e => pon(k, e.target.value)}));
  const propio = x => [x, x];
  const fase = [['completo', 'Cumple'], ['no', 'No cumple'], ['proceso', 'En proceso'], ['cero', 'Sin avance o reprobado'], ['sin', 'Sin dato']];
  const grupo = (titulo, claves, ...controles) => h('details', {class: 'filtro-grupo', open: claves.some(k => filtros[k])}, h('summary', {}, titulo), h('div', {class: 'rejilla filtros-campos'}, controles));
  const avanzados = h('details', {class: 'filtros-avanzados'}, resumen, h('div', {class: 'filtros-grupos'}, grupo("Académicos y matrícula", ["periodo","sede","nivel","situacion","saldo","modalidad"], sel('periodo', 'Período académico', unicos('periodo')), sel('sede', 'Sede', unicos('sede')), sel('nivel', 'Nivel', unicos('nivel')), sel('situacion', 'Matrícula', Object.entries(SITUACION)), sel('saldo', 'Saldo', [['si', 'Con saldo pendiente']]), sel('modalidad', 'Modalidad', [['con', 'Con modalidad'], ['sin', 'Sin modalidad'], ...K.MODALIDADES.map(propio)])),
    grupo("Requisitos y documentos", ["documento","listo","falta","niveles","practicas","vinculacion","ingles","ejes","carpeta","requisito"], sel('documento', 'Documentos', Object.entries(FILTRO_DOCS)), sel('listo', 'Listo para titularse', [['si', 'Sí'], ['no', 'No, le falta algo']]), sel('falta', 'Le falta solo', Object.entries(REQ)), sel('niveles', 'Malla aprobada', fase), sel('practicas', 'Prácticas (240 h)', fase), sel('vinculacion', 'Vinculación (96 h)', fase), sel('ingles', 'Inglés B1', fase), sel('ejes', 'Ejes transversales', fase), sel('carpeta', 'Carpeta', [['completo', 'Entregada'], ['no', 'Pendiente'], ...(filtros.carpeta === 'cero' ? [['cero', 'Pendiente']] : [])]), sel('requisito', 'Requisito pendiente', K.REQUISITOS.map(propio))),
    grupo("Graduación y encuesta", ["graduacionDeclarada","impedimento","tramite","ayuda","respondio","difiere","desde","hasta"], sel('graduacionDeclarada', 'Graduación declarada', [['si', 'Sí'], ['no', 'No']]), sel('impedimento', 'Qué le impide graduarse', Object.entries(K.IMPEDIMENTOS)), sel('tramite', 'Trámite pendiente', Object.entries(K.TRAMITES)), sel('ayuda', 'Solicita asesoramiento', [['si', 'Sí']]), sel('respondio', 'Encuesta', [['si', 'Respondió'], ['no', 'No ha respondido']]), sel('difiere', 'Encuesta y registros', [['si', 'No coinciden'], ...Object.entries(K.EXPEDIENTE_TODOS).map(([k, q]) => [k, 'No coincide: ' + q.nombre])]), inp('desde', 'Respondió desde', {type: 'date'}), inp('hasta', 'Respondió hasta', {type: 'date'})),
    grupo("Contacto y seguimiento", ["invitado","intencion","recuperacion","dias","contacto"], sel('invitado', 'Invitación', [['si', 'Invitado por correo']]), sel('intencion', 'Intención de culminar', K.INTENCIONES.map(propio)), sel('recuperacion', 'Etapa de recuperación', Object.entries(K.RECUPERACION)), inp('dias', 'Días de espera, mínimo', {type: 'number', min: 0}), h('label', {class: 'marca'}, h('input', {type: 'checkbox', checked: !!filtros.contacto, onchange: e => pon('contacto', e.target.checked ? K.hoy() : '')}), h('span', {}, 'Contacto hoy o vencido')))));
  contar();
  return h('section', {class: 'panel filtros filtros-compactos', 'aria-label': 'Filtros'},
    h('div', {class: 'rejilla filtros-principales'}, inp('texto', 'Buscar', {type: 'search', placeholder: 'Nombre, cédula o pasaporte'}), sel('carrera', 'Carrera', unicos('carrera')), sel('estado', 'Estado de titulación', [['sin', 'Sin información'], ...Object.entries(K.ESTADOS)])),
    h('div', {class: 'filtros-pie'}, avanzados, h('div', {class: 'filtros-resumen'}, cuenta, h('button', {class: 'enlace', onclick: () => { filtros = {}; pagina = 0; mostrar(); }}, 'Quitar filtros'))));
}

let apartado = 'resumen';
function verIndicadores(l) {
  if (!lista.length) return vacio();
  return vistaIndicadores({k: calcular(l), apartado, cambiar: id => { apartado = id; contenido(); document.querySelector('.lateral [aria-current]')?.focus({preventScroll: true}); },
    abrir: f => { filtros = {...filtros, ...f}; pagina = 0; seccion = 'estudiantes'; mostrar(); scrollTo(0, 0); }});
}

let pagina = 0; const POR_PAGINA = 50;
const cumple = t => h('span', {class: 'cumple'}, '✓ ' + t);
const inglesCorto = e => e.ingles.fase === 'completo' ? cumple('B1') : e.ingles.nivel || (e.ingles.cursa ? `Cursa ${e.ingles.cursa}` : e.ingles.fase === 'cero' ? 'Reprobado' : '');
const ejesCorto = e => e.ejes.fase === 'completo' ? cumple('3 de 3') : e.ejes.fase === 'sin' ? '' : `${e.ejes.aprobados.length} de 3`;
const horasCorto = x => !x ? '' : x.completa ? h('span', {class: 'cumple'}, '✓ Completa') : `${x.horas} de ${x.meta} h`;
const REQ_IND = [['malla','MC','Malla curricular'],['practicas','PR','Prácticas preprofesionales'],['vinculacion','VS','Vinculación'],['ingles','IN','Inglés'],['ejes','ET','Ejes transversales'],['adeudar','ND','No adeudar'],['libro','DL','Donación del libro'],['carpeta','CG','Carpeta de graduación'],['titulacion','TI','Titulación']];
function indicadoresReq(e) {
  const estados = REQ_IND.map(([k, sigla, nombre]) => {
    const oficial = k === 'adeudar' && e.matricula?.saldo ? 'pendiente' : consta(e,k);
    const declarado = e.r?.requisitos?.[k];
    const diferencia = difiere(e,k) || (!!oficial && !!declarado && !['na','desconoce'].includes(declarado) && (oficial === 'cumplido') !== (declarado === 'cumplido'));
    const clase = diferencia ? 'revision' : oficial === 'cumplido' ? 'si' : ['pendiente','proceso'].includes(oficial) ? 'no' : 'sin';
    const horas = ['practicas','vinculacion'].includes(k) && e[k] ? ' · '+e[k].horas+' de '+e[k].meta+' h' : '';
    const detalle = nombre+': '+({si:'Cumplido',no:'Pendiente',sin:'Sin verificar',revision:'Diferencia por revisar'}[clase])+horas+(declarado ? ' · Declara: '+(K.ESTADOS_REQUISITO[declarado] || declarado) : '');
    return {clase, nodo:h('span',{class:'req-ind '+clase,title:detalle,'aria-label':detalle,tabindex:0},sigla)};
  });
  return h('div',{class:'req-ind-wrap'},h('div',{class:'req-ind-grid'},estados.map(x=>x.nodo)),h('small',{class:'req-ind-total'},estados.filter(x=>x.clase==='si').length+'/'+estados.length+' verificados'));
}
const leyendaReq = () => h('div',{class:'req-leyenda'},REQ_IND.map(([,s,n])=>h('span',{},h('b',{},s), ' '+n)),h('span',{},' · Verde: cumplido · Rojo: pendiente · Gris: sin verificar · Amarillo: diferencia'));
function accionCompacta(b, simbolo, tipo) {
  if(!b)return b;
  const nombre=b.textContent; b.title=nombre; b.setAttribute('aria-label',nombre);
  b.classList.add('accion-icono','accion-'+tipo); b.textContent=simbolo; return b;
}
function botonEnviadoManual(e) {
  if(e.r || e.graduado || e.s.respondioCorreo || (e.s.invitado && !e.s.correoPreparado)) return false;
  return h('button',{type:'button',class:'enlace',onclick:ev=>{
    if(!confirm('¿Confirmas que ya enviaste el correo a '+e.nombre+'?'))return;
    ocupado(ev.currentTarget,document.getElementById('general'),async()=>{
      await traer(); const actual=lista.find(x=>x.cedula===e.cedula);
      if(!actual)throw new Error('No se encontró el expediente.');
      if(!actual.s.invitado || actual.s.correoPreparado) await api.guardarSeguimiento(e.cedula,{correoPreparado:null,invitado:K.hoy(),ultimoContacto:K.hoy(),invitadoFechaHora:new Date().toISOString(),invitaciones:(Number(actual.s.invitaciones)||(actual.s.invitado?1:0))+1},'Envío confirmado manualmente');
      await traer();mostrar();aviso(document.getElementById('general'),'Envío registrado en Firebase.');
    },x=>error(x));
  }},'Marcar como enviado');
}
function botonRespuestaCorreo(e) {
  return h('button',{type:'button',class:'enlace',onclick:ev=>{
    const quitar=!!e.s.respondioCorreo;
    if(!confirm((quitar?'¿Quitar marca de respuesta al correo de ':'¿Registrar respuesta al correo de ')+e.nombre+'?'))return;
    ocupado(ev.currentTarget,document.getElementById('general'),async()=>{await traer();await api.guardarSeguimiento(e.cedula,{respondioCorreo:quitar?null:new Date().toISOString(),correoPreparado:null},quitar?'Se retiró la marca de respuesta al correo':'Respondió directamente al correo');await traer();mostrar();},x=>error(x));
  }},e.s.respondioCorreo?'Quitar respuesta correo':'Respondió al correo');
}
function botonBorrarEncuesta(e) {
  return e.r && h('button',{type:'button',class:'enlace borrar-encuesta',title:'Borrar solo las respuestas de la encuesta',onclick:ev=>{
    if (!confirm('¿Eliminar las respuestas de '+e.nombre+' ('+e.cedula+')? Se conservarán su ficha académica y seguimiento. No se puede deshacer.')) return;
    const msg = document.getElementById('general');
    ocupado(ev.currentTarget,msg,async()=>{await traer();await api.restablecerEncuesta(e.cedula,datos);await traer();mostrar();aviso(document.getElementById('general'),'Encuesta eliminada.');},x=>error(x));
  }},'Borrar encuesta');
}
function verEstudiantes(l) {
  if (!lista.length) return vacio();
  if (!l.length) return h('section', {class: 'panel'}, h('p', {}, 'Ningún estudiante coincide con los filtros.'));
  const paginas = Math.ceil(l.length / POR_PAGINA); pagina = Math.min(pagina, paginas - 1);
  const ir = n => { pagina = n; contenido(); };
  return h('section', {class: 'panel'}, leyendaReq(), tabla(['Cédula', 'Estudiante', 'Encuesta', 'Pendientes', 'Carrera', 'Nivel', 'Matrícula', 'Estado de titulación', 'Modalidad', 'Requisitos', 'Etapa', 'Espera', 'Próximo contacto', 'Responsable', 'Acciones'], l.slice(pagina * POR_PAGINA, (pagina + 1) * POR_PAGINA).map(e => [
    e.documento || e.cedula, h('button', {class: 'enlace', onclick: () => ficha(e.cedula)}, e.nombre), e.r ? 'Respondió' : 'Sin responder', h('div', {class: 'col-pendientes'}, pendientesDe(e).some(x => !x.hecho) && h('b', {}, entero(pendientesDe(e).filter(x => !x.hecho).length)), h('button', {type: 'button', class: 'enlace', 'aria-label': 'Agregar pendiente a ' + propio(e.nombre), onclick: () => editarPendiente(e)}, '+ Agregar')), e.carrera, (e.nivel || '').replace('Nivel ', ''), e.situacion === 'sin' ? '' : SITUACION[e.situacion], e.estadoTexto, e.modalidad, indicadoresReq(e), K.RECUPERACION[e.recuperacion], e.espera ? `${e.espera.dias} días` : '', e.s.proximoContacto || '', e.s.responsable || '', h('div',{class:'f-acciones-fila'},botonEnviadoManual(e),botonRespuestaCorreo(e),botonBorrarEncuesta(e))])),
  paginas > 1 && h('div', {class: 'acciones'}, h('button', {class: 'secundario', disabled: !pagina, onclick: () => ir(pagina - 1)}, 'Anterior'), h('span', {}, `Página ${pagina + 1} de ${paginas}`), h('button', {class: 'secundario', disabled: pagina === paginas - 1, onclick: () => ir(pagina + 1)}, 'Siguiente')));
}

// ---------- Ficha individual ----------
const propio = t => String(t ?? '').toLowerCase().replace(/(^|[\s'-])(\p{L})/gu, (m, a, b) => a + b.toUpperCase()).replace(/\s(De|Del|La|Las|Los|Y)(?=\s)/g, m => m.toLowerCase());
const telefonoLegible = t => /^09\d{8}$/.test(t ?? '') ? `${t.slice(0, 3)} ${t.slice(3, 6)} ${t.slice(6)}` : t;
function ficha(cedula) {
  const e = lista.find(x => x.cedula === cedula), r = e.r, s = e.s, msg = aviso0();
  const dl = p => h('dl', {class: 'ficha'}, p.map(([a, b]) => h('div', {}, h('dt', {}, a), b === '' || b == null || b === false ? h('dd', {class: 'falta'}, 'Sin registrar') : h('dd', {}, b))));
  const pares = p => dl(p.filter(x => x[1] !== '' && x[1] != null));
  const nombre = propio(e.nombre), iniciales = ((e.nombres || '')[0] || '') + ((e.apellidos || '')[0] || '');
  const tel = telefonoWhatsApp(e.telefono), correo = e.correoPersonal || e.correoInstitucional;
  const saludo = `Reciba un cordial saludo, ${propio(e.nombres)}. Le escribimos del área de Titulación del Universitario Japón para acompañarle en su proceso de titulación.`;
  const c = {
    modalidad: selector({}, [...new Set([...K.MODALIDADES_GRADUADOS, s.modalidad, K.SIN_MODALIDAD].filter(Boolean))].map(m => [m, m]), e.titulacion ? `Según la matriz de cursos: ${e.titulacion.nombre}` : e.modalidadTitulacion ? `Según el Excel: ${e.modalidadTitulacion}` : r?.modalidad ? `Según la encuesta: ${r.modalidad}` : 'Sin registrar', s.modalidad || ''),
    carpeta: h('input', {type: 'checkbox', checked: !!s.carpeta}), carpetaFecha: h('input', {type: 'date', value: s.carpeta || '', max: K.hoy()}),
    estado: selector({}, Object.entries(K.ESTADOS), 'Sin información', e.estado), etapa: selector({}, Object.entries(K.RECUPERACION), null, e.recuperacion),
    ultimo: h('input', {type: 'date', value: s.ultimoContacto || '', max: K.hoy()}), proximo: h('input', {type: 'date', value: s.proximoContacto || ''}),
    responsable: h('input', {value: s.responsable || '', maxlength: 100, list: 'responsables'}), obs: h('textarea', {rows: 3, maxlength: 3000}), nota: h('textarea', {rows: 2, maxlength: 1000, placeholder: 'Ejemplo: llamada, se envió lista de requisitos'})
  };
  c.obs.value = s.observaciones || '';
  const carpetaCampo = campo('Fecha de entrega', c.carpetaFecha); carpetaCampo.hidden = !s.carpeta;
  c.carpeta.onchange = () => { carpetaCampo.hidden = !c.carpeta.checked; c.carpetaFecha.value = c.carpeta.checked ? s.carpeta || K.hoy() : ''; };
  c.etapa.onchange = () => { if (c.etapa.value === '9') c.estado.value = '9'; };
  c.estado.onchange = () => { if (c.estado.value) c.etapa.value = String(Math.max(Number(c.etapa.value), K.ETAPA_POR_ESTADO[c.estado.value])); };
  const hist = h('div', {}, h('p', {class: 'nota'}, 'Cargando…'));
  const boton = h('button', {}, 'Guardar seguimiento');
  const enlaceCorreo = correo && `mailto:${encodeURIComponent(correo).replace('%40', '@')}?subject=${encodeURIComponent('Su proceso de titulación')}&body=${encodeURIComponent(saludo)}`;
  const aprobados = (e.nivelesAprobados || '').split(', '), total = Math.max(4, ...aprobados.map(n => ['I', 'II', 'III', 'IV', 'V', 'VI', 'VII', 'VIII'].indexOf(n) + 1));
  const niveles = e.nivelesAprobados ? h('span', {class: 'f-niveles'}, ['I', 'II', 'III', 'IV', 'V', 'VI', 'VII', 'VIII'].slice(0, total).map(n => { const si = aprobados.includes(n); return h('span', {class: si ? 'si' : '', title: `Nivel ${n}: ${si ? 'aprobado' : 'pendiente'}`}, n, h('span', {class: 'oculto'}, si ? ' aprobado' : ' pendiente')); })) : '';
  const horas = x => x && h('span', {class: 'f-horas' + (x.completa ? ' completa' : '')}, h('span', {}, x.completa ? `✓ Completas: ${x.horas} h` : `${x.horas} de ${x.meta} h`), h('span', {class: 'f-pista', 'aria-hidden': 'true'}, h('i', {style: `width:${Math.min(100, x.horas / x.meta * 100)}%`})), !x.completa && h('small', {}, `Faltan ${x.meta - x.horas} h`));
  const bloqueF = (titulo, ...hijos) => h('section', {class: 'f-bloque'}, h('h3', {}, titulo), hijos);
  const escala = v => h('span', {class: 'f-nota', role: 'img', 'aria-label': `${v} de 5`}, [1, 2, 3, 4, 5].map(i => h('i', {class: i <= v ? 'si' : ''})), h('b', {}, v));
  const avance = h('section', {class: 'f-avance', 'aria-label': 'Avance de titulación'}, h('div', {}, h('b', {}, K.RECUPERACION[e.recuperacion]), h('span', {}, `Etapa ${e.recuperacion} de 9`)),
    h('div', {class: 'f-barra', 'aria-hidden': 'true'}, Object.keys(K.RECUPERACION).map(k => h('i', {class: k < e.recuperacion ? 'hecho' : Number(k) === e.recuperacion ? 'actual' : '', title: K.RECUPERACION[k]}))));
  const volver = () => { d.close(); ficha(cedula); };
  const pend = pendientesDe(e).filter(x => !x.hecho).map(x => ({x, f: filaPendiente(e, x, volver)}));
  const vistas = {
    Resumen: [pend.length > 0 && h('section', {class: 'f-pendientes'}, h('h3', {}, `Pendientes (${pend.length})`), h('ul', {}, pend.map(({x, f}) => h('li', {}, f.caja, h('div', {}, f.texto, x.limite && h('small', {}, x.limite < K.hoy() ? `Vencido: ${x.limite}` : `Hasta ${x.limite}`), f.msg))))), h('div', {class: 'f-columnas'},
      bloqueF('Contacto', dl([['Teléfono', telefonoLegible(e.telefono)], ['Correo institucional', e.correoInstitucional], ['Correo personal', e.correoPersonal]])),
      bloqueF('Datos académicos', dl([['Carrera', e.carrera], ['Sede', e.sede], ['Período académico', e.periodo], ['Nivel de inscripción', e.nivel], ['Matrícula', e.situacion === 'sin' ? '' : `${SITUACION[e.situacion]} (${e.periodoMatriz})`], ...(e.matricula ? [['Sección y coordinación', [e.matricula.seccion, e.matricula.coordinacion, e.matricula.paralelo && 'paralelo ' + e.matricula.paralelo].filter(Boolean).join(' · ')]] : []), ...(e.ies?.segunda || e.ies?.tercera ? [['Materias repetidas', [e.ies.segunda && `${e.ies.segunda} en segunda matrícula`, e.ies.tercera && `${e.ies.tercera} en tercera`].filter(Boolean).join(', ')]] : []), ['Niveles aprobados', niveles], ['Modalidad de titulación', e.modalidad]])),
      bloqueF('Requisitos', indicadoresReq(e), dl([['Prácticas preprofesionales', horas(e.practicas)], ['Vinculación con la sociedad', horas(e.vinculacion)], ['Inglés (B1)', e.ingles.fase !== 'sin' && h('span', {}, e.ingles.fase === 'completo' ? cumple('B1 aprobado') : e.ingles.nivel ? `Aprobado hasta ${e.ingles.nivel}` : e.ingles.cursa ? '' : 'Reprobado', e.ingles.fase !== 'completo' && e.ingles.cursa && h('small', {class: 'f-linea'}, `Cursando ${e.ingles.cursa}`))],
        ['Ejes transversales', e.ejes.fase !== 'sin' && h('span', {}, EJES.map(k => { const x = e.cursos?.[k]?.e; return h('span', {class: 'f-linea' + (x === 'aprobado' ? ' cumple' : '')}, `${x === 'aprobado' ? '✓ ' : ''}${CURSOS[k]}${x === 'aprobado' ? '' : `: ${(ESTADO_CURSO[x] ?? 'sin dato').toLowerCase()}`}`); }))],
        ['Práctica laboral I y II', e.cursos?.practica && ESTADO_CURSO[e.cursos.practica.e]], ['Curso de titulación', e.titulacion && `${e.titulacion.nombre}: ${ESTADO_CURSO[e.titulacion.estado].toLowerCase()}`], ['Carpeta de graduación', s.carpeta ? h('span', {class: 'cumple'}, `✓ Entregada el ${s.carpeta}`) : 'Pendiente de entrega']])),
      e.revision && bloqueF('Revisión de titulación', dl([...(e.revision.faltan ? [['Documentos que faltan', e.revision.sinDocumentos ? 'No tiene documentos registrados' : e.revision.faltan.length ? h('span', {}, e.revision.faltan.map(k => h('span', {class: 'f-linea'}, DOCS[k] + (k === 'idiomas' && soloTramite(e) ? ' (B1 ya aprobado, falta entregarlo)' : '')))) : 'Ninguno anotado']] : []), ...[['Anotación original', e.revision.nota], ['Tutor', e.revision.tutor && propio(e.revision.tutor)], ['Tema', e.revision.tema], ['Individual o pareja', e.revision.grupo && propio(e.revision.grupo)], ['Docente calificador', e.revision.calificador && propio(e.revision.calificador)], ['Período de la matriz', e.revision.periodo]].filter(x => x[1])])),
      bloqueF('Situación actual', dl([['Estado de titulación', e.estadoTexto], ['Días de espera', e.espera ? `${e.espera.dias} (${e.espera.proceso.toLowerCase()})` : 'No aplica'], ['Intención de culminar', e.intencion], ...(e.matricula ? [['Saldo', e.matricula.saldo ? `Tenía saldo pendiente en la matriz ${e.matricula.periodo}` : 'Sin saldo']] : [])]),
        e.motivos.length > 0 && h('div', {}, h('p', {class: 'nota'}, 'Pendientes declarados'), h('ul', {class: 'f-lista'}, e.motivos.map(m => h('li', {}, m))))),
      bloqueF('Seguimiento', dl([['Responsable', s.responsable], ['Último contacto', s.ultimoContacto], ['Próximo contacto', s.proximoContacto], ['Invitación a la encuesta', s.invitado], ['Observaciones', s.observaciones]])))],
    Encuesta: [r && h('button', {class: 'secundario', onclick: ev => { if (confirm(`¿Borrar todas las respuestas de ${nombre} (${cedula})? Se conserva su ficha y seguimiento.`)) ocupado(ev.currentTarget, msg, async () => { await traer(); await api.restablecerEncuesta(cedula, datos); await traer(); d.close(); mostrar(); }, x => error(x)); }}, 'Restablecer encuesta'), r?.requisitos && h('section', {class: 'f-bloque'}, h('h3', {}, 'Requisitos que declara'), tabla(['Requisito', 'Declara', 'Según registros', ''], Object.entries(K.EXPEDIENTE_TODOS).filter(([k]) => Object.hasOwn(r.requisitos, k)).map(([k, q]) => [q.nombre, K.ESTADOS_REQUISITO[r.requisitos[k]], K.DECLARA[consta(e, k)] ?? 'Sin dato', difiere(e, k) ? h('b', {class: 'etiqueta error'}, 'No coincide') : '']))),
      r ? h('div', {class: 'f-columnas'},
      bloqueF('Respuesta', pares([['Fecha', fechaLocal(r.fecha)], ['Estado declarado', r.versionEncuesta === 23 && r.graduadoDeclarado ? 'Graduado' : K.ESTADOS[r.estado]], ['Modalidad', r.modalidad], ['¿Se graduó?', r.versionEncuesta === 23 ? (r.graduadoDeclarado ? 'Sí' : 'No') : ''], ['Incorporación', K.TITULO_ESTADOS[r.tituloEstado]], ['Impedimento', K.IMPEDIMENTOS[r.impedimento]], ['Etapa de titulación', K.ETAPAS_MODALIDAD[r.modalidad]?.[r.etapaModalidad]], ['Trámite', K.TRAMITES[r.tramitePendiente]], ['Otro trámite', r.otroTramite], ['Espera desde', r.esperaDesde], ['Recibió comunicación', r.recibioComunicacion == null ? '' : r.recibioComunicacion ? 'Sí' : 'No'], ['Necesita ayuda', r.necesitaAyuda == null ? '' : r.necesitaAyuda ? 'Sí' : 'No'], ['Motivos', (r.motivos || []).join(', ')], ['Otro motivo', r.otroMotivo], ['Intención de culminar', r.intencion],
        ...Object.keys(K.FECHAS).map(f => [K.etiquetaFecha(f, r.estado).replace('aprobaste tu', 'aprobó su').replace('tu incorporación', 'su incorporación'), r[f]])])),
      (r.satisfaccion || r.nps != null) && bloqueF('Satisfacción', h('dl', {class: 'f-notas'}, Object.entries(r.satisfaccion || {}).map(([k, v]) => h('div', {}, h('dt', {}, (K.ASPECTOS_ACTUALES[k] || K.ASPECTOS[k])), h('dd', {}, escala(v)))), r.nps != null && h('div', {}, h('dt', {}, 'Recomendaría el instituto'), h('dd', {}, h('b', {}, `${r.nps}/10`))))),
      (r.mejora || r.observaciones) && bloqueF('Comentarios', pares([['Debería mejorar', r.mejora], ['Observaciones', r.observaciones]])))
      : h('p', {class: 'vacio'}, 'Todavía no ha respondido la encuesta.')],
    Seguimiento: [h('form', {onsubmit: ev => { ev.preventDefault(); ocupado(boton, msg, guardar, x => error(x)); }}, h('div', {class: 'rejilla f-titulacion'}, campo('Tipo de titulación', c.modalidad), h('label', {class: 'marca'}, c.carpeta, h('span', {}, 'Entregó la carpeta de graduación')), carpetaCampo), h('div', {class: 'rejilla'}, campo('Estado de titulación', c.estado), campo('Etapa de recuperación', c.etapa), campo('Fecha de último contacto', c.ultimo), campo('Próximo contacto', c.proximo), campo('Responsable', c.responsable)),
      h('datalist', {id: 'responsables'}, [...new Set([...lista.map(x => x.s.responsable).filter(Boolean), ...(datos.seguimiento.docentes?.lista ?? []).map(x => propio(x.nombre))])].map(x => h('option', {value: x}))), campo('Observaciones administrativas', c.obs), campo('Registrar una gestión en el historial (opcional)', c.nota), msg, h('div', {class: 'acciones'}, boton)),
      h('details', {}, h('summary', {}, 'Eliminar estudiante'), h('p', {}, 'Borra su ficha, respuestas, seguimiento e historial de Firebase. No se puede deshacer.'), h('button', {class: 'peligro', onclick: ev => { if (confirm(`¿Eliminar definitivamente todos los datos de ${nombre}?`)) ocupado(ev.currentTarget, msg, async () => { await api.eliminar(cedula, datos); await traer(); d.close(); mostrar(); }, x => error(x)); }}, 'Eliminar definitivamente'))],
    Historial: [hist]
  };
  const hojas = Object.entries(vistas).map(([t, x]) => h('div', {class: 'f-hoja', id: 'f-' + t, role: 'tabpanel', 'aria-labelledby': 'ft-' + t, hidden: t !== 'Resumen'}, h('h2', {class: 'f-solo-papel'}, t), x));
  const pestanas = Object.keys(vistas).map((t, i, todas) => h('button', {type: 'button', role: 'tab', id: 'ft-' + t, 'aria-controls': 'f-' + t, 'aria-selected': String(!i), tabindex: i ? -1 : 0, onclick: () => elegir(i), onkeydown: ev => {
    const n = {ArrowRight: i + 1, ArrowLeft: i - 1, Home: 0, End: todas.length - 1}[ev.key];
    if (n != null) { ev.preventDefault(); elegir((n + todas.length) % todas.length, true); }
  }}, t));
  const elegir = (n, foco) => { pestanas.forEach((b, i) => { b.setAttribute('aria-selected', String(i === n)); b.tabIndex = i === n ? 0 : -1; hojas[i].hidden = i !== n; }); if (foco) pestanas[n].focus(); };
  const d = h('dialog', {class: 'f-ficha', 'aria-label': 'Ficha de ' + nombre},
    h('div', {class: 'f-solo-papel f-membrete'}, h('img', {src: '../logo.svg', alt: 'Universitario Japón'}), h('span', {}, `Ficha del estudiante · ${K.hoy()}`)),
    h('div', {class: 'f-cabecera'}, h('span', {class: 'f-inicial', 'aria-hidden': 'true'}, iniciales.toUpperCase()), h('div', {class: 'f-quien'}, h('h2', {}, nombre), h('p', {}, [(e.extranjero ? 'Doc. extranjero ' : 'C.I. ') + e.documento, e.carrera, e.sede, e.periodo, e.nivel].filter(Boolean).join('  ·  '))),
      h('button', {class: 'f-cerrar', type: 'button', 'aria-label': 'Cerrar ficha', onclick: () => d.close()}, '×')),
    h('div', {class: 'f-cuerpo'}, avance,
      h('div', {class: 'acciones f-acciones'}, tel ? h('a', {class: 'boton', target: '_blank', rel: 'noopener', href: enlaceWhatsApp(tel, saludo)}, 'WhatsApp') : h('span', {class: 'nota'}, 'Sin teléfono válido para WhatsApp.'),
        correo ? h('a', {class: 'boton secundario', href: enlaceCorreo}, 'Enviar correo') : h('span', {class: 'nota'}, 'Sin correo registrado.'), h('button', {type: 'button', class: 'secundario', onclick: () => editarPendiente(e, null, volver)}, '+ Pendiente'), h('button', {type: 'button', class: 'secundario', onclick: () => print()}, 'Imprimir o guardar PDF')),
      h('div', {class: 'f-pestanas', role: 'tablist', 'aria-label': 'Secciones de la ficha'}, pestanas), hojas));
  async function guardar() {
    const cambios = {}, detalle = [], poner = (k, v, t, txt = v) => { if ((s[k] ?? '') !== v) { cambios[k] = v; detalle.push(`${t}: ${txt || 'sin dato'}`); } };
    const carpeta = c.carpeta.checked ? c.carpetaFecha.value : '';
    if (c.carpeta.checked && !carpeta) throw new Error('Indica la fecha en que entregó la carpeta.');
    poner('modalidad', c.modalidad.value, 'Tipo de titulación', c.modalidad.value || 'según el Excel o la encuesta');
    if ((s.carpeta || '') !== carpeta) { cambios.carpeta = carpeta; detalle.push(carpeta ? `Carpeta entregada el ${carpeta}` : 'Carpeta marcada como pendiente'); }
    const est = Number(c.estado.value) || null, etapa = Number(c.etapa.value);
    if (est !== e.estado || (est === K.GRADUADO && s.estadoTitulacion !== K.GRADUADO)) { cambios.estadoTitulacion = est; cambios.estadoFecha = Date.now(); detalle.push('Estado: ' + (K.ESTADOS[est] ?? 'sin información')); }
    if (etapa !== e.recuperacion) { cambios.recuperacion = etapa; detalle.push('Etapa: ' + K.RECUPERACION[etapa]); }
    poner('ultimoContacto', c.ultimo.value, 'Último contacto'); poner('proximoContacto', c.proximo.value, 'Próximo contacto'); poner('responsable', c.responsable.value.trim(), 'Responsable');
    poner('observaciones', c.obs.value.trim(), 'Observaciones', 'actualizadas');
    if (c.nota.value.trim()) detalle.unshift(c.nota.value.trim());
    if (!detalle.length) throw new Error('No hay cambios que guardar.');
    datos.seguimiento[cedula] = await api.guardarSeguimiento(cedula, cambios, detalle.join(' · '));
    lista = enTitulacion(); guardarCopia(clave, datos); d.close(); mostrar(); aviso(document.getElementById('general'), `Seguimiento de ${e.nombre} guardado.`);
  }
  d.onclose = () => d.remove(); document.body.append(d); d.showModal();
  api.historial(cedula).then(x => hist.replaceChildren(x.length ? tabla(['Fecha', 'Gestión', 'Responsable'], x.map(y => [new Date(y.fecha).toLocaleString('es-EC', {timeZone: 'America/Guayaquil', dateStyle: 'short', timeStyle: 'short'}), y.detalle, y.responsable])) : h('p', {class: 'nota'}, 'Sin gestiones registradas.')), x => hist.replaceChildren(h('p', {class: 'aviso error'}, error(x))));
}

// ---------- Pendientes ----------
// Se guardan en el seguimiento de cada estudiante: {id, texto, limite, creado, hecho}.
const pendientesDe = e => e.s.pendientes ?? [];
const abiertos = l => l.flatMap(e => pendientesDe(e).filter(x => !x.hecho).map(x => ({e, x})));
async function guardarPendientes(e, cambiar, detalle) {
  const previos = datos.seguimiento[e.cedula]?.pendientes ?? [];
  datos.seguimiento[e.cedula] = await api.guardarSeguimiento(e.cedula, {pendientes: cambiar(previos)}, detalle);
  lista = enTitulacion(); guardarCopia(clave, datos);
}
// Sin «x» agrega uno nuevo. «alGuardar» permite volver a la ficha.
function editarPendiente(e, x = null, alGuardar = null) {
  const msg = aviso0(), boton = h('button', {}, x ? 'Guardar cambios' : 'Agregar pendiente'), texto = h('textarea', {rows: 4, maxlength: 600, required: true, placeholder: 'Ejemplo: entregar certificado de vinculación'}), limite = h('input', {type: 'date', value: x?.limite || ''});
  texto.value = x?.texto || '';
  const d = h('dialog', {class: 'd-chico', 'aria-label': x ? 'Editar pendiente' : 'Agregar pendiente'}, h('div', {class: 'd-cab'}, h('h2', {}, x ? 'Editar pendiente' : 'Agregar pendiente'), h('button', {type: 'button', class: 'secundario', onclick: () => d.close()}, 'Cerrar')),
    h('p', {}, h('b', {}, propio(e.nombre)), h('br'), h('span', {class: 'nota'}, [e.documento, e.carrera].join(' · '))),
    h('form', {onsubmit: ev => { ev.preventDefault(); ocupado(boton, msg, async () => {
      const t = texto.value.trim(); if (!t) throw new Error('Escribe el pendiente.');
      await guardarPendientes(e, l => x ? l.map(y => y.id === x.id ? {...y, texto: t, limite: limite.value} : y) : [...l, {id: crypto.randomUUID(), texto: t, limite: limite.value, creado: K.hoy(), hecho: ''}], `${x ? 'Pendiente editado' : 'Pendiente agregado'}: ${t}`);
      d.close(); mostrar(); aviso(document.getElementById('general'), `Pendiente de ${propio(e.nombre)} guardado.`); alGuardar?.();
    }, z => error(z)); }}, campo('Pendiente', texto), campo('Fecha límite (opcional)', limite), msg, h('div', {class: 'acciones'}, boton)));
  d.onclose = () => d.remove(); document.body.append(d); d.showModal(); texto.focus();
}
function filaPendiente(e, x, alCambiar) {
  const msg = aviso0(), hoy = K.hoy(), caja = h('input', {type: 'checkbox', class: 'casilla', checked: !!x.hecho, 'aria-label': `Marcar como hecho: ${x.texto}`});
  const accion = (nodo, f) => ocupado(nodo, msg, async () => { await f(); mostrar(); alCambiar?.(); }, z => error(z));
  caja.onchange = () => accion(caja, () => guardarPendientes(e, l => l.map(y => y.id === x.id ? {...y, hecho: caja.checked ? hoy : ''} : y), `${caja.checked ? 'Pendiente resuelto' : 'Pendiente reabierto'}: ${x.texto}`)).then(() => { if (caja.isConnected) caja.checked = !!x.hecho; });
  const quitar = h('button', {type: 'button', class: 'enlace'}, 'Eliminar'); quitar.onclick = () => { if (confirm(`¿Eliminar este pendiente de ${propio(e.nombre)}?\n\n${x.texto}`)) accion(quitar, () => guardarPendientes(e, l => l.filter(y => y.id !== x.id), `Pendiente eliminado: ${x.texto}`)); };
  return {msg, caja, texto: h('span', {class: 'p-texto' + (x.hecho ? ' hecho' : '')}, x.texto), limite: x.hecho ? `Hecho el ${x.hecho}` : !x.limite ? '' : x.limite < hoy ? h('span', {class: 'etiqueta error'}, `Vencido: ${x.limite}`) : x.limite === hoy ? h('b', {}, 'Vence hoy') : x.limite,
    botones: h('div', {class: 'f-acciones-fila'}, !x.hecho && h('button', {type: 'button', class: 'enlace', onclick: () => editarPendiente(e, x, alCambiar)}, 'Editar'), quitar)};
}
let verHechos = false;
function verPendientes(l) {
  if (!lista.length) return vacio();
  const todos = l.flatMap(e => pendientesDe(e).map(x => ({e, x}))), por = todos.filter(p => !p.x.hecho).sort((a, b) => (a.x.limite || '9999').localeCompare(b.x.limite || '9999') || a.x.creado.localeCompare(b.x.creado)), hechos = todos.filter(p => p.x.hecho).sort((a, b) => b.x.hecho.localeCompare(a.x.hecho));
  const visibles = verHechos ? hechos : por, filas = visibles.map(p => ({...p, f: filaPendiente(p.e, p.x)})), boton = (t, v) => h('button', {type: 'button', class: v === verHechos ? '' : 'secundario', 'aria-pressed': String(v === verHechos), onclick: () => { verHechos = v; contenido(); }}, t);
  return h('section', {class: 'panel'}, h('h2', {}, 'Pendientes'), h('p', {}, 'Para agregar uno, busca al estudiante en «Estudiantes» y pulsa «+ Agregar», o hazlo desde su ficha.'),
    h('div', {class: 'acciones', role: 'group', 'aria-label': 'Ver'}, boton(`Por hacer (${entero(por.length)})`, false), boton(`Hechos (${entero(hechos.length)})`, true), h('button', {type: 'button', class: 'dorado', onclick: () => { seccion = 'estudiantes'; mostrar(); document.querySelector('#filtros [type=search]')?.focus(); }}, '+ Elegir estudiante')), filas.map(x => x.f.msg),
    filas.length ? tabla(['Hecho', 'Estudiante', 'Pendiente', 'Fecha límite', 'Creado', ''], filas.map(({e, x, f}) => [f.caja, h('button', {type: 'button', class: 'enlace', onclick: () => ficha(e.cedula)}, propio(e.nombre), h('small', {}, e.carrera)), f.texto, f.limite, x.creado, f.botones]))
      : h('p', {class: 'vacio'}, verHechos ? 'Todavía no hay pendientes resueltos.' : 'No hay pendientes por hacer.'));
}

// ---------- Novedades de cédula ----------
const novedades = () => ({lista: [], correo: '', nombre: '', extranjeros: [], ...(datos?.seguimiento.novedades ?? {})});
const LOTE_NOVEDADES = 15; // un enlace de Outlook más largo puede cortarse
let verEstado = 'pendiente';
function verNovedades() {
  const todo = novedades(), E = {pendiente: 'Por reportar', reportada: 'Reportadas', corregida: 'Corregidas'}, msg = aviso0();
  const deEstado = t => todo.lista.filter(x => x.estado === t), visibles = deEstado(verEstado), elegidas = new Set(visibles.slice(0, LOTE_NOVEDADES).map(x => x.id)), sel = () => visibles.filter(x => elegidas.has(x.id));
  const correoC = h('input', {type: 'email', value: todo.correo, maxlength: 254, placeholder: 'nombre@itsjapon.edu.ec'}), nombreC = h('input', {value: todo.nombre, maxlength: 80});
  const guardar = async cambios => { const x = {...novedades(), correo: correoC.value.trim(), nombre: nombreC.value.trim(), ...cambios}; delete x.actualizado; await api.guardarNovedades(x); datos.seguimiento.novedades = x; guardarCopia(clave, datos); };
  const pasar = (ids, estado) => guardar({lista: todo.lista.map(x => ids.has(x.id) ? {...x, estado, fecha: K.hoy()} : x)});
  const abrirB = h('button', {type: 'button'}), marcar = h('button', {type: 'button', class: 'secundario'}), copiar = h('button', {type: 'button', class: 'secundario'}, 'Copiar mensaje');
  const rotulos = () => { const n = sel().length; abrirB.textContent = `Abrir correo con ${n} en Outlook`; marcar.textContent = `Ya lo envié: marcar ${n}`; abrirB.disabled = marcar.disabled = copiar.disabled = !n; };
  abrirB.onclick = () => {
    if (!correoC.value.trim() || !correoC.checkValidity()) { correoC.focus(); return aviso(msg, 'Escribe el correo de quien corrige las cédulas.', 'error'); }
    if (sel().length > LOTE_NOVEDADES) return aviso(msg, `Elige máximo ${LOTE_NOVEDADES} por correo para que el mensaje no se corte.`, 'error');
    const w = window.open(enlaceOutlook({to: correoC.value.trim(), subject: `Novedades de cédula - estudiantes en titulación (${sel().length})`, body: cuerpo(sel(), nombreC.value)}), '_blank');
    if (!w) return aviso(msg, 'El navegador bloqueó la ventana. Permite las ventanas emergentes para este sitio y vuelve a intentarlo.', 'error');
    w.opener = null; aviso(msg, 'Se abrió el borrador en Outlook. Revísalo, envíalo y después márcalas como reportadas.');
    guardar({}).catch(() => {}); // recuerda el destinatario
  };
  copiar.onclick = async () => { await navigator.clipboard.writeText(cuerpo(sel(), nombreC.value)); copiar.textContent = 'Mensaje copiado'; };
  marcar.onclick = () => ocupado(marcar, msg, async () => { const n = sel().length; await pasar(new Set(sel().map(x => x.id)), 'reportada'); mostrar(); aviso(document.getElementById('general'), `${n} ${n === 1 ? 'novedad marcada' : 'novedades marcadas'} como reportadas.`); }, e => error(e)).then(() => marcar.isConnected && rotulos());
  const cambiar = (x, estado, texto) => { const b = h('button', {type: 'button', class: 'enlace'}, texto); b.onclick = () => ocupado(b, msg, async () => { await pasar(new Set([x.id]), estado); mostrar(); }, e => error(e)); return b; };
  // Confirma el documento y carga al estudiante con los datos leídos del Excel.
  const extranjero = x => { const b = h('button', {type: 'button', class: 'enlace'}, 'Es extranjero'); b.onclick = () => ocupado(b, msg, async () => {
    const doc = K.normalizarDocumento(x.cedula);
    if (!confirm(`¿Confirmas que ${doc} es el documento extranjero correcto de ${propio(`${x.apellidos} ${x.nombres}`)}? Con ese número responderá la encuesta.`)) return;
    if (!x.registro) throw new Error('Vuelve a subir el Excel de este estudiante y guarda; después podrás confirmarlo.');
    const reg = /^\d{10}$/.test(doc) ? x.registro : {...x.registro, cedula: K.idDocumento(doc), documento: doc};
    if (!datos.perfiles[reg.cedula]) await api.importar([reg]);
    await guardar({extranjeros: [...new Set([...todo.extranjeros, doc])], lista: todo.lista.map(n => n.id === x.id ? {...n, estado: 'corregida', motivo: 'Documento extranjero confirmado', fecha: K.hoy()} : n)});
    await traer(); mostrar(); aviso(document.getElementById('general'), `${propio(`${x.apellidos} ${x.nombres}`)} ya está en el panel con su documento extranjero ${doc}.`);
  }, e => error(e)); return b; };
  rotulos();
  return h('section', {class: 'panel'}, h('h2', {}, 'Novedades de cédula'), h('p', {}, 'Se detectan al importar: cédulas incompletas, mal escritas o asignadas a dos personas. Cuando vuelvas a subir el Excel corregido, pasan solas a «Corregidas». Los pasaportes con letras y números se aceptan solos; si el documento extranjero tiene solo números, pulsa «Es extranjero».'),
    h('div', {class: 'acciones', role: 'group', 'aria-label': 'Estado'}, Object.entries(E).map(([k, t]) => h('button', {type: 'button', class: k === verEstado ? '' : 'secundario', 'aria-pressed': String(k === verEstado), onclick: () => { verEstado = k; contenido(); }}, `${t} (${entero(deEstado(k).length)})`))),
    verEstado === 'pendiente' && visibles.length > 0 && [h('div', {class: 'rejilla'}, campo('Correo de quien corrige', correoC), campo('Nombre para el saludo (opcional)', nombreC)), h('div', {class: 'acciones'}, abrirB, marcar, copiar)], msg,
    visibles.length ? tabla([verEstado === 'pendiente' ? 'Incluir' : 'Fecha', 'Estudiante', 'Cédula registrada', 'Carrera', 'Novedad', 'Origen', ''], visibles.map(x => [
      verEstado === 'pendiente' ? h('input', {type: 'checkbox', class: 'casilla', checked: elegidas.has(x.id), 'aria-label': `Incluir a ${x.apellidos} ${x.nombres}`, onchange: ev => { if (ev.target.checked) elegidas.add(x.id); else elegidas.delete(x.id); rotulos(); }}) : x.fecha,
      propio(`${x.apellidos} ${x.nombres}`), x.cedula || 'Sin dato', x.carrera, x.motivo, h('span', {class: 'nombre-archivo'}, x.origen), verEstado === 'corregida' ? cambiar(x, 'pendiente', 'Reabrir') : h('div', {class: 'f-acciones-fila'}, cambiar(x, 'corregida', 'Marcar corregida'), puedeSerExtranjero(x) && extranjero(x))]))
      : h('p', {class: 'vacio'}, verEstado === 'pendiente' ? 'No hay novedades por reportar. Se agregan al importar los Excel.' : 'No hay novedades en este estado.'));
}

// ---------- Correos ----------
// Abre borradores en Outlook web; quien envía es la persona. Nada sale de aquí automáticamente.
const LOTE_CORREO = 10, ENCUESTA_URL = new URL('./', location.href.split(/[?#]/)[0]).href;
const correo = {grupo: 'nuevos', cual: 'correoInstitucional', modo: 'uno', asunto: 'IMPORTANTE: requisitos pendientes de titulación - Universitario Japón', horario: 'de lunes a viernes, de 8:00 a 17:00', firma: null,
  texto: `{nombre}\nCarrera: {carrera}\n\nReciba un cordial saludo. Soy el {yo}, del {cargo}. {pendientes}\n\n**Muy importante: si no completa todos los requisitos y aprueba su titulación, no podrá graduarse.**\n\n{proceso}\n\nLe solicito actualizar el estado de su expediente en este formulario:\n${ENCUESTA_URL}\n\nSi algún requisito está mal registrado, con gusto le ayudamos a validarlo. Estoy para ayudarle de forma personalizada.\n\nAtención: {horario}, al {telefono}.\nNovedades: {correo}\n\nAtentamente,\n{yo}\n{area}\nUniversitario Japón`};
// Los datos de quien firma se guardan en el expediente privado, no en el código. El enlace de acceso puede traerlos la primera vez.
const FIRMA_FIJA = Object.freeze({yo:'Jefferson Villarreal', cargo:'área de Titulación', telefono:'0984082332', correo:'proyectostitulacion@itsjapon.edu.ec'});
const firma = () => FIRMA_FIJA;
const enlaceOutlook = p => 'https://outlook.office.com/mail/deeplink/compose?' + Object.entries(p).map(([k, v]) => `${k}=${encodeURIComponent(v)}`).join('&');
const direccion = e => correo.cual === 'correoPersonal' ? e.correoPersonal || e.correoInstitucional : e.correoInstitucional || e.correoPersonal;
const cartaPara = e => componer(correo.texto, {...firma(), horario: correo.horario, area: firma().cargo.replace(/^./, c => c.toUpperCase()), nombre: e ? propio(`${e.nombres} ${e.apellidos}`) : '', carrera: e ? K.carreraLegible(e.carrera) : '', pendientes: textoPendientes(e ? loQueFalta(e) : []), proceso: textoProceso(e)});
const mensajePara = e => enTexto(cartaPara(e));
let paginaCorreo = 0;
async function actualizarCorreo() {
  const msg = document.getElementById('general');
  if (!api || !msg) return;
  aviso(msg, 'Verificando respuestas y expedientes en Firebase…');
  try { await traer(); if (api && seccion === 'correos') { mostrar(); aviso(msg, ''); } } catch(e) { if (api && seccion === 'correos') aviso(msg, 'No se pudo sincronizar. No abras invitaciones hasta verificar la conexión. ' + error(e), 'error'); }
}
function verCorreos(l) {
  if (!lista.length) return vacio();
  const dia = K.hoy(), grupos = gruposCorreo(l, direccion, dia), grupo = correo.grupo, consultando = ['respondieron','graduados','correoRespondido'].includes(grupo);
  const cola = grupos[grupo] || [], paginas = Math.max(1, Math.ceil(cola.length / LOTE_CORREO));
  paginaCorreo = Math.min(paginaCorreo, paginas - 1);
  const lote = consultando ? cola.slice(paginaCorreo*LOTE_CORREO,(paginaCorreo+1)*LOTE_CORREO) : cola.slice(0,LOTE_CORREO);
  const ids = lote.map(e=>e.cedula), elegidos = new Set(ids), abiertos = new Set(), msg = aviso0(), marcaMsg = aviso0();
  let actuales = new Map(lote.map(e=>[e.cedula,e])), bloqueado = false;
  const sel = () => ids.filter(id=>elegidos.has(id)).map(id=>actuales.get(id)).filter(Boolean);
  const cambia = k => ev => { correo[k] = ev.target.value; };
  const recarga = k => ev => { correo[k] = ev.target.value; paginaCorreo=0; contenido(); };
  const enlaceDe = e => enlaceOutlook({to: direccion(e), subject: correo.asunto, body: mensajePara(e)});
  const abrirB = h('button', {type:'button'}), marcar = h('button',{type:'button',class:'secundario'}), copiar = h('button',{type:'button',class:'secundario'},'Copiar direcciones');
  const marcaSel = () => ids.filter(id=>elegidos.has(id)).map(id=>actuales.get(id)).filter(e=>e&&(abiertos.has(e.cedula)||e.s.correoPreparado));
  const rotulos = () => {
    const n = sel().length, m = marcaSel().length;
    abrirB.textContent = correo.modo === 'uno' ? `Abrir ${n} ${n === 1 ? 'correo' : 'correos'} en Outlook` : `Abrir un correo para ${n} en Outlook`;
    marcar.textContent = `Ya envié: marcar ${m}`;
    abrirB.disabled = copiar.disabled = bloqueado || !n || grupo==='preparados'; marcar.disabled = bloqueado || !m; siguiente.disabled=bloqueado || consultando;
  };
  const siguiente = h('button',{type:'button',class:'secundario',onclick:()=>abrir([],correo.modo,true)},'Abrir siguientes 10');
  
  const validarFirma = () => true;
  const vigentes = async solicitados => {
    const a = api;
    await traer(); if (!api || api !== a || seccion !== 'correos' || grupo !== correo.grupo || !lugar.isConnected) throw new Error('La vista cambió; vuelve a seleccionar los estudiantes.');
    const todas = new Map(lista.map(e=>[e.cedula,e]));
    const permitidos = new Set(destinatariosVigentes(lista, ids, grupo,direccion).map(e=>e.cedula));
    actuales = new Map(ids.filter(id=>todas.has(id)).map(id=>[id,todas.get(id)]));
    for (const id of ids) if (!permitidos.has(id)) elegidos.delete(id);
    estadoConexion.textContent = 'Firebase · actualizado ' + new Date(ultimaSincronizacion).toLocaleTimeString('es-EC',{timeZone:'America/Guayaquil',hour:'2-digit',minute:'2-digit'});
    pintarTabla(); rotulos();
    return destinatariosVigentes(lista,solicitados,grupo,direccion);
  };
  const abrir = async (solicitados, modo, avanzar=false) => {
    if (bloqueado || (!avanzar && !solicitados.length) || !validarFirma()) return;
    const a = api; const cual = correo.cual;
    bloqueado = true; rotulos();
    // Reservar ventanas en el clic real; no contienen destinatarios hasta comprobar Firebase.
    const ventanas = new Map();
    for (const id of modo === 'uno' ? (avanzar?Array.from({length:LOTE_CORREO},(_,i)=>i):solicitados) : ['grupo']) { const w = window.open('about:blank','_blank'); if (w) { w.opener=null; ventanas.set(id,w); } }
    const cerrar = () => { for (const w of ventanas.values()) try { w.close(); } catch {} };
    try {
      aviso(msg,'Comprobando respuestas en Firebase antes de abrir Outlook…');
      let v;
      if(avanzar){
        await traer();
        if(api!==a || correo.cual!==cual || correo.grupo!==grupo || seccion!=='correos')throw new Error('La vista cambió.');
        v=(gruposCorreo(lista,direccion)[grupo==='preparados'?'nuevos':grupo]||[]).filter(e=>!abiertos.has(e.cedula)).slice(0,LOTE_CORREO);
        solicitados=v.map(e=>e.cedula);
        if(modo==='uno'){const reservadas=[...ventanas.values()];ventanas.clear();reservadas.forEach((w,i)=>{if(v[i])ventanas.set(v[i].cedula,w);else w.close();});}
      }else v=(await vigentes(solicitados)).filter(e=>!abiertos.has(e.cedula));
      for(const e of v){if(!(modo==='uno'?ventanas.has(e.cedula):ventanas.has('grupo')))continue; datos.seguimiento[e.cedula]=await api.guardarSeguimiento(e.cedula,{correoPreparado:new Date().toISOString()},'Invitación preparada en Outlook; pendiente de confirmar'); e.s=datos.seguimiento[e.cedula];} guardarCopia(clave,datos);
      if (correo.cual !== cual || api !== a) throw new Error('Cambió el correo seleccionado. Inténtalo de nuevo.');
      let n=0;
      if (modo === 'uno') {
        for (const id of solicitados) {
          const w=ventanas.get(id), e=v.find(x=>x.cedula===id); if (!w) continue;
          if (!e) { w.close(); ventanas.delete(id); continue; }
          w.location.replace(enlaceDe(e)); abiertos.add(id); ventanas.delete(id); n++;
        }
      } else {
        const w=ventanas.get('grupo');
        if (w && v.length) { w.location.replace(enlaceOutlook({bcc:v.map(direccion).join(','),subject:correo.asunto,body:mensajePara('')})); v.forEach(e=>abiertos.add(e.cedula)); ventanas.delete('grupo'); n=v.length; }
      }
      cerrar();
      if(avanzar && n>0){await traer();correo.grupo='preparados';paginaCorreo=0;mostrar();aviso(document.getElementById('general'),n+' correos abiertos. Confirma únicamente los enviados en Preparados.');return;}
      if(n===0){aviso(msg,v.length?'El navegador bloqueó las ventanas de Outlook. Permite ventanas emergentes para este sitio y vuelve a intentar.':'No quedan destinatarios elegibles en este grupo.','error');return;}
      aviso(msg, `${n} destinatarios preparados. ${solicitados.length-v.length} excluidos por respuesta, graduación o cambio de invitación.${v.length>n?' Algunas ventanas fueron bloqueadas.':''} Revisa y envía en Outlook; marca únicamente los enviados.`, v.length>n?'error':'');

    } catch(e) { cerrar(); aviso(msg,'No se abrieron nuevas invitaciones: '+error(e),'error'); }
    finally { bloqueado=false; rotulos(); }
  };
  abrirB.onclick = () => abrir(sel().map(e=>e.cedula),correo.modo);
  copiar.onclick = async () => { if(bloqueado) return; bloqueado=true;rotulos(); try { const v=await vigentes(sel().map(e=>e.cedula)); if(v.length){await navigator.clipboard.writeText(v.map(direccion).join('; '));aviso(msg,`${v.length} direcciones verificadas y copiadas.`);} else aviso(msg,'No quedan direcciones elegibles.'); } catch(e){aviso(msg,error(e),'error');} finally {bloqueado=false;rotulos();} };
  marcar.onclick = () => ocupado(marcar,marcaMsg,async()=>{
    const x=marcaSel(); if(!confirm('¿Confirmas que enviaste realmente los '+x.length+' correos seleccionados en Outlook?')) return; let n=0; // solo borradores abiertos y seleccionados por el operador
    try { for(const e of x){datos.seguimiento[e.cedula]=await api.guardarSeguimiento(e.cedula,{correoPreparado:null,invitado:K.hoy(),ultimoContacto:K.hoy(),invitadoFechaHora:new Date().toISOString(),invitaciones:(Number(e.s.invitaciones)|| (e.s.invitado?1:0))+1},grupo==='nuevos'?'Se envió por correo lo que le falta y la invitación a la encuesta':'Se envió por correo un recordatorio de la encuesta');n++;contarReposo();} }
    catch(e){throw new Error(`${error(e)} Se marcaron ${n} de ${x.length}.`);} finally {lista=enTitulacion();guardarCopia(clave,datos);}
    mostrar();aviso(document.getElementById('general'),`${n} marcados como enviados.`);
  },e=>e.message).then(rotulos);
  const muestra=h('div',{class:'detalle',hidden:true});
  const ver=e=>h('button',{type:'button',class:'enlace',onclick:()=>{const hoja=h('div',{class:'carta'}), copia=h('button',{type:'button',class:'secundario'},'Copiar con negrita y subrayado'), cMsg=aviso0();hoja.innerHTML=enHtml(cartaPara(e));copia.onclick=()=>ocupado(copia,cMsg,async()=>{await navigator.clipboard.write([new ClipboardItem({'text/html':new Blob([enHtml(cartaPara(e))],{type:'text/html'}),'text/plain':new Blob([mensajePara(e)],{type:'text/plain'})})]);aviso(cMsg,'Copiado.');},()=> 'No se pudo copiar.');muestra.hidden=false;muestra.replaceChildren(h('h3',{},`Correo para ${propio(e.nombre)}`),hoja,cMsg,copia);muestra.scrollIntoView({block:'nearest'});}},'Ver');
  const estadoConexion=h('span',{class:'nota correo-conexion'},ultimaSincronizacion?'Firebase · actualizado '+new Date(ultimaSincronizacion).toLocaleTimeString('es-EC',{timeZone:'America/Guayaquil',hour:'2-digit',minute:'2-digit'}):'Firebase · pendiente de verificar');
  const lugar=h('div',{class:'correo-tabla'});
  const detalle=(titulo,items,clase)=>items.length?h('div',{class:clase},h('b',{},titulo+': '),items.join('; ')):false;
  function pintarTabla(){
    const permitidos=new Set(destinatariosVigentes([...actuales.values()],ids,grupo,direccion).map(e=>e.cedula));
    const filas=ids.map(id=>actuales.get(id)).filter(Boolean).map(e=>{
      const d=diagnosticoCorreo(e), puede=!consultando&&permitidos.has(e.cedula);
      return [!consultando&&h('input',{type:'checkbox',class:'casilla',checked:puede&&elegidos.has(e.cedula),disabled:!puede,'aria-label':'Incluir a '+propio(e.nombre),onchange:ev=>{if(ev.target.checked)elegidos.add(e.cedula);else elegidos.delete(e.cedula);rotulos();}}),
        e.documento || e.cedula, h('button',{class:'enlace',onclick:()=>ficha(e.cedula)},propio(e.nombre)),
        h('div',{},h('span',{class:e.r?'estado-si':'estado-no'},e.r?'Respondió':'No ha respondido'),e.fechaRespuesta&&h('small',{class:'f-linea'},e.fechaRespuesta)),
        h('div',{class:'correo-diagnostico'},h('b',{},d.etapa),d.modalidad&&h('small',{class:'f-linea'},d.modalidad),d.recuperacion&&h('small',{class:'f-linea'},d.recuperacion)),
        indicadoresReq(e),
        direccion(e)||'Sin correo',h('div',{},e.s.correoPreparado?'Preparado':e.s.invitado||'Nunca',e.s.invitado&&h('small',{class:'f-linea'},(e.s.invitaciones||1)+' envío(s)')),puede?h('div',{class:'f-acciones-fila'},accionCompacta(ver(e),'◉','ver'),accionCompacta(h('button',{type:'button',class:'enlace',onclick:()=>{if(grupo==='preparados'){if(confirm('¿Reabrir este correo preparado? Comprueba que no lo hayas enviado antes.'))window.open(enlaceDe(e),'_blank');}else abrir([e.cedula],'uno');}},grupo==='preparados'?'Reabrir correo preparado':'Abrir'),'✉','abrir'),accionCompacta(botonEnviadoManual(e),'✓','enviado'),accionCompacta(botonRespuestaCorreo(e),'↩','respuesta')):h('div',{class:'f-acciones-fila'},accionCompacta(botonEnviadoManual(e),'✓','enviado'),accionCompacta(botonRespuestaCorreo(e),e.s.respondioCorreo?'↶':'↩','respuesta'),accionCompacta(botonBorrarEncuesta(e),'×','borrar'))];
    }).map(f=>consultando?f.slice(1):f);
    const headers=['Cédula','Estudiante','Encuesta','Etapa / modalidad','Requisitos','Correo','Última invitación','Acciones'];
    lugar.replaceChildren(tabla(consultando?headers:['Enviar',...headers],filas));
  }
  pintarTabla();rotulos();
  const sinResponder=l.filter(e=>!e.r&&!e.graduado&&e.s.invitado).length;
  const selectorGrupo=campo('A quiénes',selector({onchange:recarga('grupo')},[['nuevos','Todavía no invitados'],['preparados','Preparados · confirmar envío'],['recordar','Recordatorio: mínimo 7 días sin respuesta'],['correoRespondido','Respondieron al correo · no enviar'],['respondieron','Respondieron · no enviar'],['graduados','Graduados sin respuesta · no enviar']],null,grupo));
  return [h('section',{class:'panel correo-compacto'},
    h('div',{class:'correo-cabecera'},h('h2',{},'Escribir a los estudiantes'),h('ul',{class:'resumen'},[[grupos.nuevos.length,'Por invitar'],[grupos.preparados.length,'Preparados por confirmar'],[sinResponder,'Invitados sin responder'],[grupos.correoRespondido.length,'Respondieron al correo'],[grupos.respondieron.length,'Ya respondieron encuesta'],[grupos.graduados.length,'Graduados sin respuesta']].map(([n,t])=>h('li',{},h('b',{},entero(n)),t)))),
    h('div',{class:'rejilla correo-opciones'},selectorGrupo,campo('Correo',selector({onchange:recarga('cual')},[['correoInstitucional','Institucional'],['correoPersonal','Personal']],null,correo.cual)),!consultando&&campo('Forma de envío',selector({onchange:recarga('modo')},[['uno','Un correo por estudiante'],['grupo','Un solo correo en copia oculta']],null,correo.modo))),
    h('div',{class:'acciones'},estadoConexion,h('button',{type:'button',class:'enlace',onclick:actualizarCorreo},'Actualizar datos'))),
    h('section',{class:'panel correo-lista'},h('h2',{},consultando?`${entero(cola.length)} estudiantes · solo consulta`:lote.length?`Siguiente grupo: ${lote.length} de ${entero(cola.length)}`:'No hay correos pendientes'),
      lote.length?[!consultando&&h('div',{class:'acciones'},abrirB,marcar,siguiente,correo.modo==='grupo'&&copiar),msg,marcaMsg,muestra,leyendaReq(),lugar,
      consultando&&paginas>1&&h('div',{class:'acciones'},h('button',{class:'secundario',disabled:paginaCorreo===0,onclick:()=>{paginaCorreo--;contenido();}},'Anterior'),h('span',{},`Página ${paginaCorreo+1} de ${paginas}`),h('button',{class:'secundario',disabled:paginaCorreo===paginas-1,onclick:()=>{paginaCorreo++;contenido();}},'Siguiente'))]:h('p',{},'No hay estudiantes en este grupo con los filtros actuales.'))];
}

// ---------- Importar ----------
export async function leerArchivo(f) {
  if (!/\.(xlsx?|csv)$/i.test(f.name)) throw new Error('Usa un archivo .xlsx, .xls o .csv');
  if (f.size > 15e6) throw new Error('Supera 15 MB');
  const b = await f.arrayBuffer(); let w;
  if (/\.csv$/i.test(f.name)) { let t; try { t = new TextDecoder('utf-8', {fatal: true}).decode(b); } catch { t = new TextDecoder('windows-1252').decode(b); } w = XLSX.read(t, {type: 'string', raw: true}); }
  else try { w = XLSX.read(b, {type: 'array'}); } catch { throw new Error('El archivo está dañado o no es un Excel'); }
  // La matriz manual de titulación trae varias hojas; una celda combinada vale para todas sus filas.
  if (w.SheetNames.length > 1) {
    const manual = leerMatrizTitulacion(w.SheetNames.map(nombre => {
      const s = w.Sheets[nombre];
      for (const m of s['!merges'] ?? []) for (let i = m.s.r + 1; i <= m.e.r; i++) { const a = XLSX.utils.encode_cell({r: m.s.r, c: m.s.c}); if (s[a]) s[XLSX.utils.encode_cell({r: i, c: m.s.c})] = s[a]; }
      return {nombre, filas: XLSX.utils.sheet_to_json(s, {defval: '', raw: false})};
    }));
    if (manual) return manual;
  }
  const hoja = w.Sheets[w.SheetNames[0]], cruda = XLSX.utils.sheet_to_json(hoja, {header: 1, defval: '', raw: false, blankrows: true}), inicio = filaEncabezado(cruda);
  const titulo = cruda.slice(0, inicio).flat().join(' ').match(/\b(20\d\d)\s*-\s*0?(\d)\b/);
  return Object.assign(XLSX.utils.sheet_to_json(hoja, {defval: '', raw: false, range: inicio}).map(x => Object.defineProperty(x, '__archivo', {value: f.name})), {periodo: titulo ? `${titulo[1]}-${titulo[2]}` : ''});
}
const leerDocentesDe = l => leerDocentes(l.flatMap(a => a.filas));
let archivos = []; // {nombre, clave, filas, error}: se conservan al cambiar de sección
function verImportar() {
  const msg = aviso0(), res = h('div', {class: 'detalle'}), listado = h('div', {class: 'detalle'}), archivo = h('input', {type: 'file', accept: '.xlsx,.xls,.csv', multiple: true, class: 'oculto', id: 'archivos'});
  const periodo = h('input', {value: PERIODO_ACTUAL, maxlength: 80, onchange: () => vistaPrevia()});
  let trabajando = false;
  const zona = h('label', {class: 'soltar', for: 'archivos'}, h('b', {}, 'Elige uno o varios Excel'), h('span', {}, 'o arrástralos aquí. Puedes seguir agregando: los anteriores se conservan.'));
  const agregar = nuevos => trabajando || ocupado(archivo, msg, async () => {
    for (const f of nuevos) {
      const clave = [f.name, f.size, f.lastModified].join('|');
      if (archivos.some(a => a.clave === clave)) continue;
      const a = {nombre: f.name, clave, filas: [], error: ''}; archivos.push(a);
      try {
        a.filas = await leerArchivo(f);
        if ((a.tipo = tipoArchivo(a.filas)) === 'matricula' && !a.filas.periodo) throw new Error('No dice el período en la primera fila; súbelo sin modificar');
        if (a.tipo !== 'estudiantes') continue;
        const {faltan, filas} = validarImportacion(a.filas);
        if (faltan.length) throw new Error(`Faltan columnas: ${faltan.join(', ')}`);
        if (!filas.length) throw new Error('No tiene filas con datos');
      } catch (e) { a.filas = []; a.error = e.message || 'No se pudo leer el archivo'; }
    }
    vistaPrevia();
  });
  archivo.onchange = () => { const f = [...archivo.files]; archivo.value = ''; if (f.length) agregar(f); };
  for (const t of ['dragover', 'dragleave', 'drop']) zona.addEventListener(t, ev => { ev.preventDefault(); zona.classList.toggle('encima', t === 'dragover'); if (t === 'drop') agregar([...ev.dataTransfer.files]); });
  function vistaPrevia() {
    res.replaceChildren(); listado.replaceChildren();
    if (!archivos.length) return;
    const deTipo = t => archivos.filter(a => a.tipo === t && !a.error), filas = deTipo('estudiantes').flatMap(a => a.filas), varios = archivos.length > 1, matrices = deTipo('cursos');
    const opciones = {periodo: periodo.value, exigirNivel: true, extranjeros: novedades().extranjeros};
    const v = filas.length ? validarImportacion(filas, datos.perfiles, opciones) : {filas: []};
    // Los matriculados en 4.º que no están en el panel ni en los reportes de malla se agregan desde la matriz por período.
    const mats = deTipo('matricula').flatMap(a => leerMatriculas(a.filas, a.filas.periodo)), ultimo = mats.reduce((m, x) => x.matricula.periodo > m ? x.matricula.periodo : m, '');
    const yaEstan = {...Object.fromEntries(Object.entries(datos.perfiles).filter(([, p]) => p.nivel === NIVEL_TITULACION)), ...Object.fromEntries(v.filas.filter(x => x.registro.nivel === NIVEL_TITULACION).map(x => [x.registro.cedula, x.registro]))};
    const cuartos = mats.filter(x => x.matricula.periodo === ultimo && x.matricula.nivel === NIVEL_TITULACION && !x.matricula.retirado), conocidos = new Set(cuartos.filter(x => x.doc && Object.keys(matriculasDe([x], yaEstan)).length));
    const porAgregar = [...new Map(cuartos.filter(x => !conocidos.has(x)).map(x => [x.doc || `${x.fila.Apellidos} ${x.fila.Nombres}`, x.fila])).values()]; // la misma matriz puede venir dos veces
    const agregados = porAgregar.length ? validarImportacion(porAgregar, datos.perfiles, opciones).filas : []; v.filas = [...v.filas, ...agregados];
    // Quien consta en la matriz manual está en titulación, aunque los reportes no lo pongan en 4.º.
    const presentes = {...Object.fromEntries(Object.entries(datos.perfiles).filter(([, p]) => cuenta(p.nivel))), ...Object.fromEntries(v.filas.filter(x => cuenta(x.registro.nivel)).map(x => [x.registro.cedula, x.registro]))};
    const deLista = deTipo('titulacion').flatMap(a => porAgregarDe(a.filas, presentes, a.nombre)), listados = deLista.length ? validarImportacion(deLista, datos.perfiles, opciones).filas : []; v.filas = [...v.filas, ...listados];
    const de = (a, f) => validarImportacion(a.filas, {}, opciones).filas.filter(f).length;
    // Cursos de quienes ya están en titulación y de quienes entran con estos mismos archivos.
    const enTit = Object.fromEntries([...Object.values(datos.perfiles).filter(p => cuenta(p.nivel)), ...v.filas.filter(x => (x.tipo === 'nuevo' || x.tipo === 'actualiza') && cuenta(x.registro.nivel)).map(x => x.registro)].map(p => [p.cedula, p]));
    for (const x of v.filas) if (x.tipo === 'omitido' && !v.filas.some(y => y !== x && y.registro.cedula === x.registro.cedula && cuenta(y.registro.nivel)) && datos.perfiles[x.registro.cedula]?.nivel !== NIVEL_LISTA) delete enTit[x.registro.cedula];
    const leidas = matrices.map(a => leerMatriz(a.filas, enTit)), porEst = {};
    for (const m of leidas) for (const [c, k] of Object.entries(m.por)) porEst[c] = sumar(porEst[c], k);
    const deMat = matriculasDe(mats, enTit), deIes = Object.assign({}, ...deTipo('ies').map(a => leerIes(a.filas, enTit))), docentes = leerDocentesDe(deTipo('docentes')), manuales = deTipo('titulacion').map(a => revisionesDe(a.filas, enTit)), deRev = Object.assign({}, ...manuales.map(m => m.por));
    const claveCursos = c => JSON.stringify(Object.keys(CURSOS).map(k => c?.[k] ? [c[k].e, c[k].f] : 0));
    const extras = [...new Set([porEst, deMat, deIes, deRev].flatMap(o => Object.keys(o)))].map(cedula => {
      const p = datos.perfiles[cedula], x = {cedula}, c = porEst[cedula] && sumar(p?.cursos, porEst[cedula]);
      if (c && claveCursos(c) !== claveCursos(p?.cursos)) x.cursos = c;
      if (deMat[cedula] && !igualPlano(deMat[cedula], p?.matricula)) x.matricula = deMat[cedula];
      if (deIes[cedula] && !igualPlano(deIes[cedula], p?.ies)) x.ies = deIes[cedula];
      if (deRev[cedula] && !igualPlano(deRev[cedula], p?.revision)) x.revision = deRev[cedula];
      return x;
    }).filter(x => Object.keys(x).length > 1);
    const guardados = datos.seguimiento.docentes?.lista ?? [], nuevosDocentes = docentes.length && JSON.stringify(docentes.map(d => [d.nombre, d.correo, d.carrera])) !== JSON.stringify(guardados.map(d => [d.nombre, d.correo, d.carrera])) ? docentes : null;
    const usa = a => a.tipo === 'titulacion' ? Object.keys(manuales[deTipo('titulacion').indexOf(a)].por).length : a.tipo === 'docentes' ? leerDocentes(a.filas).length : a.tipo === 'cursos' ? Object.keys(leidas[matrices.indexOf(a)].por).length : a.tipo === 'ies' ? Object.keys(leerIes(a.filas, enTit)).length : a.tipo === 'matricula' ? Object.keys(matriculasDe(leerMatriculas(a.filas, a.filas.periodo), enTit)).length : de(a, x => x.registro.nivel === NIVEL_TITULACION);
    const resto = a => a.tipo === 'titulacion' ? manuales[deTipo('titulacion').indexOf(a)].fuera : a.tipo === 'estudiantes' ? de(a, x => x.tipo === 'omitido') : a.tipo === 'cursos' ? leidas[matrices.indexOf(a)].personas - usa(a) : a.tipo === 'docentes' ? 0 : a.filas.length - usa(a);
    listado.replaceChildren(h('h3', {}, varios ? `${archivos.length} archivos` : '1 archivo'), tabla(['Archivo', 'Tipo', 'Se usan', 'No se usan', 'Resultado', ''], archivos.map(a => [h('span', {class: 'nombre-archivo'}, a.nombre), a.error ? '' : TIPOS[a.tipo] + (a.filas.periodo ? ` ${a.filas.periodo}` : ''), a.error ? '' : entero(usa(a)), a.error ? '' : entero(resto(a)),
      a.error ? h('span', {class: 'etiqueta error'}, 'No se usará. ' + a.error) : h('span', {class: 'cumple'}, '✓ Leído'), h('button', {type: 'button', class: 'enlace', 'aria-label': 'Quitar ' + a.nombre, onclick: () => { if (trabajando) return; archivos = archivos.filter(x => x !== a); vistaPrevia(); }}, 'Quitar')])));
    if (!archivos.some(a => !a.error)) return;
    const n = t => v.filas.filter(x => x.tipo === t).length, T = {nuevo: 'Nuevo', actualiza: 'Actualiza', igual: 'Sin cambios', duplicado: 'Duplicado', omitido: 'Otro nivel, no se carga', error: 'Error'};
    const boton = h('button', {}), prog = h('progress', {hidden: true});
    // Quien aparece en nivel 4 en algún archivo se queda, aunque en otro figure con un nivel distinto.
    const deNivel = new Set(v.filas.filter(x => cuenta(x.registro.nivel)).map(x => x.registro.cedula));
    const sobran = [...new Set(v.filas.filter(x => x.tipo === 'omitido' && datos.perfiles[x.registro.cedula]).map(x => x.registro.cedula))]
      .filter(c => !deNivel.has(c) && datos.perfiles[c].nivel !== NIVEL_LISTA && (deMat[c] ?? datos.perfiles[c].matricula)?.nivel !== NIVEL_TITULACION), quitar = h('input', {type: 'checkbox', checked: true});
    const nov = fusionar(novedades().lista, v.filas, K.hoy());
    const x = v.filas.filter(x => x.tipo === 'nuevo' || x.tipo === 'actualiza').map(x => x.registro), salen = () => quitar.checked ? sobran : [];
    const rotulo = () => { const k = x.length, q = salen().length; boton.textContent = k && q ? `Guardar ${entero(k)} y quitar ${entero(q)}` : k ? `Guardar ${entero(k)} ${k === 1 ? 'estudiante' : 'estudiantes'}` : q ? `Quitar ${entero(q)} ${q === 1 ? 'estudiante' : 'estudiantes'}` : extras.length ? `Guardar datos de ${entero(extras.length)} ${extras.length === 1 ? 'estudiante' : 'estudiantes'}` : nuevosDocentes ? `Guardar ${entero(nuevosDocentes.length)} docentes` : nov.cambios ? 'Guardar novedades de cédula' : 'No hay nada que guardar'; boton.disabled = !k && !q && !extras.length && !nuevosDocentes && !nov.cambios; };
    quitar.onchange = rotulo; rotulo();
    boton.onclick = () => ocupado(boton, msg, async () => {
      const fuera = salen(); let hechos = 0, quitados = 0;
      if (fuera.length && !confirmarQuitar(fuera, 'de otros niveles')) return;
      prog.hidden = false; prog.max = x.length + fuera.length + extras.length; prog.value = 0; trabajando = archivo.disabled = true;
      try {
        await api.importar(x, k => { hechos = k; prog.value = k; contarReposo(); });
        await api.quitar(fuera, datos, k => { quitados = k; prog.value = x.length + k; contarReposo(); });
        if (nuevosDocentes) await api.guardarDocentes(nuevosDocentes);
        await api.completar(extras, k => { prog.value = x.length + fuera.length + k; contarReposo(); });
        if (nov.cambios) await api.guardarNovedades({...novedades(), lista: nov.lista});
        archivos = [];
      } catch (e) { throw new Error(`${error(e)} Se guardaron ${hechos} de ${x.length}${fuera.length ? ` y se quitaron ${quitados} de ${fuera.length}` : ''}. Pulsa otra vez el botón para continuar.`); } finally { prog.hidden = true; trabajando = archivo.disabled = false; await traer().catch(() => {}); if (archivos.length) queueMicrotask(vistaPrevia); }
      mostrar(); aviso(document.getElementById('general'), [x.length && `${entero(x.length)} ${x.length === 1 ? 'estudiante guardado' : 'estudiantes guardados'} en Firebase.`, fuera.length && `${entero(fuera.length)} de otros niveles quitados.`, extras.length && `Datos académicos de ${entero(extras.length)} estudiantes actualizados.`, nuevosDocentes && `${entero(nuevosDocentes.length)} docentes guardados.`, nov.nuevas && `${entero(nov.nuevas)} novedades de cédula registradas en «Novedades».`].filter(Boolean).join(' '));
    }, e => error(e)).then(() => { if (!trabajando && boton.isConnected) rotulo(); });
    const orden = {error: 0, duplicado: 1, actualiza: 2, nuevo: 3, igual: 4, omitido: 5}, muestra = v.filas.filter(x => x.tipo !== 'omitido').sort((a, b) => orden[a.tipo] - orden[b.tipo]);
    const aprobaron = k => Object.values(porEst).filter(c => c[k]?.e === 'aprobado').length, ignorados = leidas.flatMap(m => m.sinUsar);
    res.replaceChildren(...[matrices.length > 0 && h('div', {class: 'detalle'}, h('h3', {}, 'Cursos de tus estudiantes de nivel 4'), Object.keys(enTit).length ? h('ul', {class: 'resumen'}, [[Object.keys(porEst).length, 'Con cursos útiles'], [aprobaron('b1'), 'Inglés B1 aprobado'], ...EJES.map(k => [aprobaron(k), CURSOS[k]]), [Object.values(porEst).filter(c => ['complexivo', 'articulo', 'proyecto'].some(k => c[k]?.e === 'aprobado')).length, 'Titulación aprobada']].map(([n, t]) => h('li', {}, h('b', {}, entero(n)), t))) : h('p', {class: 'aviso error'}, 'Primero sube el reporte «Alumnos que culminaron malla»: la matriz no dice quién es de nivel 4.'),
        ignorados.length > 0 && h('details', {}, h('summary', {}, `Ver los ${entero(ignorados.length)} cursos que no se usan`), tabla(['Curso', 'Matrículas'], ignorados))),
      mats.length > 0 && h('div', {class: 'detalle'}, h('h3', {}, `Matrícula del período ${ultimo}`), h('ul', {class: 'resumen'}, [[Object.values(deMat).filter(m => m.nivel === NIVEL_TITULACION && m.periodo === ultimo && !m.retirado).length, 'Tus estudiantes matriculados en 4.º'], [agregados.filter(x => x.tipo === 'nuevo' || x.tipo === 'actualiza').length, 'De 4.º que faltaban y se agregan'], [Object.values(deMat).filter(m => m.saldo).length, 'Con saldo pendiente']].map(([n, t]) => h('li', {}, h('b', {}, entero(n)), t)))),
      manuales.length > 0 && h('div', {class: 'detalle'}, h('h3', {}, 'Matriz de titulación'), Object.keys(enTit).length ? h('ul', {class: 'resumen'}, [[Object.values(deRev).filter(x => x.faltan).length, 'Con revisión de documentos'], [Object.values(deRev).filter(x => x.faltan?.length).length, 'Les falta algún documento'], [Object.values(deRev).filter(x => x.tutor).length, 'Con tutor'], [listados.filter(x => x.tipo === 'nuevo' || x.tipo === 'actualiza').length, 'No estaban y se agregan'], [manuales.reduce((n, m) => n + m.fuera, 0), 'Sin identificar']].map(([n, t]) => h('li', {}, h('b', {}, entero(n)), t))) : h('p', {class: 'aviso error'}, 'Primero carga a los estudiantes de nivel 4 con los reportes del sistema.')),
      h('h3', {}, 'Vista previa'), v.filas.length > 0 && h('ul', {class: 'resumen'}, Object.entries(T).map(([k, t]) => h('li', {class: k}, h('b', {}, entero(n(k))), t))),
      deNivel.size > 0 && h('p', {}, 'En titulación por carrera: ' + [...v.filas.filter(x => x.registro.carrera && cuenta(x.registro.nivel) && x.tipo !== 'duplicado').reduce((m, x) => m.set(x.registro.carrera, (m.get(x.registro.carrera) || 0) + 1), new Map())].map(([c, k]) => `${c} (${entero(k)})`).join(', ')), x.length > 9000 && h('p', {class: 'aviso'}, 'Firebase gratuito admite 20 000 escrituras diarias y cada estudiante usa unas dos. Si se alcanza el límite, carga los mismos archivos al día siguiente para continuar.'),
      nov.nuevas > 0 && h('p', {class: 'aviso'}, `Hay ${entero(nov.nuevas)} ${nov.nuevas === 1 ? 'novedad' : 'novedades'} de cédula. Al guardar quedarán en «Novedades» para que puedas reportarlas.`),
      sobran.length > 0 && h('label', {class: 'marca'}, quitar, h('span', {}, `Quitar del panel a ${entero(sobran.length)} estudiantes que no son de nivel 4`)), h('div', {class: 'acciones'}, boton, prog),
      muestra.length > 0 && tabla(['Fila', 'Resultado', 'Cédula', 'Nombres', 'Apellidos', 'Carrera', 'Nivel', 'Período', 'Observación'], muestra.slice(0, 100).map(x => [varios ? h('span', {class: 'nombre-archivo'}, `${x.archivo} · ${x.fila}`) : x.fila, h('span', {class: 'etiqueta ' + x.tipo}, T[x.tipo]), x.registro.documento || x.registro.cedula, x.registro.nombres, x.registro.apellidos, x.registro.carrera, x.registro.nivel, x.registro.periodo, [...x.errores, ...x.avisos].join('. ')])), muestra.length > 100 && h('p', {class: 'nota'}, `Se muestran 100 de ${entero(muestra.length)} filas, primero las que tienen problemas.`)].filter(Boolean));
  }
  vistaPrevia();
  return h('section', {class: 'panel'}, h('h2', {}, 'Importar estudiantes'), h('p', {}, 'Sube los reportes del sistema académico sin modificarlos: alumnos que culminaron malla, matriz de cursos, matriz general por período, matriculados IES y docentes. También la matriz de titulación que lleva la coordinación. El panel reconoce cada uno y toma solo lo necesario. Solo se cargan los estudiantes de nivel 4, que son los que están en titulación. Nada se guarda hasta que confirmes.'),
    campo('Período académico', periodo, 'Se aplica a los estudiantes cuyo archivo no trae período.'), h('div', {}, archivo, zona), msg, listado, res,
    h('details', {}, h('summary', {}, 'No tengo el reporte: usar una plantilla'), h('p', {}, 'Obligatorios: ' + CAMPOS.filter(c => c.obligatorio).map(c => c.nombre).join(', ') + ' y Nivel.'), h('div', {class: 'acciones'}, h('button', {type: 'button', class: 'secundario', onclick: () => XLSX.writeFile(plantilla(XLSX), 'plantilla-estudiantes.xlsx')}, 'Descargar plantilla Excel'), h('a', {class: 'boton secundario', href: 'plantilla-estudiantes.csv', download: true}, 'Plantilla CSV'))));
}

// ---------- Exportar ----------
function verExportar(l) {
  if (!lista.length) return vacio();
  const msg = aviso0(), cajas = Object.entries(HOJAS).map(([k, [t]]) => h('label', {class: 'marca'}, h('input', {type: 'checkbox', value: k, checked: true}), h('span', {}, t)));
  const boton = h('button', {}, 'Descargar Excel');
  boton.onclick = () => ocupado(boton, msg, async () => {
    const claves = cajas.map(c => c.querySelector('input')).filter(c => c.checked).map(c => c.value);
    if (!claves.length) throw new Error('Marca al menos una hoja.');
    const historial = claves.includes('historial') ? await api.historialCompleto() : [];
    XLSX.writeFile(libro(XLSX, claves, {lista: l, respuestas: datos.respuestas, historial}), `titulacion-${K.hoy()}.xlsx`);
  }, e => error(e));
  return h('section', {class: 'panel'}, h('h2', {}, 'Exportar a Excel'), h('p', {}, `Se exportan los ${entero(l.length)} estudiantes que cumplen los filtros. Para exportar todo, quita los filtros.`), h('fieldset', {class: 'opciones'}, h('legend', {}, 'Hojas del archivo'), cajas), msg, boton);
}

// ---------- Clave ----------
function verClave() {
  const msg = aviso0(), zona = h('div', {class: 'detalle'});
  const empezar = h('button', {onclick: async () => {
    const nueva = generarClave(), a = await huellaDeClave(clave), b = await huellaDeClave(nueva), mover = h('button', {type: 'button'}, 'Mover los datos a la clave nueva');
    const avance = h('p', {class: 'nota', role: 'status'});
    mover.onclick = () => ocupado(mover, msg, async () => {
      await traer(); await api.cambiarClave(nueva, (n, t) => { avance.textContent = `${entero(n)} de ${entero(t)} operaciones`; contarReposo(); });
      await borrarCopia(); if (recordada()) recordar(nueva); const x = await conectar(nueva); await x.api.entrar(); await abrir(x.api, nueva);
      seccion = 'clave'; mostrar(); document.getElementById('contenido').replaceChildren(h('section', {class: 'panel'}, h('h2', {}, 'Clave cambiada'), h('p', {}, 'Ya estás usando la clave nueva. Publica ahora estas reglas para anular por completo la anterior.'), bloque(b)));
    }, e => error(e));
    zona.replaceChildren(h('h3', {}, '1. Guarda la clave nueva'), ...mostrarClave(nueva, 'clave-titulacion-nueva.txt'), h('h3', {}, '2. Publica las reglas con ambas huellas'), ...bloque(a, b), h('h3', {}, '3. Mueve los datos'), h('p', {}, 'Nadie más debe usar el panel durante el cambio. No cierres esta página.'), mover, avance);
  }}, 'Empezar el cambio');
  return h('section', {class: 'panel'}, h('h2', {}, 'Cambiar la clave'), h('p', {}, 'Hazlo si alguien que la conoce deja el equipo o si pudo filtrarse. Usa unas dos escrituras por cada registro guardado.'), empezar, msg, zona,
    h('h2', {}, 'Copia en este equipo'), h('p', {}, 'Para gastar menos cuota de Firebase, este navegador conserva una copia cifrada con la clave.'), h('button', {class: 'secundario', onclick: async ev => { const b = ev.currentTarget; await borrarCopia(); b.textContent = 'Copia borrada'; }}, 'Borrar la copia de este equipo'));
}
ingreso();
if (recordada()) vista.querySelector('form').requestSubmit();

