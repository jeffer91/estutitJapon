// Reconoce los reportes del sistema académico y toma solo lo que sirve para titulación. Cálculos puros.
import {idDocumento, normalizarDocumento} from './catalogo.mjs?v=23';
import {esMatriz} from './matriz.mjs?v=23';
const norma = t => String(t ?? '').normalize('NFD').replace(/[\u0300-\u036f]/g, '').toUpperCase().replace(/[^A-Z0-9]+/g, ' ').trim();
const limpio = t => String(t ?? '').replace(/\s+/g, ' ').trim();
const columnas = f => { const c = {}; for (const k of Object.keys(f ?? {})) c[norma(k)] ??= k; return c; };
export const TIPOS = {estudiantes: 'Estudiantes (malla)', cursos: 'Matriz de cursos', matricula: 'Matriz por período', ies: 'Matriculados IES', docentes: 'Docentes', titulacion: 'Matriz de titulación (manual)'};
export function tipoArchivo(filas) {
  if (filas.titulacion) return 'titulacion';
  if (esMatriz(filas)) return 'cursos';
  const c = columnas(filas[0]);
  if (c['PRIMER APELLIDO'] && c['EMAIL INSTITUCIONAL'] && c['UNIDAD ACADEMICA']) return 'docentes';
  if (c['NIVEL ACADEMICO'] && c['NUM MATERIAS SEGUNDA MATRICULA'] && c.IDENTIFICACION) return 'ies';
  if (c['TIPO MATRICULA'] && c.FORMALIZADO && c.IDENTIFICACION && c.NIVEL) return 'matricula';
  return 'estudiantes';
}
const nivelDe = t => { const m = norma(t).match(/^(\d{1,2}) ?(ER|DO|RO|TO|MO|VO|NO)? ?(NIVEL)?$/); return m ? 'Nivel ' + Number(m[1]) : ''; };
const monto = t => Number(String(t ?? '').replace(/[^\d.,-]/g, '').replace(',', '.')) || 0;
// La cédula puede venir sin el cero inicial, o ser un documento extranjero.
const buscarId = (doc, existentes) => [doc, '0' + doc, idDocumento(doc)].find(x => Object.hasOwn(existentes, x));

// Del saldo solo se conserva si existe, nunca el monto. Dirección, etnia, discapacidad y nacimiento no se leen.
export function leerMatriculas(filas, periodo) {
  const c = columnas(filas[0]), saldos = Object.keys(filas[0]).filter(k => norma(k).startsWith('SALDO'));
  return filas.filter(f => limpio(f[c.APELLIDOS]) || limpio(f[c.NOMBRES])).map(f => {
    const v = n => limpio(f[c[n]]), nivel = nivelDe(v('NIVEL'));
    const fila = {'Cédula': v('IDENTIFICACION'), Nombres: v('NOMBRES'), Apellidos: v('APELLIDOS'), Carrera: v('CARRERA'), 'Período académico': periodo, Sede: v('SEDE'), 'Correo institucional': v('EMAIL INST'), 'Correo personal': v('EMAIL PRIV'), 'Teléfono': v('MOVIL'), Nivel: nivel};
    for (const k of ['__archivo', '__rowNum__']) Object.defineProperty(fila, k, {value: f[k]});
    return {doc: normalizarDocumento(v('IDENTIFICACION')), fila, matricula: {periodo, nivel, seccion: v('SECCION'), coordinacion: v('COORDINACION').replace(/^COORDINACION /, ''), paralelo: v('PARALELO'), saldo: saldos.some(k => monto(f[k]) > 0), retirado: norma(v('RETIRADO')) === 'SI'}};
  });
}
// Con dos matrículas vale el período más reciente y, en el mismo, la activa y la de nivel 4.
const peso = m => `${m.periodo}|${m.retirado ? 0 : 1}|${m.nivel === 'Nivel 4' ? 1 : 0}`;
export function matriculasDe(leidas, existentes) {
  const r = {};
  for (const x of leidas) { const id = x.doc && buscarId(x.doc, existentes); if (id && (!r[id] || peso(x.matricula) > peso(r[id]))) r[id] = x.matricula; }
  for (const [id, m] of Object.entries(r)) if (existentes[id].matricula?.periodo > m.periodo) delete r[id];
  return r;
}
export function leerIes(filas, existentes) {
  const c = columnas(filas[0]), r = {};
  for (const f of filas) {
    const doc = normalizarDocumento(f[c.IDENTIFICACION]), id = doc && buscarId(doc, existentes); if (!id) continue;
    r[id] = {segunda: monto(f[c['NUM MATERIAS SEGUNDA MATRICULA']]), tercera: monto(f[c['NUM MATERIAS TERCERA MATRICULA']]), estado: limpio(f[c.ESTADO])};
  }
  return r;
}
export function leerDocentes(filas) {
  const c = columnas(filas[0]), r = new Map();
  for (const f of filas) { const nombre = limpio([f[c['PRIMER APELLIDO']], f[c['SEGUNDO APELLIDO']], f[c.NOMBRES]].join(' ')); if (nombre) r.set(nombre, {nombre, correo: limpio(f[c['EMAIL INSTITUCIONAL']]).toLowerCase(), carrera: limpio(f[c.CARRERA])}); }
  return [...r.values()].sort((a, b) => a.nombre.localeCompare(b.nombre, 'es'));
}
export const igualPlano = (a, b) => { const k = o => JSON.stringify(Object.entries(o ?? {}).sort(([x], [y]) => x < y ? -1 : 1)); return k(a) === k(b); };

export const SITUACION = {cuarto: 'Matriculado en 4.º', otro: 'Matriculado en otro nivel', termino: 'No matriculado, nivel IV aprobado', fuera: 'No matriculado, nivel IV sin aprobar', sin: 'Sin dato de matrícula'};
// periodo: el más reciente que se haya cargado. Sin ninguna matriz no se puede saber.
export function situacionMatricula(p, periodo) {
  if (!periodo) return 'sin';
  const m = p.matricula;
  if (m?.periodo === periodo && !m.retirado) return m.nivel === 'Nivel 4' ? 'cuarto' : 'otro';
  return (p.nivelesAprobados || '').split(', ').includes('IV') ? 'termino' : 'fuera';
}

