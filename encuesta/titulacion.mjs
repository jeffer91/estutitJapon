// Matriz de titulación que la coordinación lleva a mano: documentos que faltan, tutor y tema. Cálculos puros.
import {idDocumento, normalizarDocumento} from './catalogo.mjs?v=23';
const norma = t => String(t ?? '').normalize('NFD').replace(/[\u0300-\u036f]/g, '').toUpperCase().replace(/[^A-Z0-9]+/g, ' ').trim();
const limpio = t => String(t ?? '').replace(/\s+/g, ' ').trim();
const columnas = f => { const c = {}; for (const k of Object.keys(f ?? {})) c[norma(k)] ??= k; return c; };
export const DOCS = {practicas: 'Prácticas preprofesionales', ejes: 'Certificado de ejes transversales', adeudar: 'Certificado de no adeudar', idiomas: 'Certificado de idiomas', libro: 'Donación del libro', vinculacion: 'Certificado de vinculación', trabajo: 'Trabajo de titulación'};
// Se escribe a mano: las expresiones admiten las abreviaturas y errores que aparecen en el archivo.
const BUSCA = [
  ['libro', /(ACTA )?(DE )?(DONACION|DONCACION) (DEL? )?LI[BR]+O/g], ['adeudar', /NO ADEUDA\w*/g], ['ejes', /\bEJES( TR\w+)?/g], ['idiomas', /\b(I+DIOMAS?|ISIOMAS?|IIDOMAS?)\b/g],
  ['vinculacion', /\bV?INCULACION( CON LA SOCIEDAD)?\b|\bPRACTI\w*( PP)* (DE )?SERVICIO COMUNITARI\w*/g], ['practicas', /\bPRACTI\w*\b(?! LABORAL)( PP\b| PRE ?PROF\w*| PROFESIONAL\w*)*/g], ['trabajo', /\bTRABAJO (DE )?TITULACION/g]
];
const RELLENO = /\b(FALTAN?|DEUDA( \d+)*|CERTIF\w*|ACTA|DOCUMENTOS?|NO CUENTA CON DOCUMENTOS REGISTRADOS|REGISTRADOS|PP|Y|E|DE|DEL|LA|COMPLETO)\b/g;
export function leerObservacion(texto) {
  let t = norma(texto); const faltan = new Set(), sinDocumentos = /NO CUENTA CON DOCUMENTOS/.test(t), deuda = /\bDEUDA\b/.test(t);
  for (const [k, re] of BUSCA) t = t.replace(re, () => { faltan.add(k); return ' '; });
  t = t.replace(/NO CUENTA CON DOCUMENTOS REGISTRADOS/g, ' ').replace(RELLENO, ' ');
  // Los valores de las deudas no se guardan.
  const nota = limpio(texto).replace(/(deuda)\s*:?\s*\$?\s*\d[\d.,]*\d|(deuda)\s*:?\s*\$?\s*\d/gi, '$1$2').replace(/\$\s*\d[\d.,]*/g, '').slice(0, 600);
  return {faltan: Object.keys(DOCS).filter(k => faltan.has(k)), materias: /[A-Z]{3}/.test(t), sinDocumentos, deuda, nota};
}
// hojas: [{nombre, filas}]. Devuelve null si no es esta matriz.
export function leerMatrizTitulacion(hojas) {
  const tipo = f => { const c = columnas(f[0]); return c.IDENTIFICACION && c.OBSERVACIONES && c.CURSO ? 'revision' : c.IDENTIFICACION && c.TUTOR && c.TEMA ? 'articulo' : !c.IDENTIFICACION && c.TUTOR && c['APELLIDOS Y NOMBRES'] ? 'temas' : ''; };
  const utiles = hojas.map(x => ({...x, tipo: tipo(x.filas)})).filter(x => x.tipo);
  if (!utiles.some(x => x.tipo !== 'temas')) return null;
  const r = [];
  for (const {tipo, filas} of utiles) {
    const c = columnas(filas[0]), tema = Object.keys(c).find(k => k === 'TEMA' || k.startsWith('TEMATICA'));
    for (const f of filas) {
      const v = k => limpio(f[c[k]]), nombre = v('APELLIDOS Y NOMBRES'); if (!nombre) continue;
      const d = tipo === 'revision' ? (v('OBSERVACIONES') ? leerObservacion(f[c.OBSERVACIONES]) : {}) : {tutor: v('TUTOR'), tema: limpio(f[c[tema]]).slice(0, 500), ...(tipo === 'articulo' ? {grupo: v('INDIVIDUAL O PAREJA'), calificador: v('ASIGANCION DE DOCENTE CALIFICADOR') || v('ASIGNACION DE DOCENTE CALIFICADOR')} : {})};
      // Con estos datos se puede agregar al panel a quien todavía no está.
      const fila = tipo === 'temas' || norma(v('RETIRADO')) === 'SI' ? null : {'Cédula': v('IDENTIFICACION'), 'Apellidos y nombres': nombre, Carrera: v('CARRERA'), Sede: v('SEDE'), 'Correo institucional': v('EMAIL INSTITUCIONAL'), 'Teléfono': v('TELF MOVIL'), Nivel: 'En titulación'};
      if (fila) Object.defineProperty(fila, '__rowNum__', {value: f.__rowNum__});
      r.push({fila, doc: normalizarDocumento(f[c.IDENTIFICACION]), nombre, datos: Object.fromEntries(Object.entries(d).filter(([, x]) => x !== ''))});
    }
  }
  const periodo = hojas.map(x => x.nombre.match(/\b(20\d\d)-(\d)\b/)).find(Boolean);
  return Object.assign(r, {titulacion: true, periodo: periodo ? `${periodo[1]}-${periodo[2]}` : ''});
}
// Filas de quienes constan en la matriz y no en el panel. La carrera toma el nombre que ya se usa: «Gestión» y «GESTION», o con «Tecnología superior en».
export function porAgregarDe(leidas, existentes, archivo = '') {
  const simple = t => norma(t).replace(/^TECNOLOGIA SUPERIOR EN /, ''), carreras = new Map();
  for (const p of Object.values(existentes)) if (p.carrera) carreras.set(simple(p.carrera), p.carrera);
  const r = new Map();
  for (const x of leidas) {
    if (!x.fila || !x.doc || r.has(x.doc) || [x.doc, '0' + x.doc, idDocumento(x.doc)].some(d => Object.hasOwn(existentes, d))) continue;
    const fila = {...x.fila, Carrera: carreras.get(simple(x.fila.Carrera)) ?? x.fila.Carrera, 'Período académico': leidas.periodo};
    Object.defineProperty(fila, '__archivo', {value: archivo}); Object.defineProperty(fila, '__rowNum__', {value: x.fila.__rowNum__}); r.set(x.doc, fila);
  }
  return [...r.values()];
}
// Une por cédula; la hoja de temas no la trae y se une por nombre, solo si hay una única persona con ese nombre.
const clavePersona = t => norma(t).split(' ').sort().join(' ');
export function revisionesDe(leidas, existentes) {
  const por = {}, nombres = new Map(), fuera = new Set();
  for (const [id, p] of Object.entries(existentes)) { const k = clavePersona(`${p.apellidos} ${p.nombres}`); nombres.set(k, nombres.has(k) ? '' : id); }
  for (const x of leidas) {
    const id = x.doc ? [x.doc, '0' + x.doc, idDocumento(x.doc)].find(d => Object.hasOwn(existentes, d)) : nombres.get(clavePersona(x.nombre));
    if (!id) { fuera.add(clavePersona(x.nombre)); continue; }
    if (Object.keys(x.datos).length) por[id] = {...por[id], ...x.datos, periodo: leidas.periodo || x.periodo || ''};
  }
  return {por, fuera: fuera.size};
}
// El curso B1 consta aprobado, así que solo falta entregar el certificado.
export const soloTramite = e => !!e.revision?.faltan?.includes('idiomas') && e.ingles.fase === 'completo';
export function cumpleDocumento(e, f) {
  if (!f) return true;
  const r = e.revision; if (!r?.faltan) return false;
  return f === 'revisado' || (f === 'alguno' ? r.faltan.length > 0 : f === 'uno' ? r.faltan.length === 1 && !r.materias && !r.sinDocumentos : f === 'materias' ? r.materias : f === 'tramite' ? soloTramite(e) : f === 'nada' ? r.sinDocumentos : r.faltan.includes(f));
}
export const FILTRO_DOCS = {revisado: 'Con revisión de documentos', alguno: 'Le falta algún documento', uno: 'Le falta solo un documento', tramite: 'B1 aprobado, falta el certificado', materias: 'Con materias por aprobar', nada: 'Sin documentos registrados', ...Object.fromEntries(Object.entries(DOCS).map(([k, t]) => [k, 'Falta: ' + t]))};
export const resumenDocs = l => Object.fromEntries(Object.keys(FILTRO_DOCS).map(k => [k, l.filter(e => cumpleDocumento(e, k)).length]));

