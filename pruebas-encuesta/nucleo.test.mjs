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
import {clasificarCurso, esMatriz, leerMatriz, sumar} from '../encuesta/matriz.mjs';
import {tipoArchivo, leerMatriculas, matriculasDe, leerIes, leerDocentes} from '../encuesta/archivos.mjs';
import {leerObservacion, leerMatrizTitulacion, revisionesDe, porAgregarDe} from '../encuesta/titulacion.mjs';
import {ASUNTO_SEGUIMIENTO, correoSeguimiento, loQueFalta, textoPendientes, componer, consta, difiere, textoProceso, enTexto, enHtml} from '../encuesta/mensaje.mjs';
import {EXPEDIENTE, carreraLegible} from '../encuesta/catalogo.mjs';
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
  const p = (c, car, n, h, v) => ({...P(c, car), nivelesAprobados: n, horasPracticas: h, horasVinculacion: v}), T = 'I, II, III, IV', ok = {e: 'aprobado', f: '2026-01-01'}, C = {b1: ok, coaching: ok, liderazgo: ok, oratoria: ok};
  const l = unir({perfiles: {a: {...p('a', 'X', T, '240', '96'), cursos: C}, b: {...p('b', 'X', T, '250', '0'), cursos: C}, c: p('c', 'Y', 'I, III', '100', '160'), d: P('d', 'Y')}, respuestas: {}, seguimiento: {a: {carpeta: '2026-12-01'}, b: {carpeta: '2026-12-01'}}}), k = calcular(l);
  assert.equal(k.listos, 1); assert.deepEqual(k.cumplidos, [1, 1, 0, 0, 0, 1, 1]); assert.deepEqual(k.faltaSolo, [['niveles', 0], ['practicas', 0], ['vinculacion', 1], ['ingles', 0], ['ejes', 0], ['carpeta', 0]]);
  assert.deepEqual(k.req.practicas, {completo: 2, proceso: 1, cero: 0, sin: 1}); assert.deepEqual(k.req.niveles, {completo: 2, proceso: 1, cero: 0, sin: 1});
  const x = k.porCarrera.find(c => c.carrera === 'X'); assert.deepEqual([x.total, x.listos, x.vinculacion.completo, x.vinculacion.cero], [2, 1, 1, 1]);
  const f = q => filtrar(l, q).map(e => e.cedula).join(''); assert.deepEqual([f({listo: 'si'}), f({falta: 'vinculacion'}), f({practicas: 'proceso'}), f({vinculacion: 'no'}), f({modalidad: 'sin'}), f({respondio: 'si'})], ['a', 'b', 'c', 'bd', 'abcd', '']);
});
test('matriz de cursos: clasificación, lectura y suma', () => {
  const q = {'INTENSIVO NIVEL B1 DEL IDIOMA INGLÉS': 'b1', 'NIVEL A2.2 VIRTUAL': 'a22', 'NIVEL DEL IDIOMA INGLÉS A2.1 VIRTUAL': 'a21', 'NIVEL A1 DEL IDIOMA FRANCÉS': '', 'COACHING ONTOLÓGICO CONVALIDACIÓN 26-1': 'coaching', 'NEURO LIDERAZGO PERIODO INTENSIVO 26-1': 'liderazgo', 'NEUROORATORIA': 'oratoria', 'PRACTICA LABORAL I Y II': 'practica', 'EXAMEN COMPLEXIVO MARKETING  2026-1': 'complexivo', 'EXÁMENES DE UBICACIÓN PARA PRIMER SEMESTRE': '', 'NIVELACIÓN MODALIDAD PRESENCIAL - 26-1': '', 'DEPORTES: FUTBOL': '', 'TUTORIA DE ARRASTRE INGLES B1': ''};
  for (const [n, k] of Object.entries(q)) assert.equal(clasificarCurso(n), k, n);
  const f = (id, curso, estado, ini, ret = 'NO') => ({CURSO: curso, 'FECHA INICIO': ini, IDENTIFICACION: id, RETIRADO: ret, 'ESTADO DE MATRICULA': estado});
  const filas = [f('102030400', 'NIVEL B1 VIRTUAL', 'REPROBADO', '1/03/2026'), f('0102030400', 'NIVEL B1 VIRTUAL', 'APROBADO', '1/02/2026'), f('0102030400', 'COACHING', 'EN CURSO', '2/02/2026', 'SI'), f('AB123456', 'NIVEL A2.2 VIRTUAL', 'APROBADO', '1/02/2026'), f('AB123456', 'PROYECTO EXPERIMENTAL X', 'EN CURSO', '1/08/2026'), f('9', 'NIVEL B1 VIRTUAL', 'APROBADO', '1/02/2026'), f('', 'X', '', '')];
  assert.ok(esMatriz(filas) && !esMatriz([{Cédula: '1'}]));
  const ext = K.idDocumento('AB123456'), m = leerMatriz(filas, {'0102030400': {}, [ext]: {}});
  assert.deepEqual(m.por['0102030400'], {b1: {e: 'aprobado', f: '2026-02-01'}, coaching: {e: 'reprobado', f: '2026-02-02'}}); assert.equal(Object.keys(m.por).length, 2); assert.equal(m.personas, 4);
  assert.equal(sumar({b1: {e: 'aprobado', f: '2025-01-01'}}, {b1: {e: 'reprobado', f: '2026-01-01'}}).b1.e, 'aprobado'); assert.equal(sumar({b1: {e: 'curso', f: '2025-01-01'}}, {b1: {e: 'reprobado', f: '2025-01-01'}}).b1.e, 'reprobado');
  const l = unir({perfiles: {x: {...P('x', 'X'), cursos: m.por['0102030400']}, y: {...P('y', 'X'), cursos: m.por[ext], modalidadTitulacion: 'Examen complexivo'}, z: P('z', 'X')}, respuestas: {1: {cedula: 'x', estado: 1, fecha: 1, motivos: ['Inglés o segunda lengua', 'Ejes transversales']}}, seguimiento: {}}), e = c => l.find(x => x.cedula === c);
  assert.deepEqual([e('x').req.ingles, e('x').req.ejes, e('y').req.ingles, e('y').ingles.nivel, e('z').req.ingles], ['completo', 'cero', 'proceso', 'A2.2', 'sin']); assert.deepEqual(e('x').motivos, ['Ejes transversales']);
  assert.equal(e('y').modalidad, 'Proyecto experimental');
  const v = validarImportacion([{Cédula: '0102030400', Nombres: 'A', Apellidos: 'B', Carrera: 'C'}], {'0102030400': {cedula: '0102030400', cursos: {b1: 1}}}).filas[0]; assert.deepEqual(v.registro.cursos, {b1: 1});
});
test('reportes académicos: tipo, matrícula, IES y docentes', () => {
  const m = (id, nivel, x = {}) => ({APELLIDOS: 'PAZ', NOMBRES: 'ANA', 'IDENTIFICACIÓN': id, CARRERA: 'X', NIVEL: nivel, SECCION: 'MATUTINA', 'COORDINACIÓN': 'COORDINACION QUITO - NORTE', PARALELO: 'A', 'TIPO MATRICULA': 'ORDINARIA', FORMALIZADO: 'SI', RETIRADO: 'NO', 'SALDO ': '0', 'SALDO _1': '0', 'CALLE PRINCIPAL': 'SECRETA', ETNIA: 'SECRETA', ...x});
  const f = [m('102030400', '4TO NIVEL', {'SALDO _1': '114,50'}), m('1710034065', '3ER NIVEL'), m('1710034065', '4TO NIVEL'), m('', '4TO NIVEL'), {...m('', ''), APELLIDOS: '', NOMBRES: ''}];
  const ies = [{NIVEL_ACADEMICO: '4TO NIVEL', NUM_MATERIAS_SEGUNDA_MATRICULA: '2', NUM_MATERIAS_TERCERA_MATRICULA: '0', IDENTIFICACION: '0102030400', ESTADO: 'APROBADO'}], doc = [{PRIMER_APELLIDO: 'LEON', SEGUNDO_APELLIDO: 'PAZ', NOMBRES: 'EVA', EMAIL_INSTITUCIONAL: 'E@X.EC', UNIDAD_ACADEMICA: 'Q', CARRERA: 'X', DIRECCION: 'SECRETA'}];
  assert.deepEqual([f, ies, doc, [{Cédula: '1'}]].map(tipoArchivo), ['matricula', 'ies', 'docentes', 'estudiantes']);
  const l = leerMatriculas(f, '2026-1'), d = matriculasDe(l, {'0102030400': {}, '1710034065': {}}); assert.equal(l.length, 4); assert.ok(!JSON.stringify([l, leerDocentes(doc)]).includes('SECRETA'));
  assert.deepEqual(d['0102030400'], {periodo: '2026-1', nivel: 'Nivel 4', seccion: 'MATUTINA', coordinacion: 'QUITO - NORTE', paralelo: 'A', saldo: true, retirado: false}); assert.equal(d['1710034065'].nivel, 'Nivel 4');
  assert.deepEqual(matriculasDe(l, {'0102030400': {matricula: {periodo: '2026-2'}}}), {}); assert.deepEqual(leerIes(ies, {'0102030400': {}})['0102030400'], {segunda: 2, tercera: 0, estado: 'APROBADO'});
  assert.equal(validarImportacion(l.map(x => x.fila), {}, {exigirNivel: true}).filas.filter(x => x.tipo === 'nuevo').length, 2);
  const e = (c, x) => ({...P(c, 'X'), ...x}), u = unir({perfiles: {a: e('a', {matricula: d['0102030400']}), b: e('b', {matricula: {...d['0102030400'], nivel: 'Nivel 3', saldo: false}}), c: e('c', {nivelesAprobados: 'I, IV'}), d: e('d', {nivelesAprobados: 'I, II'}), g: e('g', {matricula: {...d['0102030400'], periodo: '2025-2'}})}, respuestas: {}, seguimiento: {}});
  assert.deepEqual(Object.fromEntries(u.map(x => [x.cedula, x.situacion])), {a: 'cuarto', b: 'otro', c: 'termino', d: 'fuera', g: 'fuera'}); assert.deepEqual(filtrar(u, {situacion: 'cuarto', saldo: 'si'}).map(x => x.cedula), ['a']);
  assert.equal(unir({perfiles: {a: e('a', {})}, respuestas: {}, seguimiento: {}})[0].situacion, 'sin');
});
test('matriz manual de titulación: documentos, montos, temas por nombre', () => {
  const o = leerObservacion('DEUDA 633,50. REPROBADAS: CULTURA FÍSICA, INGLÉS A2.2. FALTA: CERTIFICADO IIDOMAS, PRACTICAS PP PP CERTIFICADO NO ADEUDAR CERTIFICADO EJES TRNASVERSALES, DONCACION DEL LIBRO');
  assert.deepEqual([o.faltan, o.materias, o.deuda], [['practicas', 'ejes', 'adeudar', 'idiomas', 'libro'], true, true]); assert.ok(!/633|50/.test(o.nota));
  const l = t => { const x = leerObservacion(t); return [x.faltan.join(), x.materias, x.deuda]; };
  assert.deepEqual(l('FALTA: CERTIFICADO IDIOMAS, CERTIFICADO NO ADEUDAR'), ['adeudar,idiomas', false, false]); assert.deepEqual(l('REPROBADA: PRACTICAS LABORALES II'), ['', true, false]); assert.deepEqual(l('FALTA: PRACTICAS PP DE SERVICIO COMUNITARIAS'), ['vinculacion', false, false]);
  const b = {'APELLIDOS Y NOMBRES:': 'PAZ LEON ANA', CURSO: 'X', IDENTIFICACION: '102030400'};
  const m = leerMatrizTitulacion([{nombre: 'ANTERIOR', filas: [b]}, {nombre: 'TEMAS', filas: [{'APELLIDOS Y NOMBRES:': 'Ana Paz León', TUTOR: 'T', 'Temáticas propuestas': 'Z'}]}, {nombre: 'EXP 2026-1', filas: [{...b, 'OBSERVACIONES ': 'FALTA: CERTIFICADO IDIOMAS'}, {...b, IDENTIFICACION: '1710034065', 'OBSERVACIONES ': 'FALTA'}]}]);
  assert.equal(tipoArchivo(m), 'titulacion'); assert.equal(m.periodo, '2026-1'); assert.equal(leerMatrizTitulacion([{nombre: 'a', filas: [b]}]), null);
  const {por} = revisionesDe(m, {'0102030400': {apellidos: 'PAZ LEON', nombres: 'ANA'}}); assert.deepEqual([Object.keys(por), por['0102030400'].tutor, por['0102030400'].faltan], [['0102030400'], 'T', ['idiomas']]);
  const u = unir({perfiles: {a: {...P('a', 'X'), revision: por['0102030400'], cursos: {b1: {e: 'aprobado', f: '2026-01-01'}}}, b: P('b', 'X')}, respuestas: {}, seguimiento: {}});
  for (const f of ['revisado', 'uno', 'tramite', 'idiomas']) assert.deepEqual(filtrar(u, {documento: f}).map(x => x.cedula), ['a']); assert.equal(filtrar(u, {documento: 'libro'}).length, 0); assert.equal(calcular(u).docs.tramite, 1);
});
test('correo personalizado: solo lo que consta, sin montos ni huecos', () => {
  const e = x => unir({perfiles: {a: {...P('a', 'X'), ...x}}, respuestas: {}, seguimiento: {}})[0], ap = {e: 'aprobado', f: '2026-01-01'};
  assert.deepEqual(loQueFalta(e({})), []); assert.match(textoPendientes([]), /confirmar qué requisitos/);
  assert.deepEqual(loQueFalta(e({horasPracticas: '120', cursos: {a1: ap, coaching: ap}, nivelesAprobados: 'I, II, III'})), ['Malla curricular: nivel IV', 'Prácticas preprofesionales (120 de 240 horas)', 'Inglés B1 (aprobado hasta A1)', 'Ejes transversales: Neuroliderazgo y Neurooratoria']);
  assert.deepEqual(loQueFalta(e({horasPracticas: '240', cursos: {b1: ap}, revision: {faltan: ['practicas', 'idiomas', 'adeudar', 'ejes'], materias: false, deuda: true, nota: 'DEUDA'}})), ['Certificado de prácticas preprofesionales', 'Certificado de idiomas', 'Certificado de ejes transversales', 'Certificado de no adeudar']);
  const t = '{nombre}\nCarrera: {carrera}\n\nHola {yo} $& {otro}'; assert.equal(componer(t, {nombre: 'Ana', carrera: 'X', yo: '$1'}), 'Ana\nCarrera: X\n\nHola $1 $& {otro}'); assert.equal(componer(t, {nombre: '', carrera: '', yo: 'Z'}), 'Hola Z $& {otro}');
  assert.deepEqual(['EDUCACION INICIAL', 'TECNOLOGIA SUPERIOR EN CONTABILIDAD', 'MECÁNICA AUTOMOTRIZ'].map(carreraLegible), ['Educación Inicial', 'Tecnología Superior en Contabilidad', 'Mecánica Automotriz']);
});
test('correo: proceso de cada estudiante y texto destacado', () => {
  const e = (k, m) => unir({perfiles: {a: {...P('a', 'X'), modalidadTitulacion: m || '', cursos: k ? {proyecto: {e: k, f: '2026-01-01'}} : {}}}, respuestas: {}, seguimiento: {}})[0];
  assert.deepEqual(loQueFalta(e('curso')), ['Aprobar su titulación: Proyecto experimental (en curso)']); assert.deepEqual(loQueFalta(e('aprobado')), []);
  assert.match(textoProceso(e('aprobado')), /es Proyecto experimental, que consta aprobado/); assert.match(textoProceso(e('', 'Ensayo académico')), /^No nos consta/); assert.match(textoProceso(null), /^Los procesos activos/);
  assert.equal(enTexto('a **sí, é** b'), 'a SÍ, É b'); const x = enHtml('**<b>** https://x.y/z\nq'); assert.ok(x.includes('<b><u>&lt;b&gt;</u></b> <a href="https://x.y/z">') && x.includes('<br>q'));
});
test('encuesta de requisitos: valida, deduce y compara con los registros', () => {
  const todos = v => Object.fromEntries(Object.keys(EXPEDIENTE).map(k => [k, v])), x = {cedula: '1710034065', consentimiento: '2026-12', modalidad: 'Examen complexivo', requisitos: todos('cumplido'), observaciones: ' a ', satisfaccion: 1};
  const r = validarRespuesta(x).respuesta; assert.deepEqual([r.estado, r.motivos, r.observaciones, r.satisfaccion], [11, ['Ningún requisito pendiente'], 'a', undefined]);
  const v = validarRespuesta({...x, requisitos: {...todos('cumplido'), convalidacion: 'na', libro: 'pendiente', ingles: 'proceso'}}).respuesta; assert.deepEqual([v.estado, v.motivos], [1, ['Inglés o segunda lengua', 'Biblioteca']]);
  for (const mal of [{requisitos: {...todos('cumplido'), libro: 'na'}}, {requisitos: {}}, {modalidad: 'Ensayo académico'}, {modalidad: 'Todavía no he seleccionado una modalidad'}, {consentimiento: ''}]) assert.equal(validarRespuesta({...x, ...mal}).respuesta, null);
  assert.equal(validarRespuesta({cedula: x.cedula, estado: 11, consentimiento: 'a'}).respuesta, null);
  const u = unir({perfiles: {a: {...P('a', 'X'), horasPracticas: '100', horasVinculacion: '96', revision: {faltan: ['adeudar']}}}, respuestas: {1: {...r, cedula: 'a', fecha: 1}}, seguimiento: {}});
  assert.deepEqual(Object.keys(EXPEDIENTE).filter(k => difiere(u[0], k)), ['practicas', 'adeudar']); assert.equal(consta(u[0], 'vinculacion'), 'cumplido');
  assert.equal(filtrar(u, {difiere: 'si'}).length, 1); assert.equal(filtrar(u, {difiere: 'libro'}).length, 0); assert.equal(calcular(u).difieren, 1);
});
test('matriz manual: agrega a quien falta con la carrera ya usada', () => {
  const b = {'APELLIDOS Y NOMBRES:': 'PAZ LEON ANA', CURSO: 'X', 'OBSERVACIONES ': 'FALTA', SEDE: 'QUITO', CARRERA: 'TECNOLOGÍA SUPERIOR EN GESTIÓN', 'EMAIL INSTITUCIONAL': 'a@itsjapon.edu.ec', 'TELF. MOVIL': '0990000000'};
  const m = leerMatrizTitulacion([{nombre: 'E 2026-1', filas: [{...b, IDENTIFICACION: '102030400'}, {...b, IDENTIFICACION: '1710034065'}, {...b, IDENTIFICACION: '1710034065'}]}]), f = porAgregarDe(m, {'0102030400': {carrera: 'GESTION'}});
  assert.equal(f.length, 1); const v = validarImportacion(f, {}, {exigirNivel: true}).filas[0];
  assert.deepEqual([v.tipo, v.registro.nivel, v.registro.carrera, v.registro.apellidos, v.registro.nombres, v.registro.periodo], ['nuevo', 'En titulación', 'GESTION', 'PAZ LEON', 'ANA', '2026-1']);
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


test('encuesta 23: graduados, cinco aspectos, sin modalidades genéricas; preserva datos históricos', async () => {
  const base = {versionEncuesta: 23, cedula: '0102030405', consentimiento: '2026-12', graduadoDeclarado: true, modalidad: 'Ensayo académico', tituloEstado: 'incorporado', satisfaccion: Object.fromEntries(Object.keys(K.ASPECTOS_ACTUALES).map(k => [k, 5])), nps: 0};
  const r = K.validarRespuesta(base).respuesta;
  assert.equal(r.estado, 9); assert.equal(Object.keys(r.satisfaccion).length, 5); assert.equal(r.nps, 0);
  assert.deepEqual(K.validarRespuesta(r).respuesta, r);
  for (const modalidad of ['Otra modalidad', 'Participación en congresos', K.SIN_MODALIDAD]) assert.equal(K.validarRespuesta({...base, modalidad}).respuesta, null);
  assert.equal(K.validarRespuesta({...base, satisfaccion: {general: 4}}).respuesta, null);
  assert.equal(K.validarRespuesta({...base, tituloEstado: ''}).respuesta, null);
  const par = await c.crearPar(), sobre = await c.cifrarSobre(par.publica, r);
  assert.deepEqual(await c.abrirSobre(par.privada, sobre), r);
  assert.ok(sobre.datos.length < 20000);
});

test('encuesta 23: requisitos, modalidad, trámite y validaciones por rama', () => {
  const base = {versionEncuesta: 23, cedula: '0102030405', consentimiento: '2026-12', graduadoDeclarado: false, modalidad: 'Proyecto experimental', intencion: 'En 30 días', necesitaAyuda: false};
  const requisitos = Object.fromEntries(Object.keys(K.REQUISITOS_ACTUALES).map(k => [k, k === 'medico' || k === 'convalidacion' ? 'na' : 'cumplido']));
  const validar = x => K.validarRespuesta({...base, ...x}, '2026-12-21').respuesta;
  const r = validar({impedimento: 'ambos', requisitos: {...requisitos, ingles: 'pendiente'}, etapaModalidad: 'anillado'});
  assert.equal(r.estado, 1); assert.deepEqual(r.motivos, ['Inglés o segunda lengua', 'Requisito de titulación pendiente']); assert.equal(r.etapaModalidad, 'anillado');
  assert.deepEqual(K.validarRespuesta(r).respuesta, r);
  assert.equal(validar({impedimento: 'ambos', requisitos, etapaModalidad: 'anillado'}), null);
  assert.equal(validar({impedimento: 'titulacion', etapaModalidad: 'publicacion'}), null);
  assert.equal(validar({impedimento: 'titulacion', modalidad: 'Ensayo académico', etapaModalidad: 'inicio'}), null);
  assert.equal(validar({impedimento: 'titulacion', etapaModalidad: 'aprobado'}), null);
  const t = validar({impedimento: 'tramites', tramitePendiente: 'firma', esperaDesde: '2026-12-01', recibioComunicacion: false});
  assert.equal(t.estado, 6); assert.deepEqual(K.espera(t, '2026-12-21'), {proceso: K.TRAMITES.firma, dias: 20});
  assert.equal(validar({impedimento: 'tramites', tramitePendiente: 'firma', esperaDesde: '2026-12-22', recibioComunicacion: false}), null);
  assert.equal(validar({impedimento: 'tramites', tramitePendiente: 'otro', recibioComunicacion: true}), null);
});

test('encuesta 23: panel, filtros, exportación y prioridad del estado administrativo', () => {
  const p = {cedula: '0102030405', nombres: 'Prueba', apellidos: 'Sintética', carrera: 'Software', nivel: 'Nivel 4'};
  const r = K.validarRespuesta({versionEncuesta: 23, cedula: p.cedula, consentimiento: '2026-12', graduadoDeclarado: false, modalidad: 'Examen complexivo', impedimento: 'tramites', tramitePendiente: 'firma', recibioComunicacion: false, intencion: 'En 30 días', necesitaAyuda: true}).respuesta;
  const datos = {perfiles: {[p.cedula]:p}, respuestas: {x:{...r, fecha: 200}}, seguimiento: {[p.cedula]: {estadoTitulacion:9, estadoFecha:100}}};
  const lista = unir(datos), k = calcular(lista);
  assert.equal(k.graduados, 1); assert.equal(k.noGraduadosDeclarados, 1); assert.equal(k.ayuda, 1);
  assert.equal(filtrar(lista, {graduacionDeclarada:'no', tramite:'firma', ayuda:'si'}).length, 1);
  assert.equal(filtrar(lista, {graduacionDeclarada:'si'}).length, 0);
  const fila = HOJAS.respuestas[1]({lista, respuestas: datos.respuestas})[0];
  assert.equal(fila['Se graduó (declarado)'], 'No'); assert.equal(fila['Trámite pendiente'], K.TRAMITES.firma);
  assert.equal(fila['Recibió comunicación'], 'No');
});


import {gruposCorreo, destinatariosVigentes, diagnosticoCorreo} from '../encuesta/correo-seguimiento.mjs';
test('correos: excluye respuestas recibidas, graduados y recordatorios del mismo día al verificar de nuevo', () => {
  const e = (cedula, r, graduado, invitado) => ({cedula,r,graduado,s:{invitado},correo:cedula+'@example.com'});
  const a=e('a',null,false,''), b=e('b',null,false,'2026-12-14'), c=e('c',{},false,''), d=e('d',null,true,''), f=e('f',null,false,'2026-12-21');
  const direccion=e=>e.correo, lista=[a,b,c,d,f], g=gruposCorreo(lista,direccion,'2026-12-21');
  assert.deepEqual(g.nuevos.map(e=>e.cedula),['a']); assert.deepEqual(g.recordar.map(e=>e.cedula),['b']); assert.deepEqual(g.respondieron.map(e=>e.cedula),['c']); assert.deepEqual(g.graduados.map(e=>e.cedula),['d']);
  assert.deepEqual(destinatariosVigentes([{...a,r:{estado:1}},b,c,d,f],['a','b','c','d'],'nuevos',direccion,'2026-12-21'),[]);
  assert.deepEqual(destinatariosVigentes(lista,['a','a','d'],'nuevos',direccion,'2026-12-21').map(e=>e.cedula),['a']);
});
test('correos: diagnóstico separa requisitos institucionales, desconocidos y declaraciones', () => {
  const p={cedula:'0102030405',nombres:'Prueba',apellidos:'Sintética',carrera:'Software',nivel:'Nivel 4',nivelesAprobados:'I, II, III, IV',horasPracticas:100};
  const datos={perfiles:{[p.cedula]:p},respuestas:{x:{cedula:p.cedula,fecha:100,estado:1,versionEncuesta:23,modalidad:'Examen complexivo',etapaModalidad:'fecha',requisitos:{practicas:'cumplido',ingles:'pendiente'}}},seguimiento:{}};
  const d=diagnosticoCorreo(unir(datos)[0]);
  assert.ok(d.cumplidos.includes('Malla curricular')); assert.ok(d.pendientes.some(x=>x.includes('100 de 240'))); assert.ok(d.desconocidos.includes('Vinculación')); assert.ok(d.diferencias.includes('Prácticas')); assert.ok(d.declarados.includes('Inglés: Pendiente')); assert.equal(d.etapa,K.ETAPAS_MODALIDAD['Examen complexivo'].fecha);
});

test('correos: bloquea duplicados, preparados, respuestas directas y recordatorios prematuros',()=>{const e=(cedula,correo,s={})=>({cedula,correo,s,r:null,graduado:false});const a=e('a','a@x.ec',{respondioCorreo:'2026-12-21'}),b=e('b','A@x.ec'),c=e('c','c@x.ec',{correoPreparado:'2026-12-21'}),d=e('d','d@x.ec',{invitado:'2026-12-20'}),f=e('f','f@x.ec'),g=e('g','F@x.ec');const q=gruposCorreo([a,b,c,d,f,g],e=>e.correo,'2026-12-21');assert.deepEqual(q.nuevos.map(e=>e.cedula),['f']);assert.deepEqual(q.recordar,[]);assert.deepEqual(q.preparados.map(e=>e.cedula),['c']);assert.deepEqual(q.correoRespondido.map(e=>e.cedula),['a']);});


test('recordatorio institucional individual y grupal, sin pendientes ni diagnóstico', () => {
  const datos = {url:'https://jeffer91.github.io/estutitJapon/encuesta/', yo:'Jefferson Villarreal', telefono:'0984082332', correo:'proyectostitulacion@itsjapon.edu.ec', horario:'lunes a viernes, de 08:00 a 17:00'};
  assert.match(ASUNTO_SEGUIMIENTO, /^Recordatorio de seguimiento/);
  const individual = correoSeguimiento({...datos, nombre:'Ana Pérez', carrera:'Desarrollo de Software', pendientes:'NO INCLUIR', proceso:'NO INCLUIR'});
  assert.match(individual, /^Estimado\/a Ana Pérez:\n\nCarrera: Desarrollo de Software/);
  assert.ok(individual.includes(datos.url)); assert.ok(individual.includes('MSc. Jefferson Villarreal'));
  assert.doesNotMatch(individual, /pendiente|requisito|no podrá graduarse|NO INCLUIR|\{\w+\}/i);
  const grupo = correoSeguimiento(datos);
  assert.match(grupo, /^Estimado\/a estudiante:/); assert.doesNotMatch(grupo, /Carrera:|Ana Pérez|\{\w+\}/);
  assert.ok(enTexto(individual).includes('SU PARTICIPACIÓN ES IMPORTANTE'));
  assert.ok(enHtml(individual).includes('<b><u>Su participación es importante'));
});
