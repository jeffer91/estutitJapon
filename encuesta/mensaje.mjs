// Correo personalizado: qué le falta a cada estudiante según lo que consta. Cálculos puros.
// Solo se afirma lo que tiene respaldo: si no hay dato de un requisito, no se menciona.
import {CURSOS, EJES} from './matriz.mjs?v=17';
const unir = l => l.length > 1 ? `${l.slice(0, -1).join(', ')} y ${l.at(-1)}` : l[0] ?? '';
export function loQueFalta(e) {
  const r = e.revision ?? {}, doc = k => !e.s.carpeta && !!r.faltan?.includes(k), avanza = k => ['proceso', 'cero'].includes(e.req[k]), x = [];
  if (r.materias) x.push('Aprobar las materias o niveles que tienes pendientes');
  else if (avanza('niveles')) x.push(`Completar la malla: nivel ${unir(['I', 'II', 'III', 'IV'].filter(n => !e.nivelesAprobados.split(', ').includes(n)))}`);
  const horas = (k, nombre) => {
    const h = e[k];
    if (h && !h.completa) x.push(`${nombre}: te constan ${h.horas} de ${h.meta} horas`);
    else if (doc(k)) x.push(h ? `Entregar el certificado de ${nombre.toLowerCase()} (tus horas ya constan completas)` : `${nombre}: completarlas o entregar el certificado`);
  };
  horas('practicas', 'Prácticas preprofesionales'); horas('vinculacion', 'Horas de vinculación');
  if (avanza('ingles')) x.push(`Aprobar inglés B1${e.ingles.nivel ? ` (te consta hasta ${e.ingles.nivel})` : ''}`);
  else if (doc('idiomas')) x.push(e.req.ingles === 'completo' ? 'Entregar el certificado de idiomas (tu B1 ya consta aprobado)' : 'Entregar el certificado de idiomas (inglés B1)');
  if (e.req.ejes === 'completo') { if (doc('ejes')) x.push('Entregar el certificado de ejes transversales (los 3 ya constan aprobados)'); }
  else if (avanza('ejes')) x.push(`Ejes transversales: aún no consta aprobado ${unir(EJES.filter(k => !e.ejes.aprobados.includes(k)).map(k => CURSOS[k]))}`);
  else if (doc('ejes')) x.push('Entregar el certificado de ejes transversales');
  if (doc('adeudar')) x.push('Entregar el certificado de no adeudar');
  if (doc('libro')) x.push('Entregar el acta de donación del libro');
  if (doc('trabajo')) x.push('Entregar el trabajo de titulación');
  if (r.sinDocumentos && !e.s.carpeta) x.push('Entregar los documentos de tu carpeta: no tenemos ninguno registrado');
  return x;
}
export const textoPendientes = l => l.length ? `Según nuestros registros, te falta:\n${l.map(t => '- ' + t).join('\n')}\n\nSi ya cumpliste algo de esta lista, avísame para actualizarlo.` : 'Por ahora no tenemos claro qué te falta, por eso necesito tu respuesta.';
// datos: {nombre, pendientes, yo, cargo, telefono, correo, horario}. Un dato vacío se quita sin dejar huecos.
export function componer(plantilla, datos) {
  let t = plantilla; if (!datos.nombre) t = t.replace(/,?\s*\{nombre\}/g, '');
  return t.replace(/\{(\w+)\}/g, (m, k) => k in datos ? datos[k] ?? '' : m).replace(/\n{3,}/g, '\n\n').trim();
}
// Próximo lunes; si hoy es lunes, hoy.
export function proximoLunes(hoy) {
  const d = new Date(hoy + 'T12:00:00Z'); d.setUTCDate(d.getUTCDate() + (8 - d.getUTCDay()) % 7);
  return d.toLocaleDateString('es-EC', {weekday: 'long', day: 'numeric', month: 'long', timeZone: 'UTC'}).replace(',', '');
}
