// Problemas de cédula detectados al importar. Cálculos puros: no escriben nada.
const norma = t => String(t ?? '').normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase().replace(/[^a-z0-9]+/g, ' ').trim();
const persona = r => norma(`${r.apellidos} ${r.nombres}`).split(' ').sort().join(' ');
export const mismaPersona = (a, b) => persona(a) === persona(b);
const idDe = r => `${persona(r)}|${norma(r.carrera)}`;

function motivo(x) {
  const c = x.registro.cedula;
  if (!/^\d{10}$/.test(c)) return !c ? 'No tiene cédula registrada' : /\D/.test(c) ? 'Contiene letras o signos; puede ser pasaporte u otro documento' : `Tiene ${c.length} dígitos y deben ser 10`;
  if (x.tipo === 'duplicado' && x.original && !mismaPersona(x.registro, x.original.registro)) return `La misma cédula figura para ${x.original.registro.apellidos} ${x.original.registro.nombres} (${x.original.registro.carrera})`;
  if (x.avisos.some(a => a.includes('dígito verificador'))) return 'El dígito verificador no coincide; puede haber un número mal escrito';
  return '';
}
// filas: resultado de validarImportacion. Solo interesan quienes están en titulación.
export function detectar(filas) {
  const por = new Map();
  for (const x of filas) {
    if (x.tipo === 'omitido' || !(x.registro.apellidos || x.registro.nombres)) continue;
    const m = motivo(x); if (!m) continue;
    const r = x.registro;
    por.set(idDe(r), {id: idDe(r), cedula: r.cedula, nombres: r.nombres, apellidos: r.apellidos, carrera: r.carrera, motivo: m, origen: [x.archivo, 'fila ' + x.fila].filter(Boolean).join(', ')});
  }
  return [...por.values()];
}
// Conserva el estado de las ya conocidas, agrega las nuevas y da por corregidas las que ahora llegan bien.
export function fusionar(previas, filas, dia) {
  const ahora = new Map(detectar(filas).map(n => [n.id, n])), bien = new Set(filas.filter(x => ['nuevo', 'actualiza', 'igual', 'duplicado'].includes(x.tipo)).map(x => idDe(x.registro)).filter(id => !ahora.has(id)));
  const lista = previas.map(p => {
    const n = ahora.get(p.id); ahora.delete(p.id);
    if (n) return p.estado === 'corregida' || n.cedula !== p.cedula ? {...n, estado: 'pendiente', fecha: dia} : {...p, motivo: n.motivo, origen: n.origen};
    return bien.has(p.id) && p.estado !== 'corregida' ? {...p, estado: 'corregida', fecha: dia} : p;
  });
  for (const n of ahora.values()) lista.push({...n, estado: 'pendiente', fecha: dia});
  return {lista, cambios: JSON.stringify(lista) !== JSON.stringify(previas), nuevas: ahora.size};
}
export function cuerpo(lista, nombre = '') {
  const una = lista.length === 1;
  return `${nombre.trim() ? `Hola, ${nombre.trim()}:` : 'Buen día:'}\n\nAl revisar a los estudiantes de nivel 4 que están en titulación encontramos ${una ? 'una cédula' : `${lista.length} cédulas`} con novedades. Esto puede impedir que ${una ? 'el estudiante responda' : 'respondan'} la encuesta de titulación.\n\n`
    + lista.map((n, i) => `${i + 1}. ${n.apellidos} ${n.nombres}\n   Carrera: ${n.carrera}\n   Cédula registrada: ${n.cedula || 'sin dato'}\n   Novedad: ${n.motivo}`).join('\n\n')
    + `\n\n¿Nos ayudas a verificar${una ? 'la' : 'las'} y corregir${una ? 'la' : 'las'} en el sistema académico? Si ${una ? 'es' : 'alguna es'} un pasaporte o documento extranjero, avísanos, por favor.\n\nGracias por tu ayuda.\n\nCoordinación de Titulación\nUniversitario Japón`;
}
