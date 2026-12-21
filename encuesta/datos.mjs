// Acceso a Firestore (SDK lite). Recibe el SDK para poder probarse con el emulador.
import {validarRespuesta, ETAPA_POR_ESTADO} from './catalogo.mjs?v=23';
import * as c from './cripto.mjs';
export const COL = {
  perfiles: 'estutit_encuesta_perfiles', respuestas: 'estutit_encuestas', seguimiento: 'estutit_seguimiento',
  historial: 'estutit_encuesta_historial', sesiones: 'estutit_encuesta_sesiones', config: 'estutit_encuesta_config'
};
const PUBLICOS = ['nombres', 'apellidos', 'carrera', 'periodo', 'sede'];
const denegado = e => e?.code === 'permission-denied';
export function mensajeError(e) {
  if (denegado(e)) return 'Firebase denegó la operación. Revisa que las reglas del módulo estén publicadas.';
  if (e?.code === 'resource-exhausted') return 'Se alcanzó la cuota diaria gratuita de Firebase. Vuelve a intentarlo mañana.';
  if (e?.code === 'unavailable' || e?.name === 'TypeError') return 'No hay conexión con Firebase. Revisa tu internet e inténtalo otra vez.';
  return e?.message || 'No se pudo completar la operación.';
}

export function estudiante(fs, db) {
  return {
    async perfil(cedula) {
      const s = await fs.getDoc(fs.doc(db, COL.perfiles, cedula));
      return s.exists() ? {cedula, ...s.data()} : null;
    },
    async enviar(datos) {
      const {respuesta, errores} = validarRespuesta(datos);
      if (!respuesta) throw new Error(errores.join(' · '));
      const conf = await fs.getDoc(fs.doc(db, COL.config, 'publica'));
      if (!conf.exists()) throw new Error('La encuesta todavía no está activada.');
      const sobre = await c.cifrarSobre(conf.data().llavePublica, respuesta);
      await fs.setDoc(fs.doc(db, COL.respuestas, c.idAleatorio()), {...sobre, fecha: fs.serverTimestamp()});
    }
  };
}

const LOTE = 15; // Cada escritura pública consulta la sesión; las reglas admiten 20 consultas por lote.
const trozos = (a, n) => Array.from({length: Math.ceil(a.length / n)}, (_, i) => a.slice(i * n, i * n + n));
const plano = d => Object.fromEntries(Object.entries(d).map(([k, v]) => [k, typeof v?.toMillis === 'function' ? v.toMillis() : v]));

export async function administracion(fs, db, claveTexto) {
  if (!c.claveConFormato(claveTexto)) throw new Error('La clave administrativa no tiene el formato correcto (6 caracteres alfanuméricos o 6 grupos de 5 caracteres).');
  const ruta = await c.rutaDeClave(claveTexto);
  const boveda = (col, id, base = ruta) => fs.doc(db, COL.config, base, col, id);
  const ahora = () => fs.serverTimestamp();
  const loteAdmin = () => { const b = fs.writeBatch(db); b.set(fs.doc(db, COL.sesiones, 'admin'), {clave: ruta, fecha: ahora()}); return b; };
  const evento = (b, cedula, tipo, detalle, responsable = '') =>
    b.set(boveda(COL.historial, c.idAleatorio()), {cedula, tipo, detalle, responsable, fecha: ahora()});
  let privadas = []; // la vigente y, tras un cambio de clave, la anterior

  const api = {
    // true: lista; false: reglas correctas pero falta activar. Error si la clave no corresponde.
    async entrar() {
      try {
        const s = await fs.getDoc(fs.doc(db, COL.config, ruta));
        if (!s.exists()) return false;
        privadas = await c.abrirConClave(claveTexto, s.data().privadas);
        return true;
      } catch (e) {
        if (denegado(e)) throw new Error('Clave incorrecta, o las reglas de Firebase todavía no contienen su huella.');
        throw e;
      }
    },
    async activar() {
      if (await api.entrar()) return;
      const publica = await fs.getDoc(fs.doc(db, COL.config, 'publica'));
      if (publica.exists()) throw new Error('El módulo ya fue activado con otra clave. Ingresa con ella y usa «Cambiar la clave».');
      const par = await c.crearPar(), b = loteAdmin();
      b.set(fs.doc(db, COL.config, ruta), {privadas: await c.cifrarConClave(claveTexto, [par.privada]), actualizado: ahora()});
      b.set(fs.doc(db, COL.config, 'publica'), {llavePublica: par.publica, actualizado: ahora()});
      await b.commit();
      privadas = [par.privada];
    },
    // Descarga solo lo que cambió desde la última sincronización.
    async sincronizar(estado) {
      const e = estado ?? {perfiles: {}, respuestas: {}, seguimiento: {}, desde: 0};
      const nuevos = {...e, desde: e.desde};
      for (const k of ['perfiles', 'respuestas', 'seguimiento']) {
        const col = fs.collection(db, COL.config, ruta, COL[k]);
        const q = e.desde ? fs.query(col, fs.where('actualizado', '>', fs.Timestamp.fromMillis(e.desde - 120000))) : col;
        nuevos[k] = {...e[k]};
        for (const d of (await fs.getDocs(q)).docs) {
          const v = plano(d.data());
          nuevos.desde = Math.max(nuevos.desde, v.actualizado || 0);
          if (v.eliminado) delete nuevos[k][d.id]; else nuevos[k][d.id] = v;
        }
      }
      return nuevos;
    },
    // Abre los sobres pendientes, los valida y los pasa al expediente. Devuelve conteos.
    async recogerBuzon(estado) {
      const total = {recibidas: 0, descartadas: 0};
      const vistos = new Set();
      for (let vuelta = 0; vuelta < 50; vuelta++) {
        const docs = (await fs.getDocs(fs.query(fs.collection(db, COL.respuestas), fs.limit(100)))).docs.filter(d => !vistos.has(d.id));
        if (!docs.length) break;
        for (const grupo of trozos(docs, LOTE)) {
          const b = loteAdmin(), seguimientos = {};
          for (const d of grupo) {
            vistos.add(d.id);
            const s = d.data(), fecha = s.fecha.toMillis();
            let r = null;
            for (const llave of privadas) {
              try { const abierto = await c.abrirSobre(llave, s); r = validarRespuesta(abierto, abierto.versionEncuesta === 23 ? new Date(fecha).toLocaleDateString('en-CA', {timeZone: 'America/Guayaquil'}) : '2100-01-01').respuesta; break; } catch { /* no corresponde a esta llave */ }
            }
            b.delete(fs.doc(db, COL.respuestas, d.id));
            if (!r || !estado.perfiles[r.cedula]) { total.descartadas++; continue; }
            total.recibidas++;
            b.set(boveda(COL.respuestas, d.id), {...r, fecha, actualizado: ahora()});
            evento(b, r.cedula, 'Encuesta', 'Respondió la encuesta');
            const previo = seguimientos[r.cedula] ?? estado.seguimiento[r.cedula] ?? {cedula: r.cedula, recuperacion: 1, hitos: {}};
            const etapa = Math.max(previo.recuperacion || 1, ETAPA_POR_ESTADO[r.estado]);
            seguimientos[r.cedula] = {...previo, recuperacion: etapa, hitos: {[etapa]: fecha, ...previo.hitos}};
          }
          for (const [ced, s] of Object.entries(seguimientos)) {
            estado.seguimiento[ced] = s;
            b.set(boveda(COL.seguimiento, ced), {...s, actualizado: ahora()});
          }
          await b.commit();
        }
      }
      return total;
    },
    async importar(registros, avance = () => {}) {
      let n = 0;
      for (const grupo of trozos(registros, LOTE)) {
        const b = loteAdmin();
        for (const r of grupo) {
          b.set(fs.doc(db, COL.perfiles, r.cedula), Object.fromEntries(PUBLICOS.map(k => [k, r[k] || ''])));
          b.set(boveda(COL.perfiles, r.cedula), {...r, actualizado: ahora()});
        }
        await b.commit();
        avance(n += grupo.length);
      }
    },
    async guardarSeguimiento(cedula, cambios, detalle) {
      const actual = await fs.getDoc(boveda(COL.seguimiento, cedula)); // parte de lo último guardado por el equipo
      const previo = actual.exists() && !actual.data().eliminado ? plano(actual.data()) : {};
      const s = {cedula, recuperacion: 1, hitos: {}, ...previo, ...cambios};
      delete s.actualizado;
      s.hitos = {[s.recuperacion]: Date.now(), ...s.hitos};
      const b = fs.writeBatch(db);
      b.set(boveda(COL.seguimiento, cedula), {...s, actualizado: ahora()});
      if (detalle) evento(b, cedula, 'Gestión', detalle, s.responsable || '');
      await b.commit();
      return s;
    },
    async historial(cedula) {
      const q = fs.query(fs.collection(db, COL.config, ruta, COL.historial), fs.where('cedula', '==', cedula));
      return (await fs.getDocs(q)).docs.map(d => plano(d.data())).sort((a, b) => b.fecha - a.fecha);
    },
    async historialCompleto() {
      return (await fs.getDocs(fs.collection(db, COL.config, ruta, COL.historial))).docs.map(d => plano(d.data())).sort((a, b) => b.fecha - a.fecha);
    },
    // Retira los datos personales; queda solo una marca sin datos para que otros equipos también los borren.
    async restablecerEncuesta(cedula, estado) {
      const ids = Object.entries(estado.respuestas).filter(([, r]) => r.cedula === cedula).map(([id]) => id);
      for (const grupo of trozos(ids, LOTE)) {
        const b = loteAdmin();
        for (const id of grupo) b.set(boveda(COL.respuestas, id), {eliminado: true, actualizado: ahora()});
        await b.commit();
      }
    },
    async eliminar(cedula, estado) {
      const b = loteAdmin(), marca = () => ({eliminado: true, actualizado: ahora()});
      b.delete(fs.doc(db, COL.perfiles, cedula));
      b.set(boveda(COL.perfiles, cedula), marca());
      b.set(boveda(COL.seguimiento, cedula), marca());
      for (const [id, r] of Object.entries(estado.respuestas)) if (r.cedula === cedula) b.set(boveda(COL.respuestas, id), marca());
      const q = fs.query(fs.collection(db, COL.config, ruta, COL.historial), fs.where('cedula', '==', cedula));
      for (const d of (await fs.getDocs(q)).docs) b.delete(boveda(COL.historial, d.id));
      await b.commit();
    },
    // Se guardan junto al seguimiento, con un identificador que no es una cédula, para no cambiar las reglas publicadas.
    async guardarNovedades(x) {
      await fs.setDoc(boveda(COL.seguimiento, 'novedades'), {...x, cedula: 'novedades', actualizado: ahora()});
    },
    async guardarFirma(x) { await fs.setDoc(boveda(COL.seguimiento, 'firma'), {...x, cedula: 'firma', actualizado: ahora()}); },
    async guardarDocentes(lista) { await fs.setDoc(boveda(COL.seguimiento, 'docentes'), {cedula: 'docentes', lista, actualizado: ahora()}); },
    // registros: [{cedula, cursos?, matricula?, ies?}]. Solo toca el expediente privado, así que admite lotes grandes.
    async completar(registros, avance = () => {}) {
      let n = 0;
      for (const grupo of trozos(registros, 200)) {
        const b = fs.writeBatch(db);
        for (const r of grupo) b.set(boveda(COL.perfiles, r.cedula), {...r, actualizado: ahora()}, {merge: true});
        await b.commit(); avance(n += grupo.length);
      }
    },
    // Retira a muchos estudiantes. Quien no tiene respuestas ni seguimiento tampoco tiene historial, así que basta un lote.
    async quitar(cedulas, estado, avance = () => {}) {
      const conDatos = new Set([...Object.keys(estado.seguimiento), ...Object.values(estado.respuestas).map(r => r.cedula)]);
      let n = 0;
      for (const grupo of trozos(cedulas.filter(c => !conDatos.has(c)), LOTE)) {
        const b = loteAdmin();
        for (const c of grupo) { b.delete(fs.doc(db, COL.perfiles, c)); b.set(boveda(COL.perfiles, c), {eliminado: true, actualizado: ahora()}); }
        await b.commit(); avance(n += grupo.length);
      }
      for (const c of cedulas.filter(c => conDatos.has(c))) { await api.eliminar(c, estado); avance(++n); }
    },
    // Copia el expediente a la ruta de la clave nueva y luego borra el anterior. Las reglas deben tener ambas huellas.
    async cambiarClave(nueva, avance = () => {}) {
      const destino = await c.rutaDeClave(nueva);
      try { await fs.getDoc(fs.doc(db, COL.config, destino)); } catch (e) {
        if (denegado(e)) throw new Error('Publica primero las reglas con las dos huellas.');
        throw e;
      }
      const todo = [];
      for (const col of [COL.perfiles, COL.respuestas, COL.seguimiento, COL.historial])
        for (const d of (await fs.getDocs(fs.collection(db, COL.config, ruta, col))).docs) todo.push([col, d.id, d.data()]);
      let n = 0;
      for (const g of trozos(todo, 200)) {
        const b = fs.writeBatch(db);
        for (const [col, id, v] of g) b.set(boveda(col, id, destino), v);
        await b.commit(); avance(n += g.length, todo.length * 2);
      }
      const par = await c.crearPar(), cierre = loteAdmin();
      cierre.set(fs.doc(db, COL.config, destino), {privadas: await c.cifrarConClave(nueva, [par.privada, privadas[0]]), actualizado: ahora()});
      cierre.set(fs.doc(db, COL.config, 'publica'), {llavePublica: par.publica, actualizado: ahora()});
      await cierre.commit();
      for (const g of trozos(todo, 200)) {
        const b = fs.writeBatch(db);
        for (const [col, id] of g) b.delete(boveda(col, id));
        await b.commit(); avance(n += g.length, todo.length * 2);
      }
      await fs.deleteDoc(fs.doc(db, COL.config, ruta));
    }
  };
  return api;
}

// Comprueba contra Firebase real que un visitante sin clave no pueda leer ni modificar nada reservado.
export async function comprobarReglas(fs, db) {
  const x = c.idAleatorio(), falsa = await c.sha256hex(x), ref = (...p) => fs.doc(db, ...p);
  const pruebas = {
    'Listar estudiantes': () => fs.getDocs(fs.query(fs.collection(db, COL.perfiles), fs.limit(1))),
    'Modificar una ficha': () => fs.setDoc(ref(COL.perfiles, '0000000000'), {nombres: 'x', apellidos: 'x', carrera: 'x', periodo: '', sede: ''}),
    'Abrir el expediente con otra clave': () => fs.getDoc(ref(COL.config, falsa)),
    'Listar el expediente con otra clave': () => fs.getDocs(fs.query(fs.collection(db, COL.config, falsa, COL.perfiles), fs.limit(1))),
    'Listar claves': () => fs.getDocs(fs.query(fs.collection(db, COL.config), fs.limit(1))),
    'Leer la sesión administrativa': () => fs.getDoc(ref(COL.sesiones, 'admin')),
    'Leer el seguimiento': () => fs.getDoc(ref(COL.seguimiento, x)),
    'Depositar una respuesta sin cifrar': () => fs.setDoc(ref(COL.respuestas, x), {cedula: 'x'}),
    'Borrar una respuesta': () => fs.deleteDoc(ref(COL.respuestas, x))
  };
  const abiertas = [];
  for (const [nombre, f] of Object.entries(pruebas)) {
    try { await f(); abiertas.push(nombre); } catch (e) { if (!denegado(e)) throw e; }
  }
  return abiertas;
}

