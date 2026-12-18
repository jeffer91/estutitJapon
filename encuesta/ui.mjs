// Constructor de elementos: todo dato se inserta como texto, nunca como HTML.
const SVG = 'http://www.w3.org/2000/svg';
function poner(n, attrs, hijos) {
  for (const [k, v] of Object.entries(attrs ?? {})) {
    if (v == null || v === false) continue;
    if (k.startsWith('on')) n.addEventListener(k.slice(2), v);
    else if (k === 'value') n.value = v;
    else n.setAttribute(k, v === true ? '' : v);
  }
  for (const h of hijos.flat(Infinity)) if (h != null && h !== false) n.append(h instanceof Node ? h : String(h));
  return n;
}
export const h = (t, attrs, ...hijos) => poner(document.createElement(t), attrs, hijos);
export const s = (t, attrs, ...hijos) => poner(document.createElementNS(SVG, t), attrs, hijos);
export const opciones = (pares, vacio) => [vacio != null && h('option', {value: ''}, vacio), ...pares.map(([v, t]) => h('option', {value: v}, t))];
export function selector(attrs, pares, vacio = 'Selecciona', valor = '') {
  const n = h('select', attrs, opciones(pares, vacio)); n.value = valor ?? ''; return n;
}
export const campo = (texto, control, ayuda) => h('label', {class: 'campo'}, h('span', {}, texto), control, ayuda && h('small', {}, ayuda));
export const tabla = (cab, filas) => h('div', {class: 'tabla', tabindex: 0}, h('table', {}, h('thead', {}, h('tr', {}, cab.map(c => h('th', {scope: 'col'}, c)))), h('tbody', {}, filas.map(f => h('tr', {}, f.map(c => h('td', {}, c ?? '')))))));
export function aviso(nodo, texto = '', tipo = '') { nodo.textContent = texto; nodo.className = 'aviso ' + tipo; nodo.hidden = !texto; }
// Evita envíos dobles y muestra los errores junto a la acción.
export async function ocupado(boton, nodoAviso, f, alFallar = e => e.message) {
  boton.disabled = true; aviso(nodoAviso);
  try { return await f(); } catch (e) { aviso(nodoAviso, alFallar(e), 'error'); console.error(e.code || e.name); } finally { boton.disabled = false; }
}
export function telefonoWhatsApp(t) {
  let n = String(t ?? '').replace(/\D/g, '');
  if (/^0\d{9}$/.test(n)) n = '593' + n.slice(1);
  return /^\d{10,15}$/.test(n) ? n : '';
}
export const enlaceWhatsApp = (numero, texto) => `https://wa.me/${numero}?text=${encodeURIComponent(texto)}`;
