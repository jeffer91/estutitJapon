// Copia local cifrada con la clave administrativa: evita releer toda la base (cuota gratuita) en cada ingreso.
import {cifrarConClave, abrirConClave, huellaDeClave} from './cripto.mjs';
function abrirDb() {
  return new Promise((ok, mal) => {
    const r = indexedDB.open('estutit-encuesta', 1);
    r.onupgradeneeded = () => r.result.createObjectStore('copia');
    r.onsuccess = () => ok(r.result); r.onerror = () => mal(r.error);
  });
}
async function con(modo, f) {
  const db = await abrirDb();
  try {
    return await new Promise((ok, mal) => { const t = db.transaction('copia', modo), r = f(t.objectStore('copia')); t.oncomplete = () => ok(r.result); t.onerror = () => mal(t.error); });
  } finally { db.close(); }
}
export async function leerCopia(clave) {
  try { const v = await con('readonly', s => s.get('datos')); return v?.huella === await huellaDeClave(clave) ? await abrirConClave(clave, v) : null; } catch { return null; }
}
export async function guardarCopia(clave, datos) {
  try { const v = {...await cifrarConClave(clave, datos), huella: await huellaDeClave(clave)}; await con('readwrite', s => s.put(v, 'datos')); } catch { /* sin almacenamiento: se descargará todo */ }
}
export async function borrarCopia() { try { await con('readwrite', s => s.delete('datos')); } catch { /* nada que borrar */ } }
