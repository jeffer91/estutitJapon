// Matriz de matriculados en cursos: inglés, ejes transversales, práctica laboral y titulación. Cálculos puros.
import {idDocumento, normalizarDocumento} from './catalogo.mjs?v=23';
const norma = t => String(t ?? '').normalize('NFD').replace(/[\u0300-\u036f]/g, '').toUpperCase().replace(/\s+/g, ' ').trim();
export const CURSOS = {a1: 'Inglés A1', a21: 'Inglés A2.1', a22: 'Inglés A2.2', b1: 'Inglés B1', coaching: 'Coaching ontológico', liderazgo: 'Neuroliderazgo', oratoria: 'Neurooratoria', practica: 'Práctica laboral I y II', complexivo: 'Examen complexivo', articulo: 'Artículo científico', proyecto: 'Proyecto experimental'};
export const NIVELES_INGLES = ['a1', 'a21', 'a22', 'b1'], EJES = ['coaching', 'liderazgo', 'oratoria'], TITULACION = ['complexivo', 'articulo', 'proyecto'];
export const ESTADO_CURSO = {aprobado: 'Aprobado', curso: 'En curso', reprobado: 'Reprobado'};

export function clasificarCurso(nombre) {
  const n = norma(nombre);
  // Un arrastre, una tutoría o una prueba de ubicación no aprueban el requisito aunque lo nombren.
  if (/ARRASTRE|TUTORIA|UBICACION|FRANCES/.test(n)) return '';
  if (/COACHING/.test(n)) return 'coaching';
  if (/NEURO ?-?LIDERAZGO/.test(n)) return 'liderazgo';
  if (/NEURO ?-?ORATORIA/.test(n)) return 'oratoria';
  if (/PRACTICAS? LABORAL/.test(n)) return 'practica';
  if (/EXAMEN COMPLEXIVO/.test(n)) return 'complexivo';
  if (/ARTICULO (CIENTIFICO|ACADEMICO)/.test(n)) return 'articulo';
  if (/PROYECTO EXPERIMENTAL/.test(n)) return 'proyecto';
  if (/INGLES|^NIVEL (A|B)\d(\.\d)? /.test(n)) { const m = n.match(/\b(A1|A2\.1|A2\.2|B1)\b/); return m ? {A1: 'a1', 'A2.1': 'a21', 'A2.2': 'a22', B1: 'b1'}[m[1]] : ''; }
  return '';
}
const columnas = f => Object.fromEntries(Object.keys(f ?? {}).map(k => [norma(k), k]));
export const esMatriz = filas => { const c = columnas(filas[0]); return !!(c.CURSO && c['ESTADO DE MATRICULA'] && c.IDENTIFICACION); };
const fechaIso = t => { const m = String(t).match(/^(\d{1,2})\/(\d{1,2})\/(\d{4})$/); return m ? `${m[3]}-${m[2].padStart(2, '0')}-${m[1].padStart(2, '0')}` : /^\d{4}-\d\d-\d\d/.test(t) ? t.slice(0, 10) : ''; };
// Lo aprobado no se pierde; entre lo demás vale la matrícula más reciente.
const mejor = (a, b) => !a ? b : a.e === 'aprobado' ? a : b.e === 'aprobado' || b.f >= a.f ? b : a;
export function sumar(previos = {}, nuevos = {}) { const r = {...previos}; for (const [k, v] of Object.entries(nuevos)) r[k] = mejor(r[k], v); return r; }

// Devuelve los cursos útiles por estudiante. existentes: fichas que están en titulación, por cédula.
export function leerMatriz(filas, existentes) {
  const c = columnas(filas[0]), por = {}, sinUsar = new Map(), personas = new Set(); let utiles = 0;
  for (const f of filas) {
    const doc = normalizarDocumento(f[c.IDENTIFICACION]); if (!doc) continue; personas.add(doc);
    const id = [doc, '0' + doc, idDocumento(doc)].find(x => Object.hasOwn(existentes, x)), k = clasificarCurso(f[c.CURSO]);
    if (!k) { sinUsar.set(f[c.CURSO], (sinUsar.get(f[c.CURSO]) || 0) + 1); continue; }
    if (!id) continue;
    const e = norma(f[c['ESTADO DE MATRICULA']]), estado = e === 'APROBADO' ? 'aprobado' : e === 'REPROBADO' || norma(f[c.RETIRADO]) === 'SI' ? 'reprobado' : e === 'EN CURSO' ? 'curso' : '';
    if (!estado) continue;
    utiles++; por[id] = sumar(por[id], {[k]: {e: estado, f: fechaIso(f[c['FECHA INICIO']])}});
  }
  return {por, utiles, personas: personas.size, sinUsar: [...sinUsar].sort((a, b) => b[1] - a[1])};
}

const es = (c, k, e) => c?.[k]?.e === e;
export function situacionIngles(c) {
  const aprobados = NIVELES_INGLES.filter(k => es(c, k, 'aprobado')), cursa = NIVELES_INGLES.filter(k => es(c, k, 'curso')), alto = aprobados.at(-1);
  const hay = NIVELES_INGLES.some(k => c?.[k]);
  return {nivel: alto ? CURSOS[alto].replace('Inglés ', '') : '', cursa: cursa.at(-1) ? CURSOS[cursa.at(-1)].replace('Inglés ', '') : '', fase: !hay ? 'sin' : alto === 'b1' ? 'completo' : alto || cursa.length ? 'proceso' : 'cero'};
}
export function situacionEjes(c) {
  const aprobados = EJES.filter(k => es(c, k, 'aprobado')), hay = EJES.some(k => c?.[k]);
  return {aprobados, fase: !hay ? 'sin' : aprobados.length === EJES.length ? 'completo' : aprobados.length || EJES.some(k => es(c, k, 'curso')) ? 'proceso' : 'cero'};
}
// Modalidad según el curso de titulación: primero la aprobada, luego la que está cursando más reciente.
export function modalidadCursada(c) {
  const v = TITULACION.filter(k => c?.[k] && c[k].e !== 'reprobado').sort((a, b) => (c[b].e === 'aprobado') - (c[a].e === 'aprobado') || c[b].f.localeCompare(c[a].f));
  return v.length ? {nombre: CURSOS[v[0]], estado: c[v[0]].e} : null;
}

