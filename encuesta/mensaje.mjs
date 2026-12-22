// Correo personalizado: qué le falta a cada estudiante según lo que consta. Cálculos puros.
// Solo se afirma lo que tiene respaldo: si no hay dato de un requisito, no se menciona.
import {MODALIDADES_ACTIVAS} from './catalogo.mjs?v=23';
import {CURSOS, EJES} from './matriz.mjs?v=23';
const unir = l => l.length > 1 ? `${l.slice(0, -1).join(', ')} y ${l.at(-1)}` : l[0] ?? '';
export function loQueFalta(e) {
  const r = e.revision ?? {}, doc = k => !e.s.carpeta && !!r.faltan?.includes(k), avanza = k => ['proceso', 'cero'].includes(e.req[k]), x = [];
  if (r.materias) x.push('Materias o niveles por aprobar');
  else if (avanza('niveles')) x.push(`Malla curricular: nivel ${unir(['I', 'II', 'III', 'IV'].filter(n => !e.nivelesAprobados.split(', ').includes(n)))}`);
  const horas = (k, nombre) => { const h = e[k]; if (h && !h.completa) x.push(`${nombre} (${h.horas} de ${h.meta} horas)`); else if (doc(k)) x.push(h ? `Certificado de ${nombre.toLowerCase()}` : nombre); };
  horas('practicas', 'Prácticas preprofesionales'); horas('vinculacion', 'Vinculación con la sociedad');
  if (avanza('ingles')) x.push(`Inglés B1${e.ingles.nivel ? ` (aprobado hasta ${e.ingles.nivel})` : ''}`); else if (doc('idiomas')) x.push('Certificado de idiomas');
  if (avanza('ejes')) x.push(`Ejes transversales: ${unir(EJES.filter(k => !e.ejes.aprobados.includes(k)).map(k => CURSOS[k]))}`); else if (doc('ejes')) x.push('Certificado de ejes transversales');
  if (doc('adeudar')) x.push('Certificado de no adeudar');
  if (doc('libro')) x.push('Acta de donación del libro');
  if (e.titulacion?.estado === 'curso') x.push(`Aprobar su titulación: ${e.titulacion.nombre} (en curso)`); else if (doc('trabajo')) x.push('Trabajo de titulación');
  if (r.sinDocumentos && !e.s.carpeta) x.push('Documentos de la carpeta de graduación');
  return x;
}
export const textoPendientes = l => l.length ? `Según nuestros registros, tiene pendiente:\n${l.map(t => '- ' + t).join('\n')}` : 'Necesitamos confirmar qué requisitos tiene cumplidos y cuáles le faltan.';
export function textoProceso(e) {
  const m = MODALIDADES_ACTIVAS.includes(e?.modalidad) && e.modalidad;
  return m ? `Su proceso de titulación registrado es ${m}${e.titulacion?.nombre === m && e.titulacion.estado === 'aprobado' ? ', que consta aprobado' : ''}.` : `${e ? 'No nos consta su proceso de titulación. ' : ''}Los procesos activos son Artículo Científico, Proyecto Experimental y Examen Complexivo.`;
}
// Lo que va entre ** se destaca: en mayúsculas si es texto simple; en negrita y subrayado si se copia con formato.
export const enTexto = t => t.replace(/\*\*(.+?)\*\*/gs, (m, x) => x.toUpperCase());
const escapar = t => t.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');
export const enHtml = t => `<div style="font-family:Calibri,Arial,sans-serif;font-size:11pt">${escapar(t).replace(/\*\*(.+?)\*\*/gs, '<b><u>$1</u></b>').replace(/https:\/\/[^\s<]+/g, '<a href="$&">$&</a>').replace(/\n/g, '<br>')}</div>`;
// datos: {nombre, pendientes, yo, cargo, telefono, correo, horario}. Un dato vacío se quita sin dejar huecos.
export function componer(plantilla, datos) {
  // El correo para varios no lleva nombre ni carrera: se quita la línea entera.
  const t = plantilla.split('\n').filter(l => !/\{(nombre|carrera)\}/.test(l) || (datos.nombre && (datos.carrera || !l.includes('{carrera}')))).join('\n');
  return t.replace(/\{(\w+)\}/g, (m, k) => k in datos ? datos[k] ?? '' : m).replace(/\n{3,}/g, '\n\n').trim();
}
// Compara lo que declara el estudiante con lo que consta. Vacío: no hay registro con qué comparar.
export function consta(e, k) {
  const fase = x => ({completo: 'cumplido', proceso: 'proceso', cero: 'pendiente'})[x] ?? '', falta = d => !!e.revision?.faltan?.includes(d), con = (x, d) => x === 'cumplido' && falta(d) ? 'proceso' : x || (falta(d) ? 'pendiente' : '');
  return {malla: () => e.revision?.materias ? 'pendiente' : fase(e.req.niveles), practicas: () => con(fase(e.req.practicas), 'practicas'), vinculacion: () => con(fase(e.req.vinculacion), 'vinculacion'), ingles: () => con(fase(e.req.ingles), 'idiomas'), ejes: () => con(fase(e.req.ejes), 'ejes'),
    adeudar: () => falta('adeudar') ? 'pendiente' : '', libro: () => falta('libro') ? 'pendiente' : '', titulacion: () => e.titulacion ? (e.titulacion.estado === 'aprobado' ? 'cumplido' : 'proceso') : '', carpeta: () => e.s.carpeta ? 'cumplido' : ''}[k]?.() ?? '';
}
export const difiere = (e, k) => { const a = e.r?.requisitos?.[k], b = consta(e, k); return !!a && !['na', 'desconoce'].includes(a) && !!b && (a === 'cumplido') !== (b === 'cumplido'); };


// Recordatorio institucional: no incorpora requisitos, diagnósticos ni modalidad individual.
export const ASUNTO_SEGUIMIENTO = 'Recordatorio de seguimiento a su proceso de titulación – Universitario Japón';
export function correoSeguimiento({nombre = '', carrera = '', url, yo, telefono, correo, horario}) {
  const saludo = nombre ? 'Estimado/a ' + nombre + ':' : 'Estimado/a estudiante:';
  return componer(`{saludo}\n\nCarrera: {carrera}\n\nReciba un cordial saludo del Área de Titulación del Universitario Japón.\n\nComo parte del seguimiento institucional a su proceso de titulación, solicitamos actualizar la información sobre su situación actual mediante el siguiente formulario:\n\n{url}\n\n**Su participación es importante para conocer el estado de su proceso y brindarle el acompañamiento necesario hasta la culminación de su titulación.**\n\nEn caso de requerir asesoramiento o presentar alguna novedad, puede comunicarse a través de nuestros canales de atención.\n\n- Horario: {horario}.\n- Teléfono: {telefono}.\n- Correo: {correo}.\n\nAtentamente,\n\nMSc. {yo}\nÁrea de Titulación\nUniversitario Japón`, {saludo, nombre, carrera, url, yo, telefono, correo, horario});
}
