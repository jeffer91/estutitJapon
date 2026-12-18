import {cedulaValida} from './catalogo.mjs';
export const CAMPOS = [
  ['cedula', 'Cédula', true, ['ci', 'identificacion', 'numero de cedula']], ['nombres', 'Nombres', true, ['nombre']], ['apellidos', 'Apellidos', true, ['apellido']],
  ['carrera', 'Carrera', true, []], ['periodo', 'Período académico', false, ['periodo']], ['sede', 'Sede', false, []],
  ['correoInstitucional', 'Correo institucional', false, []], ['correoPersonal', 'Correo personal', false, []], ['telefono', 'Teléfono', false, ['celular', 'telefono celular']]
].map(([id, nombre, obligatorio, alias]) => ({id, nombre, obligatorio, alias}));
const LARGO = {nombres: 120, apellidos: 120, carrera: 160, periodo: 80, sede: 80, correoInstitucional: 254, correoPersonal: 254, telefono: 20};
const norma = t => String(t ?? '').normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase().replace(/[^a-z0-9]+/g, ' ').trim();
const limpio = v => String(v ?? '').replace(/\s+/g, ' ').trim();

// filas: objetos por encabezado. existentes: {cedula: ficha}. Clasifica cada fila sin escribir nada.
export function validarImportacion(filas, existentes = {}) {
  const encabezados = [...new Set(filas.flatMap(f => Object.keys(f)))], columna = {};
  for (const c of CAMPOS) columna[c.id] = encabezados.find(h => [norma(c.nombre), ...c.alias].includes(norma(h)));
  const faltan = CAMPOS.filter(c => c.obligatorio && !columna[c.id]).map(c => c.nombre);
  if (faltan.length) return {faltan, filas: []};
  const vistos = new Map(), salida = [];
  for (const [i, f] of filas.entries()) {
    const fila = (f.__rowNum__ ?? i + 1) + 1, errores = [], avisos = [];
    const r = Object.fromEntries(CAMPOS.map(c => [c.id, columna[c.id] ? limpio(f[columna[c.id]]) : '']));
    if (Object.values(r).every(v => !v)) continue;
    r.cedula = r.cedula.replace(/[\s.'-]/g, '');
    if (/^\d{9}$/.test(r.cedula)) { r.cedula = '0' + r.cedula; avisos.push('Se restituyó el cero inicial de la cédula'); }
    if (!/^\d{10}$/.test(r.cedula)) errores.push('La cédula debe tener 10 dígitos');
    else if (!cedulaValida(r.cedula)) avisos.push('El dígito verificador de la cédula no coincide');
    for (const c of CAMPOS) if (c.obligatorio && c.id !== 'cedula' && !r[c.id]) errores.push('Falta ' + c.nombre);
    for (const [k, n] of Object.entries(LARGO)) if (r[k].length > n) errores.push(CAMPOS.find(c => c.id === k).nombre + ' demasiado largo');
    for (const k of ['correoInstitucional', 'correoPersonal']) if (r[k] && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(r[k])) { avisos.push('Correo no válido, se omite: ' + r[k]); r[k] = ''; }
    if (/^9\d{8}$/.test(r.telefono)) r.telefono = '0' + r.telefono;
    let tipo = 'nuevo';
    if (errores.length) tipo = 'error';
    else if (vistos.has(r.cedula)) { tipo = 'duplicado'; errores.push('Cédula repetida; se usa la fila ' + vistos.get(r.cedula)); }
    else {
      vistos.set(r.cedula, fila);
      const previo = existentes[r.cedula];
      if (previo) {
        for (const c of CAMPOS) if (!r[c.id]) r[c.id] = previo[c.id] || ''; // una celda vacía no borra lo registrado
        const cambian = CAMPOS.filter(c => r[c.id] !== (previo[c.id] || ''));
        tipo = cambian.length ? 'actualiza' : 'igual';
        if (cambian.length) avisos.push('Cambia: ' + cambian.map(c => c.nombre).join(', '));
      }
    }
    salida.push({fila, tipo, registro: r, errores, avisos});
  }
  return {faltan: [], filas: salida};
}
