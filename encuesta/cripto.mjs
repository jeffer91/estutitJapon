// Criptografía del módulo con WebCrypto. La clave administrativa nunca se envía ni se guarda: solo valores derivados.
const bytes = t => new TextEncoder().encode(t);
const b64 = b => { let s = ''; for (const x of new Uint8Array(b)) s += String.fromCharCode(x); return btoa(s); };
const deB64 = s => Uint8Array.from(atob(s), c => c.charCodeAt(0));
export async function sha256hex(t) {
  return [...new Uint8Array(await crypto.subtle.digest('SHA-256', bytes(t)))].map(x => x.toString(16).padStart(2, '0')).join('');
}
const ALFABETO = 'ABCDEFGHJKMNPQRSTUVWXYZ23456789'; // 31 símbolos sin ambiguos
function aleatorio(n, alfabeto) {
  let s = ''; const tope = 256 - 256 % alfabeto.length;
  while (s.length < n) for (const b of crypto.getRandomValues(new Uint8Array(64))) if (b < tope && s.length < n) s += alfabeto[b % alfabeto.length];
  return s;
}
export const idAleatorio = () => aleatorio(20, 'ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789');
// 30 símbolos de 31 ≈ 148 bits: no puede adivinarse aunque la huella sea pública.
export const generarClave = () => aleatorio(30, ALFABETO).match(/.{5}/g).join('-');
export const normalizarClave = c => String(c ?? '').toUpperCase().replace(/[^A-Z0-9]/g, '');
export const claveConFormato = c => new RegExp(`^(?:[${ALFABETO}]{30}|[A-Z0-9]{6})// Criptografía del módulo con WebCrypto. La clave administrativa nunca se envía ni se guarda: solo valores derivados.
const bytes = t => new TextEncoder().encode(t);
const b64 = b => { let s = ''; for (const x of new Uint8Array(b)) s += String.fromCharCode(x); return btoa(s); };
const deB64 = s => Uint8Array.from(atob(s), c => c.charCodeAt(0));
export async function sha256hex(t) {
  return [...new Uint8Array(await crypto.subtle.digest('SHA-256', bytes(t)))].map(x => x.toString(16).padStart(2, '0')).join('');
}
const ALFABETO = 'ABCDEFGHJKMNPQRSTUVWXYZ23456789'; // 31 símbolos sin ambiguos
function aleatorio(n, alfabeto) {
  let s = ''; const tope = 256 - 256 % alfabeto.length;
  while (s.length < n) for (const b of crypto.getRandomValues(new Uint8Array(64))) if (b < tope && s.length < n) s += alfabeto[b % alfabeto.length];
  return s;
}
export const idAleatorio = () => aleatorio(20, 'ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789');
// 30 símbolos de 31 ≈ 148 bits: no puede adivinarse aunque la huella sea pública.
export const generarClave = () => aleatorio(30, ALFABETO).match(/.{5}/g).join('-');
export const normalizarClave = c => String(c ?? '').toUpperCase().replace(/[^A-Z0-9]/g, '');
export const claveConFormato = c => ).test(normalizarClave(c));
// Ruta secreta del expediente administrativo y huella que se publica en las reglas.
export const rutaDeClave = c => sha256hex('estutit-encuesta/boveda/' + normalizarClave(c));
export const huellaDeClave = async c => sha256hex(await rutaDeClave(c));
async function aesDeClave(clave) {
  const base = await crypto.subtle.importKey('raw', bytes(normalizarClave(clave)), 'HKDF', false, ['deriveKey']);
  return crypto.subtle.deriveKey({name: 'HKDF', hash: 'SHA-256', salt: new Uint8Array(32), info: bytes('estutit-encuesta/local')}, base, {name: 'AES-GCM', length: 256}, false, ['encrypt', 'decrypt']);
}
async function cerrar(llave, obj) {
  const iv = crypto.getRandomValues(new Uint8Array(12));
  return {iv: b64(iv), datos: b64(await crypto.subtle.encrypt({name: 'AES-GCM', iv}, llave, bytes(JSON.stringify(obj))))};
}
async function abrir(llave, {iv, datos}) {
  return JSON.parse(new TextDecoder().decode(await crypto.subtle.decrypt({name: 'AES-GCM', iv: deB64(iv)}, llave, deB64(datos))));
}
export const cifrarConClave = async (clave, obj) => cerrar(await aesDeClave(clave), obj);
export const abrirConClave = async (clave, c) => abrir(await aesDeClave(clave), c);

const EC = {name: 'ECDH', namedCurve: 'P-256'};
export async function crearPar() {
  const par = await crypto.subtle.generateKey(EC, true, ['deriveBits']);
  return {publica: b64(await crypto.subtle.exportKey('raw', par.publicKey)), privada: await crypto.subtle.exportKey('jwk', par.privateKey)};
}
async function llaveSobre(privada, publica, efimera) {
  const bits = await crypto.subtle.deriveBits({name: 'ECDH', public: publica}, privada, 256);
  const base = await crypto.subtle.importKey('raw', bits, 'HKDF', false, ['deriveKey']);
  return crypto.subtle.deriveKey({name: 'HKDF', hash: 'SHA-256', salt: efimera, info: bytes('estutit-encuesta/sobre')}, base, {name: 'AES-GCM', length: 256}, false, ['encrypt', 'decrypt']);
}
// El estudiante cifra con la llave pública; solo la clave administrativa permite abrir el sobre.
export async function cifrarSobre(publicaB64, obj) {
  const publica = await crypto.subtle.importKey('raw', deB64(publicaB64), EC, false, []);
  const par = await crypto.subtle.generateKey(EC, false, ['deriveBits']);
  const efimera = new Uint8Array(await crypto.subtle.exportKey('raw', par.publicKey));
  return {v: 1, llave: b64(efimera), ...await cerrar(await llaveSobre(par.privateKey, publica, efimera), obj)};
}
export async function abrirSobre(privadaJwk, sobre) {
  const privada = await crypto.subtle.importKey('jwk', privadaJwk, EC, false, ['deriveBits']);
  const efimera = deB64(sobre.llave);
  return abrir(await llaveSobre(privada, await crypto.subtle.importKey('raw', efimera, EC, false, []), efimera), sobre);
}
