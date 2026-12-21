import {cedulaValida, idDocumento, normalizarDocumento, pareceExtranjero} from './catalogo.mjs?v=23';
import {mismaPersona} from './novedades.mjs?v=23';
export const CAMPOS = [
  ['cedula', 'Cédula', true, ['ci', 'identificacion', 'numero de cedula']], ['nombres', 'Nombres', true, ['nombre']], ['apellidos', 'Apellidos', true, ['apellido']],
  ['carrera', 'Carrera', true, []], ['periodo', 'Período académico', false, ['periodo']], ['sede', 'Sede', false, []],
  ['correoInstitucional', 'Correo institucional', false, []], ['correoPersonal', 'Correo personal', false, []], ['telefono', 'Teléfono', false, ['celular', 'telefono celular']],
  ['nivel', 'Nivel', false, ['nivel inscripcion', 'nivel de inscripcion']], ['nivelesAprobados', 'Niveles aprobados', false, []], ['modalidadTitulacion', 'Modalidad de titulación', false, []],
  ['horasPracticas', 'Horas de prácticas', false, ['horas pasantias', 'horas practicas']], ['horasVinculacion', 'Horas de vinculación', false, ['horas vinculacion']]
].map(([id, nombre, obligatorio, alias]) => ({id, nombre, obligatorio, alias}));
const LARGO = {nombres: 120, apellidos: 120, carrera: 160, periodo: 80, sede: 80, correoInstitucional: 254, correoPersonal: 254, telefono: 20, nivel: 30, nivelesAprobados: 60, modalidadTitulacion: 80, horasPracticas: 8, horasVinculacion: 8};
const norma = t => String(t ?? '').normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase().replace(/[^a-z0-9]+/g, ' ').trim();
const limpio = v => String(v ?? '').replace(/\s+/g, ' ').trim();

// Solo los estudiantes de este nivel están en titulación. Las filas sin nivel se aceptan.
export const NIVEL_TITULACION = 'Nivel 4';
// Quien consta en la matriz de titulación pero no figura en 4.º en los reportes: cuenta igual, sin atribuirle un nivel.
export const NIVEL_LISTA = 'En titulación';
export const cuenta = nivel => nivel === NIVEL_TITULACION || nivel === NIVEL_LISTA;
const ROMANOS = ['I', 'II', 'III', 'IV', 'V', 'VI', 'VII', 'VIII'];
// Nombres del reporte institucional y los que usa el panel.
export function modalidadDelReporte(t) {
  const n = norma(t);
  return !n ? '' : /complexivo/.test(n) ? 'Examen complexivo' : /integracion curricular/.test(n) ? 'Trabajo de Integración Curricular' : /proyecto/.test(n) ? 'Proyecto experimental'
    : /ensayo/.test(n) ? 'Ensayo académico' : /articulo/.test(n) ? 'Artículo científico' : /congreso/.test(n) ? 'Participación en congresos' : '';
}
// «4TO NIVEL» pasa a «Nivel 4».
export const nivelLegible = t => { const n = limpio(t).match(/^(\d{1,2})\s*(?:ER|DO|RO|TO|MO|VO|NO|°|º)?\.?(?:\s*NIVEL)?$/i); return n ? 'Nivel ' + Number(n[1]) : limpio(t); };
// «DE LA CRUZ» o «DEL PILAR» cuentan como una sola palabra; los dos primeros grupos son los apellidos.
export function separarNombre(t) {
  const grupos = []; let previo = '';
  for (const x of limpio(t).split(' ')) {
    previo += (previo && ' ') + x;
    if (!/^(de|del|la|las|los|san|santa|van|von|da|di|y)$/i.test(x)) { grupos.push(previo); previo = ''; }
  }
  if (previo) grupos.push(previo);
  const n = grupos.length > 2 ? 2 : 1;
  return {apellidos: grupos.slice(0, n).join(' '), nombres: grupos.slice(n).join(' ')};
}
export function separarCorreos(t) {
  const c = String(t ?? '').split(/[\s/,;]+/).filter(x => x.includes('@')), propio = x => /@([a-z0-9-]+\.)*itsjapon\.edu\.ec$/i.test(x);
  return {correoInstitucional: c.find(propio) || '', correoPersonal: c.find(x => !propio(x)) || ''};
}
// Prefiere el primer celular; si no hay, el primer número utilizable.
export function elegirTelefono(t) {
  const n = String(t ?? '').split(/[/,;]+/).map(x => x.replace(/[^\d]/g, '')).map(x => /^5939\d{8}$/.test(x) ? '0' + x.slice(3) : /^9\d{8}$/.test(x) ? '0' + x : x).filter(x => x.length >= 7 && x.length <= 15);
  return n.find(x => /^09\d{8}$/.test(x)) || n[0] || '';
}
// Ubica la fila de encabezados aunque haya títulos encima.
export function filaEncabezado(matriz) {
  const i = matriz.slice(0, 20).findIndex(f => f.some(c => ['cedula', 'ci', 'identificacion', 'numero de cedula'].includes(norma(c))));
  return Math.max(0, i);
}

// filas: objetos por encabezado. existentes: {cedula: ficha}. Clasifica cada fila sin escribir nada.
// opciones.periodo se aplica a las filas que no traen período.
export function validarImportacion(filas, existentes = {}, {periodo = '', exigirNivel = false, extranjeros = []} = {}) {
  const encabezados = [...new Set(filas.flatMap(f => Object.keys(f)))], columna = {};
  for (const c of CAMPOS) columna[c.id] = encabezados.find(h => [norma(c.nombre), ...c.alias].includes(norma(h)));
  const busca = (...n) => encabezados.find(h => n.includes(norma(h)));
  const completo = busca('apellidos y nombres', 'apellidos nombres'), correos = busca('emails', 'correos'), telefonos = busca('telefonos');
  const juntos = completo && !(columna.nombres && columna.apellidos);
  if (juntos) columna.nombres = columna.apellidos = completo;
  const faltan = CAMPOS.filter(c => c.obligatorio && !columna[c.id]).map(c => c.nombre);
  if (faltan.length) return {faltan, filas: []};
  const vistos = new Map(), salida = [], confirmados = new Set(extranjeros);
  let subniveles = null, archivoActual = null; // segunda fila de encabezados del reporte: I NIVEL, II NIVEL…
  for (const [i, f] of filas.entries()) {
    const fila = (f.__rowNum__ ?? i + 1) + 1, errores = [], avisos = [];
    const r = Object.fromEntries(CAMPOS.map(c => [c.id, columna[c.id] ? limpio(f[columna[c.id]]) : '']));
    if (f.__archivo !== archivoActual) { archivoActual = f.__archivo; subniveles = null; }
    const sub = Object.entries(f).map(([k, v]) => [k, norma(v).match(/^([ivx]+) nivel$/)?.[1].toUpperCase()]).filter(([, n]) => ROMANOS.includes(n));
    if (!r.cedula && sub.length) { subniveles = sub; continue; }
    if (Object.values(r).every(v => !v)) continue;
    if (subniveles) r.nivelesAprobados = subniveles.filter(([k]) => norma(f[k]) === 'si').map(([, n]) => n).join(', ') || 'Ninguno';
    r.nivel = r.nivel === NIVEL_LISTA ? r.nivel : nivelLegible(r.nivel);
    for (const k of ['horasPracticas', 'horasVinculacion']) if (r[k]) {
      const n = Number(r[k].replace(',', '.'));
      if (n >= 0 && n < 10000) r[k] = String(n); else { avisos.push('Horas no válidas, se omiten: ' + r[k]); r[k] = ''; }
    }
    if (r.modalidadTitulacion) { const m = modalidadDelReporte(r.modalidadTitulacion); if (!m) avisos.push('Modalidad de titulación no reconocida, se omite: ' + r.modalidadTitulacion); r.modalidadTitulacion = m; }
    if (juntos) Object.assign(r, separarNombre(limpio(f[completo])));
    if (correos) { const c = separarCorreos(f[correos]); r.correoInstitucional ||= c.correoInstitucional; r.correoPersonal ||= c.correoPersonal; }
    r.telefono = elegirTelefono(r.telefono || (telefonos ? f[telefonos] : ''));
    r.periodo ||= limpio(periodo);
    r.cedula = r.cedula.replace(/[\s.'-]/g, '');
    const doc = normalizarDocumento(r.cedula), confirmado = confirmados.has(doc);
    if (!/^\d{10}$/.test(doc) && (confirmado || pareceExtranjero(doc))) { r.documento = doc; r.cedula = idDocumento(doc); avisos.push('Documento extranjero'); }
    else if (/^\d{9}$/.test(r.cedula)) { r.cedula = '0' + r.cedula; avisos.push('Se restituyó el cero inicial de la cédula'); }
    if (!/^\d{10}$/.test(r.cedula)) errores.push('La cédula debe tener 10 dígitos');
    else if (!r.documento && !confirmado && !confirmados.has(r.cedula) && !cedulaValida(r.cedula)) avisos.push('El dígito verificador de la cédula no coincide');
    for (const c of CAMPOS) if (c.obligatorio && c.id !== 'cedula' && !r[c.id]) errores.push('Falta ' + c.nombre);
    for (const [k, n] of Object.entries(LARGO)) if (r[k].length > n) errores.push(CAMPOS.find(c => c.id === k).nombre + ' demasiado largo');
    for (const k of ['correoInstitucional', 'correoPersonal']) if (r[k] && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(r[k])) { avisos.push('Correo no válido, se omite: ' + r[k]); r[k] = ''; }
    if (exigirNivel && !r.nivel && !existentes[r.cedula]?.nivel) errores.push('Falta el nivel');
    let tipo = 'nuevo', original = null;
    if (r.nivel && !cuenta(r.nivel)) { tipo = 'omitido'; errores.length = avisos.length = 0; avisos.push(`No está en titulación (${r.nivel})`); }
    else if (errores.length) tipo = 'error';
    else if (vistos.has(r.cedula)) {
      tipo = 'duplicado'; original = vistos.get(r.cedula); const o = original.registro, donde = `${original.archivo ? original.archivo + ', ' : ''}fila ${original.fila}`;
      errores.push(mismaPersona(r, o) ? `Mismo estudiante, ya incluido${o.carrera === r.carrera ? '' : ` en ${o.carrera}`} (${donde})` : `Cédula repetida: también figura para ${o.apellidos} ${o.nombres}, que es quien se carga (${donde})`);
    }
    else {
      vistos.set(r.cedula, {fila, archivo: f.__archivo || '', registro: r});
      const previo = existentes[r.cedula];
      if (previo) {
        for (const k of ['cursos', 'matricula', 'ies', 'revision']) if (previo[k]) r[k] = previo[k]; // vienen de otros archivos
        for (const c of CAMPOS) if (!r[c.id]) r[c.id] = previo[c.id] || ''; // una celda vacía no borra lo registrado
        const cambian = CAMPOS.filter(c => r[c.id] !== (previo[c.id] || ''));
        tipo = cambian.length ? 'actualiza' : 'igual';
        if (cambian.length) avisos.push(cambian.length > 3 ? `Cambian ${cambian.length} datos` : 'Cambia: ' + cambian.map(c => c.nombre).join(', '));
      }
    }
    salida.push({fila, archivo: f.__archivo || '', tipo, registro: r, errores, avisos, original});
  }
  return {faltan: [], filas: salida};
}

