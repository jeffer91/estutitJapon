// Recorrido completo contra el emulador oficial de Firestore con firestore.rules del repositorio.
import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {initializeApp} from 'firebase/app';
import * as fs from 'firebase/firestore/lite';
import {estudiante, administracion, comprobarReglas, COL} from '../encuesta/datos.mjs';
import * as c from '../encuesta/cripto.mjs';
import {bloqueReglas, HUELLA_PENDIENTE} from '../encuesta/reglas.mjs';
import {VACIO} from './ayudas.mjs';
import * as K from '../encuesta/catalogo.mjs';
import {unir} from '../encuesta/indicadores.mjs';
import {gruposCorreo,destinatariosVigentes} from '../encuesta/correo-seguimiento.mjs';
const PROYECTO = 'demo-estutit', HOST = process.env.FIRESTORE_EMULATOR_HOST || '127.0.0.1:8080';
const db = fs.getFirestore(initializeApp({projectId: PROYECTO, apiKey: 'x'}));
const [h, p] = HOST.split(':'); fs.connectFirestoreEmulator(db, h, Number(p));
const base = readFileSync(new URL('../firestore.rules', import.meta.url), 'utf8');
async function publicar(...huellas) {
  const content = base.replace(bloqueReglas(HUELLA_PENDIENTE), () => bloqueReglas(...huellas));
  const r = await fetch(`http://${HOST}/emulator/v1/projects/${PROYECTO}:securityRules`, {method: 'PUT', body: JSON.stringify({rules: {files: [{name: 'firestore.rules', content}]}})});
  assert.ok(r.ok, await r.text());
}
const negado = f => assert.rejects(f, e => { assert.equal(e.code, 'permission-denied'); return true; });
const ref = (...x) => fs.doc(db, ...x), lista = (n, ...x) => fs.getDocs(fs.query(fs.collection(db, ...x), fs.limit(n)));
const cedula = i => '17' + String(i).padStart(8, '0');
const alumnos = Array.from({length: 40}, (_, i) => ({cedula: cedula(i), nombres: 'Ana ' + i, apellidos: 'Paz', carrera: 'Software', periodo: '', sede: '', correoInstitucional: '', correoPersonal: i===3?'privado@x.ec':`privado${i}@x.ec`, telefono: '0991234567'}));
const respuesta = i => ({...VACIO, cedula: cedula(i), estado: 1, motivos: ['Biblioteca'], intencion: 'En 30 días'});
const clave = c.generarClave(), nueva = c.generarClave();

test('recorrido completo con las reglas reales', async t => {
  await t.test('con huella pendiente nadie entra', async () => {
    assert.deepEqual(await comprobarReglas(fs, db), []);
    await assert.rejects((await administracion(fs, db, clave)).entrar());
  });
  await publicar(await c.huellaDeClave(clave));
  const a = await administracion(fs, db, clave), e = estudiante(fs, db);
  let datos;
  await t.test('activar, importar y consultar por cédula', async () => {
    assert.equal(await a.entrar(), false); await a.activar(); assert.equal(await a.entrar(), true);
    await a.importar(alumnos);
    const f = await e.perfil(cedula(3));
    assert.deepEqual(Object.keys(f).sort(), ['apellidos', 'carrera', 'cedula', 'nombres', 'periodo', 'sede']);
    assert.equal(await e.perfil('0000000000'), null);
    datos = await a.sincronizar(null); assert.equal(Object.keys(datos.perfiles).length, 40);
    assert.equal(datos.perfiles[cedula(3)].correoPersonal, 'privado@x.ec');
  });
  await t.test('las respuestas viajan cifradas y llegan al expediente', async () => {
    for (let i = 0; i < 35; i++) await e.enviar(respuesta(i));
    await e.enviar(respuesta(999));
    const crudo = (await lista(1, COL.respuestas)).docs[0].data();
    assert.deepEqual(Object.keys(crudo).sort(), ['datos', 'fecha', 'iv', 'llave', 'v']);
    assert.deepEqual(await a.recogerBuzon(datos), {recibidas: 35, descartadas: 1});
    assert.equal((await lista(100, COL.respuestas)).docs.length, 0);
    datos = await a.sincronizar(datos);
    assert.equal(Object.keys(datos.respuestas).length, 35); assert.equal(datos.seguimiento[cedula(1)].recuperacion, 4);
  });
  await t.test('cursos: se agregan sin tocar el resto de la ficha', async () => {
    const todos = alumnos.map(x => ({cedula: x.cedula, cursos: {b1: {e: 'aprobado', f: '2026-01-01'}}}));
    await a.completar(todos); datos = await a.sincronizar(datos);
    const p = datos.perfiles[alumnos[0].cedula]; assert.equal(p.cursos.b1.e, 'aprobado'); assert.equal(p.apellidos, alumnos[0].apellidos);
  });
  await t.test('quitar a muchos estudiantes por lotes', async () => {
    const extra = Array.from({length: 32}, (_, i) => ({...alumnos[0], cedula: cedula(500 + i)}));
    await a.importar(extra); let avance = 0;
    await a.guardarSeguimiento(cedula(500), {responsable: 'X'}, 'Llamada'); datos = await a.sincronizar(datos);
    await a.quitar(extra.map(x => x.cedula), datos, n => { avance = n; }); assert.equal(avance, 32);
    datos = await a.sincronizar(datos);
    assert.ok(extra.every(x => !datos.perfiles[x.cedula])); assert.equal(await e.perfil(cedula(501)), null); assert.equal((await a.historial(cedula(500))).length, 0);
    assert.equal(Object.keys(datos.perfiles).length, 40);
  });
  await t.test('seguimiento, historial y eliminación', async () => {
    await a.guardarSeguimiento(cedula(1), {responsable: 'Titulación', recuperacion: 5}, 'Llamada');
    const s = (await a.sincronizar(datos)).seguimiento[cedula(1)];
    assert.equal(s.responsable, 'Titulación'); assert.ok(s.hitos[4] && s.hitos[5]);
    assert.deepEqual((await a.historial(cedula(1))).map(x => x.tipo).sort(), ['Encuesta', 'Gestión']);
    await a.eliminar(cedula(1), datos); datos = await a.sincronizar(datos);
    assert.ok(!datos.perfiles[cedula(1)]); assert.equal(await e.perfil(cedula(1)), null); assert.equal((await a.historial(cedula(1))).length, 0);
  });
  await t.test('un visitante no puede leer ni modificar lo reservado, ni justo después de una sesión administrativa', async () => {
    assert.deepEqual(await comprobarReglas(fs, db), []);
    const ruta = await c.rutaDeClave(clave), huella = await c.huellaDeClave(clave), otra = await c.rutaDeClave(c.generarClave());
    await negado(() => lista(1, COL.config)); await negado(() => fs.getDoc(ref(COL.config, huella)));
    await negado(() => lista(1, COL.config, ruta, 'otra_coleccion'));
    await negado(() => fs.getDocs(fs.query(fs.collectionGroup(db, COL.perfiles), fs.limit(1))));
    await negado(() => lista(101, COL.respuestas)); await negado(() => fs.getDocs(fs.collection(db, COL.respuestas)));
    await negado(() => fs.setDoc(ref(COL.config, 'publica'), {llavePublica: 'A'.repeat(88), actualizado: fs.serverTimestamp()}));
    await negado(() => fs.deleteDoc(ref(COL.perfiles, cedula(3))));
    await negado(() => fs.setDoc(ref(COL.sesiones, 'admin'), {clave: otra, fecha: fs.serverTimestamp()}));
    const b = fs.writeBatch(db); b.set(ref(COL.sesiones, 'admin'), {clave: otra, fecha: fs.serverTimestamp()}); b.delete(ref(COL.perfiles, cedula(3)));
    await negado(() => b.commit());
    await negado(() => fs.setDoc(ref(COL.respuestas, c.idAleatorio()), {v: 1, llave: 'a'.repeat(88), iv: 'a'.repeat(16), datos: 'a'.repeat(20001), fecha: fs.serverTimestamp()}));
  });
  await t.test('las colecciones de los demás módulos siguen cerradas', async () => {
    for (const col of ['estutit_estudiantes', 'estutit_solicitudes', 'estutit_actas_complexivo', 'estutit_evaluaciones_complexivo', 'cualquiera']) await negado(() => lista(1, col));
  });
  await t.test('cambio de clave: conserva datos y anula la anterior', async () => {
    const hn = await c.huellaDeClave(nueva);
    await assert.rejects(a.cambiarClave(nueva), /dos huellas/);
    await publicar(await c.huellaDeClave(clave), hn);
    await a.cambiarClave(nueva); await publicar(hn);
    await assert.rejects(a.entrar());
    const n = await administracion(fs, db, nueva); assert.equal(await n.entrar(), true);
    const d = await n.sincronizar(null); assert.equal(Object.keys(d.perfiles).length, 39); assert.equal(Object.keys(d.respuestas).length, 34);
    await e.enviar(respuesta(5)); assert.equal((await n.recogerBuzon(d)).recibidas, 1);
  });
  await t.test('encuesta 23: ambos recorridos pasan por Firebase cifrados y se conservan', async () => {
    const n = await administracion(fs, db, nueva); assert.ok(await n.entrar());
    const base = {versionEncuesta:23, consentimiento:'2026-12', modalidad:'Examen complexivo'};
    await e.enviar({...base, cedula:cedula(36), graduadoDeclarado:true, tituloEstado:'incorporado', satisfaccion:Object.fromEntries(Object.keys(K.ASPECTOS_ACTUALES).map(k=>[k,4])), nps:9});
    await e.enviar({...base, cedula:cedula(37), graduadoDeclarado:false, impedimento:'tramites', tramitePendiente:'firma', recibioComunicacion:false, intencion:'En 30 días', necesitaAyuda:true});
    const crudos = await lista(100,COL.respuestas);
    assert.equal(crudos.docs.length,2);
    assert.ok(crudos.docs.every(d=>!('cedula' in d.data())));
    const previo = await n.sincronizar(null), destinatarios=[cedula(36),cedula(37)], direccion=e=>e.correoPersonal;
    assert.equal(destinatariosVigentes(unir(previo), destinatarios, 'nuevos', direccion).length,2);
    assert.deepEqual(await n.recogerBuzon(previo),{recibidas:2,descartadas:0});
    const d = await n.sincronizar(previo), r = Object.values(d.respuestas).filter(x=>x.versionEncuesta===23);
    assert.equal(r.length,2); assert.equal(r.find(x=>x.graduadoDeclarado).satisfaccion.general,4);
    assert.equal(r.find(x=>!x.graduadoDeclarado).tramitePendiente,'firma');
    const matriz=unir(d); assert.equal(destinatariosVigentes(matriz,destinatarios,'nuevos',direccion).length,0);
    assert.ok(destinatarios.every(id=>gruposCorreo(matriz,direccion).respondieron.some(e=>e.cedula===id)));
    await n.guardarSeguimiento(cedula(39),{respondioCorreo:new Date().toISOString()},'Respuesta directa');
    await n.guardarSeguimiento(cedula(38),{correoPreparado:new Date().toISOString()},'Preparado');
    const control=unir(await n.sincronizar(null));
    assert.equal(destinatariosVigentes(control,[cedula(38),cedula(39)],'nuevos',direccion).length,0);
    assert.ok(gruposCorreo(control,direccion).preparados.some(e=>e.cedula===cedula(38)));
    assert.ok(gruposCorreo(control,direccion).correoRespondido.some(e=>e.cedula===cedula(39)));
    await n.restablecerEncuesta(cedula(37), d);
    const actualizado = await n.sincronizar(d);
    assert.ok(actualizado.perfiles[cedula(37)]);
    assert.ok(!Object.values(actualizado.respuestas).some(x=>x.cedula===cedula(37)));
    assert.ok(Object.values(actualizado.respuestas).some(x=>x.cedula===cedula(36)));
  });

});

