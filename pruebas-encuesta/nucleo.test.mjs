import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {validarRespuesta, cedulaValida, espera, VACIO} from './ayudas.mjs';
import {validarImportacion, separarNombre, filaEncabezado} from '../encuesta/validar-importacion.mjs';
import * as c from '../encuesta/cripto.mjs';
import {bloqueReglas, HUELLA_PENDIENTE} from '../encuesta/reglas.mjs';
import {unir, calcular, filtrar, evolucion} from '../encuesta/indicadores.mjs';
import {HOJAS, libro, plantilla} from '../encuesta/exportar.mjs';
import * as K from '../encuesta/catalogo.mjs';
import {fusionar, cuerpo, puedeSerExtranjero} from '../encuesta/novedades.mjs';
import {createRequire} from 'node:module';
const XLSX = createRequire(import.meta.url)('../encuesta/vendor/xlsx.full.min.js');

test('firestore.rules contiene el bloque del módulo, cerrado hasta configurarlo', () => {
  assert.ok(readFileSync(new URL('../firestore.rules', import.meta.url), 'utf8').includes(bloqueReglas(HUELLA_PENDIENTE)));
});
test('cédula: dígito verificador', () => { assert.ok(cedulaValida('1710034065')); assert.ok(!cedulaValida('1710034066')); assert.ok(!cedulaValida('171003406')); });
test('cada estado exige solo sus preguntas', () => {
  assert.ok(validarRespuesta({...VACIO, estado: 1, motivos: ['Biblioteca'], intencion: 'En 30 días'}).respuesta);
  assert.ok(validarRespuesta({...VACIO, estado: 4, motivos: ['Ningún requisito pendiente'], intencion: 'Inmediatamente'}).errores.length >= 2);
  const sat = {informacion: 5, titulacion: 4, secretaria: 3, docentes: 5, cronograma: 4, general: 5};
  assert.ok(validarRespuesta({...VACIO, estado: 9, satisfaccion: sat, nps: 0}).respuesta);
  assert.ok(!validarRespuesta({...VACIO, estado: 9, satisfaccion: {...sat, general: 6}, nps: 10}).respuesta);
  assert.ok(!validarRespuesta({...VACIO, estado: 1, motivos: ['Ningún requisito pendiente', 'Biblioteca'], intencion: 'En 30 días'}).respuesta);
  assert.equal(validarRespuesta({...VACIO, estado: 1, motivos: ['Biblioteca'], intencion: 'En 30 días', nps: 9, extra: 'x'}).respuesta.nps, undefined);
});
test('días de espera', () => {
  assert.equal(espera({estado: 4, fechaRequisitos: '2026-12-01'}, '2026-12-18').dias, 17);
  assert.equal(espera({estado: 5, fechaRequisitos: '2026-02-27', fechaNotificacion: '2026-03-02'}, '2026-12-18').dias, 3);
  assert.equal(espera({estado: 1}), null);
});
test('importación: ceros, duplicados, errores y actualización sin borrar', () => {
  const f = (a, b = 'Ana', d = 'Paz', e = 'Software', t = '') => ({'CEDULA ': a, Nombres: b, Apellidos: d, Carrera: e, 'Teléfono': t});
  const previo = {'1710034065': {cedula: '1710034065', nombres: 'Ana', apellidos: 'Paz', carrera: 'Redes', telefono: '0991234567'}};
  const r = validarImportacion([f('102030405'), f('1710034065'), f('1710034065'), f('12'), f('0102030406', ''), f('', '', '', '')], previo).filas;
  assert.deepEqual(r.map(x => x.tipo), ['nuevo', 'actualiza', 'duplicado', 'error', 'error']);
  assert.equal(r[0].registro.cedula, '0102030405'); assert.equal(r[1].registro.telefono, '0991234567');
  assert.deepEqual(validarImportacion([{Nombre: 'a'}]).faltan, ['Cédula', 'Apellidos', 'Carrera']);
});
test('criptografía: solo la clave correcta abre los sobres', async () => {
  const k = c.generarClave(); assert.ok(c.claveConFormato(k)); assert.ok(c.claveConFormato(k.toLowerCase().replaceAll('-', ' ')));
  const par = await c.crearPar(), otro = await c.crearPar(), s = await c.cifrarSobre(par.publica, {a: 'ñ'});
  assert.ok(!JSON.stringify(s).includes('ñ')); assert.deepEqual(await c.abrirSobre(par.privada, s), {a: 'ñ'});
  await assert.rejects(c.abrirSobre(otro.privada, s));
  await assert.rejects(c.abrirConClave(c.generarClave(), await c.cifrarConClave(k, 1)));
});
const P = (cedula, carrera) => ({cedula, nombres: 'N' + cedula, apellidos: 'A', carrera, periodo: '', sede: 'Quito'});
const D = {perfiles: {a: P('a', 'X'), b: P('b', 'X'), c: P('c', 'Y'), d: P('d', 'Y')},
  respuestas: {1: {cedula: 'a', estado: 1, fecha: 1, motivos: ['Biblioteca'], modalidad: 'Ensayo académico', intencion: 'Inmediatamente'}, 2: {cedula: 'a', estado: 9, fecha: 2, modalidad: 'Ensayo académico', satisfaccion: {general: 5}, nps: 10},
    3: {cedula: 'b', estado: 4, fecha: 2, fechaRequisitos: '2026-12-01', motivos: ['Biblioteca', 'Falta de tiempo'], modalidad: 'Examen complexivo', intencion: 'Actualmente no puedo continuar'}, 4: {cedula: 'c', estado: 8, fecha: 2, fechaIncorporacion: '2026-12-08', satisfaccion: {general: 2}, nps: 3, modalidad: 'Examen complexivo'}},
  seguimiento: {a: {recuperacion: 9, hitos: {5: Date.UTC(2026, 9, 5), 9: Date.UTC(2026, 10, 5)}}, c: {recuperacion: 9, estadoTitulacion: 9, estadoFecha: 3, hitos: {9: Date.UTC(2026, 11, 5)}}}};
test('indicadores con valores calculados a mano', () => {
  const l = unir(D, '2026-12-18'), k = calcular(l);
  assert.deepEqual([k.total, k.respondidas, k.graduados, k.noGraduados, k.sinInformacion, k.requisitos, k.esperaDefensa, k.interesados, k.satisfaccion, k.nps], [4, 3, 2, 1, 1, 1, 1, 0, 3.5, 0]);
  assert.deepEqual(k.esperas, [['Espera de fecha de defensa', 17, 1]]);
  assert.equal(filtrar(l, {requisito: 'Biblioteca'}).length, 1); assert.equal(filtrar(l, {dias: '18'}).length, 0); assert.equal(filtrar(l, {estado: 'sin'}).length, 1); assert.equal(filtrar(l, {texto: 'nC'}).length, 1);
  assert.deepEqual(evolucion(l, '2026-12-18').slice(-3).map(x => [x.contactados, x.graduados]), [[1, 0], [1, 1], [2, 2]]);
});
test('tipo de titulación y carpeta registrados por administración', () => {
  assert.equal(validarRespuesta({...VACIO, estado: 1, modalidad: 'Artículo académico', motivos: ['Biblioteca'], intencion: 'En 30 días'}).respuesta.modalidad, 'Artículo científico');
  const datos = {perfiles: {b: P('b', 'X'), d: P('d', 'Y')}, respuestas: {1: {cedula: 'b', estado: 1, fecha: 1, modalidad: 'Examen complexivo', motivos: ['No completé mi carpeta de graduación', 'Biblioteca']}},
    seguimiento: {b: {modalidad: 'Artículo científico', carpeta: '2026-12-19'}}};
  const l = unir(datos, '2026-12-19'), b = l.find(e => e.cedula === 'b');
  assert.equal(b.modalidad, 'Artículo científico'); assert.deepEqual(b.motivos, ['Biblioteca']);
  assert.deepEqual(filtrar(l, {carpeta: 'si'}).map(e => e.cedula), ['b']); assert.deepEqual(filtrar(l, {carpeta: 'no'}).map(e => e.cedula), ['d']);
  assert.equal(new Map(calcular(l).modalidades).get('Artículo científico'), 1);
});
test('prácticas de 240 h y vinculación de 96 h', () => {
  const f = (id, p, v) => ({Cédula: id, Nombres: 'A', Apellidos: 'B', Carrera: 'X', 'VINCULACIÓN HORAS MALLA': '96', 'HORAS  VINCULACIÓN': v, 'HORAS PASANTIAS MALLA': '240', 'HORAS PASANTIAS': p});
  const r = validarImportacion([f('0102030400', '240', '90'), f('0102030401', '0', '96'), f('0102030402', '', 'x')]).filas.map(x => x.registro);
  assert.deepEqual(r.map(x => [x.horasPracticas, x.horasVinculacion]), [['240', '90'], ['0', '96'], ['', '']]);
  const l = unir({perfiles: Object.fromEntries(r.map(x => [x.cedula, x])), respuestas: {1: {cedula: '0102030400', estado: 1, fecha: 1, motivos: ['Prácticas preprofesionales', 'Vinculación con la sociedad']}}, seguimiento: {}});
  const e = c => l.find(x => x.cedula === c);
  assert.deepEqual(e('0102030400').motivos, ['Vinculación con la sociedad']); assert.ok(e('0102030400').practicas.completa && !e('0102030400').vinculacion.completa);
  assert.ok(e('0102030401').vinculacion.completa && !e('0102030401').practicas.completa); assert.equal(e('0102030402').practicas, null);
  assert.deepEqual(filtrar(l, {practicas: 'si'}).map(x => x.cedula), ['0102030400']); assert.equal(filtrar(l, {vinculacion: 'no'}).length, 2);
});
test('novedades de cédula: detección, estado y corrección', () => {
  const f = (id, a, n, c = 'X', nivel = '4TO NIVEL') => ({Cédula: id, Apellidos: a, Nombres: n, Carrera: c, Nivel: nivel});
  const filas = x => validarImportacion(x).filas;
  const uno = filas([f('5289496', 'SOTO', 'MIGUEL'), f('1710034065', 'ARIAS', 'SAMANTA'), f('1710034065', 'Arias', 'Samanta', 'Y'), f('1710034065', 'PAZ', 'ANA'), f('1710034066', 'LEON', 'EVA'), f('12', 'OTRO', 'NIVEL', 'X', '1ER NIVEL'), f('1710034065A', 'ROE', 'JAN')]);
  assert.match(uno[2].errores[0], /Mismo estudiante, ya incluido en X/); assert.match(uno[3].errores[0], /también figura para ARIAS SAMANTA/);
  const a = fusionar([], uno, '2026-12-19');
  assert.deepEqual(a.lista.map(x => x.apellidos), ['SOTO', 'PAZ', 'LEON', 'ROE']); assert.match(a.lista[0].motivo, /7 dígitos/); assert.equal(a.nuevas, 4);
  const rep = a.lista.map((x, i) => i ? x : {...x, estado: 'reportada'});
  assert.ok(!fusionar(rep, uno, '2026-12-20').cambios);
  const b = fusionar(rep, filas([f('0102030400', 'SOTO', 'MIGUEL')]), '2026-12-20');
  assert.deepEqual(b.lista.map(x => x.estado), ['corregida', 'pendiente', 'pendiente', 'pendiente']);
  assert.ok(cuerpo([a.lista[0]], 'Ana').startsWith('Hola, Ana:') && cuerpo(a.lista).includes('4 cédulas'));
});
test('documentos extranjeros', () => {
  const f = (id, a) => ({Cédula: id, Apellidos: a, Nombres: 'N', Carrera: 'X', Nivel: '4'});
  const ids = new Set(Array.from({length: 2000}, (_, i) => K.idDocumento('AB' + (100000 + i)))); assert.ok(ids.size >= 1999);
  assert.match(K.idDocumento('ab-123 456'), /^99\d{8}$/); assert.equal(K.idDocumento('ab-123 456'), K.idDocumento('AB123456')); assert.ok(!cedulaValida(K.idDocumento('AB123456')));
  const datos = [f('ab-123456', 'ROE'), f('5289496', 'SOTO'), f('1012345678', 'DIAZ'), f('S/N', 'NADIE')];
  const a = validarImportacion(datos).filas; assert.deepEqual(a.map(x => x.tipo), ['nuevo', 'error', 'nuevo', 'error']); assert.equal(a[0].registro.documento, 'AB123456');
  assert.deepEqual(fusionar([], a, 'd').lista.map(x => [x.apellidos, puedeSerExtranjero(x)]), [['SOTO', true], ['DIAZ', true], ['NADIE', false]]);
  const b = validarImportacion(datos, {}, {extranjeros: ['5289496', '1012345678']}).filas;
  assert.deepEqual(b.map(x => [x.tipo, x.registro.cedula]), [['nuevo', K.idDocumento('AB123456')], ['nuevo', K.idDocumento('5289496')], ['nuevo', '1012345678'], ['error', 'S/N']]);
  assert.deepEqual(fusionar([], b, 'd').lista.map(x => x.apellidos), ['NADIE']);
  const l = unir({perfiles: {[b[1].registro.cedula]: b[1].registro}, respuestas: {}, seguimiento: {}}); assert.equal(l[0].documento, '5289496'); assert.equal(filtrar(l, {texto: '5289496'}).length, 1);
  assert.ok(validarRespuesta({...VACIO, cedula: b[1].registro.cedula, estado: 1, motivos: ['Biblioteca'], intencion: 'En 30 días'}).respuesta);
});
test('listos para titularse, por requisito y por carrera', () => {
  const p = (c, car, n, h, v) => ({...P(c, car), nivelesAprobados: n, horasPracticas: h, horasVinculacion: v}), T = 'I, II, III, IV';
  const l = unir({perfiles: {a: p('a', 'X', T, '240', '96'), b: p('b', 'X', T, '250', '0'), c: p('c', 'Y', 'I, III', '100', '160'), d: P('d', 'Y')}, respuestas: {}, seguimiento: {a: {carpeta: '2026-12-01'}, b: {carpeta: '2026-12-01'}}}), k = calcular(l);
  assert.equal(k.listos, 1); assert.deepEqual(k.cumplidos, [1, 1, 0, 1, 1]); assert.deepEqual(k.faltaSolo, [['niveles', 0], ['practicas', 0], ['vinculacion', 1], ['carpeta', 0]]);
  assert.deepEqual(k.req.practicas, {completo: 2, proceso: 1, cero: 0, sin: 1}); assert.deepEqual(k.req.niveles, {completo: 2, proceso: 1, cero: 0, sin: 1});
  const x = k.porCarrera.find(c => c.carrera === 'X'); assert.deepEqual([x.total, x.listos, x.vinculacion.completo, x.vinculacion.cero], [2, 1, 1, 1]);
  const f = q => filtrar(l, q).map(e => e.cedula).join(''); assert.deepEqual([f({listo: 'si'}), f({falta: 'vinculacion'}), f({practicas: 'proceso'}), f({vinculacion: 'no'}), f({modalidad: 'sin'}), f({respondio: 'si'})], ['a', 'b', 'c', 'bd', 'abcd', '']);
});
test('exportación: todas las hojas y ceros iniciales', () => {
  const d = D;
  const wb = XLSX.read(XLSX.write(libro(XLSX, Object.keys(HOJAS), {lista: unir(d), respuestas: d.respuestas, historial: []}), {type: 'buffer', bookType: 'xlsx'}));
  assert.equal(wb.SheetNames.length, Object.keys(HOJAS).length);
  assert.equal(XLSX.utils.sheet_to_json(wb.Sheets['Respuestas completas']).length, 4);
  const l = libro(XLSX, ['base'], {lista: unir({perfiles: {z: P('0102030405', 'X')}, respuestas: {}, seguimiento: {}})});
  assert.equal(l.Sheets['Base de estudiantes'].A2.v, '0102030405'); assert.equal(l.Sheets['Base de estudiantes'].A2.t, 's');
  assert.ok(plantilla(XLSX).Sheets.Estudiantes.A2.z === '@');
});
test('importación del reporte «Alumnos que culminaron malla»', () => {
  assert.deepEqual(separarNombre('CABASCANDO DE LA CRUZ BRYAN ALEXANDER'), {apellidos: 'CABASCANDO DE LA CRUZ', nombres: 'BRYAN ALEXANDER'});
  assert.deepEqual(separarNombre('CARGUA SANTO IBETH DE LOS ANGELES'), {apellidos: 'CARGUA SANTO', nombres: 'IBETH DE LOS ANGELES'});
  assert.deepEqual(separarNombre('DUQUE ALDANA KIRA'), {apellidos: 'DUQUE ALDANA', nombres: 'KIRA'});
  assert.equal(filaEncabezado([['REPORTE'], [], ['N°', 'IDENTIFICACION']]), 2);
  const r = validarImportacion([{'APELLIDOS Y NOMBRES': '', IDENTIFICACION: '', CARRERA: '', SEDE: '', EMAILS: '', TELEFONOS: ''},
    {'APELLIDOS Y NOMBRES': 'PAZ RUIZ ANA EVA', IDENTIFICACION: '0102030400', CARRERA: 'ADMINISTRACION', SEDE: 'QUITO', EMAILS: 'a@gmail.com  /  ap@itsjapon.edu.ec', TELEFONOS: '022032984  /  +593991234567'}], {}, {periodo: '2026-2'}).filas;
  assert.equal(r.length, 1);
  assert.deepEqual(r[0].registro, {cedula: '0102030400', nombres: 'ANA EVA', apellidos: 'PAZ RUIZ', carrera: 'ADMINISTRACION', periodo: '2026-2', sede: 'QUITO', correoInstitucional: 'ap@itsjapon.edu.ec', correoPersonal: 'a@gmail.com', telefono: '0991234567', nivel: '', nivelesAprobados: '', modalidadTitulacion: '', horasPracticas: '', horasVinculacion: ''});
});
test('importación: nivel, niveles aprobados y modalidad del reporte', () => {
  const f = (id, n, a, b, m = '') => ({'APELLIDOS Y NOMBRES': id && 'PAZ RUIZ ANA EVA', IDENTIFICACION: id, CARRERA: id && 'X', MODALIDAD: id && 'PRESENCIAL', 'NIVEL INSCRIPCION': n, 'NIVELES DE ESTUDIO': a, __EMPTY: b, 'MODALIDAD DE TITULACIÓN': m});
  const r = validarImportacion([f('', '', 'I NIVEL', 'II NIVEL'), f('0102030400', '4TO NIVEL', 'SI', 'SI', 'ARTICULOS CIENTIFICOS'), f('1710034065', '1ER NIVEL', 'NO', 'NO', 'ENSAYOS O ARTICULOS ACADEMICOS')]).filas.map(x => x.registro);
  assert.deepEqual(r.map(x => [x.nivel, x.nivelesAprobados, x.modalidadTitulacion]), [['Nivel 4', 'I, II', 'Artículo científico'], ['Nivel 1', 'Ninguno', 'Ensayo académico']]);
  const t = validarImportacion([f('0102030400', '4TO NIVEL', '', ''), f('1710034065', '1ER NIVEL', '', ''), f('0102030401', '', '', '')]).filas.map(x => x.tipo);
  assert.deepEqual(t, ['nuevo', 'omitido', 'nuevo']);
});
