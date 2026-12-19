// Gráficos SVG propios, sin bibliotecas externas. Cada uno incluye su tabla de datos.
import {h, s, tabla} from './ui.mjs';
export const COLOR = {principal: '#7a44b8', dorado: '#a87a0a', neutro: '#b9b3c4', proceso: '#c98f14', sinDato: '#e3deeb'};
const globo = h('div', {class: 'globo', role: 'tooltip', hidden: true});
const conGlobo = (nodo, texto) => {
  const ver = e => { if (!globo.isConnected) document.body.append(globo); globo.textContent = texto; globo.hidden = false; const c = nodo.getBoundingClientRect(); const x = e.clientX ?? c.left + c.width / 2, y = e.clientY ?? c.top; globo.style.left = Math.max(8, Math.min(x + 12, innerWidth - globo.offsetWidth - 8)) + 'px'; globo.style.top = Math.max(8, y - globo.offsetHeight - 10) + 'px'; };
  nodo.addEventListener('pointermove', ver); nodo.addEventListener('focus', ver);
  for (const t of ['pointerleave', 'blur']) nodo.addEventListener(t, () => { globo.hidden = true; });
  nodo.setAttribute('tabindex', '0'); nodo.setAttribute('role', 'img'); nodo.setAttribute('aria-label', texto);
  return nodo;
};
export function tarjeta(titulo, nota, grafico, cab, filas, ancho = false) {
  const vacio = !filas.length;
  return h('section', {class: 'tarjeta' + (ancho ? ' ancha' : '')}, h('h3', {}, titulo), nota && h('p', {class: 'nota'}, nota),
    vacio ? h('p', {class: 'vacio'}, 'Sin datos todavía') : grafico, !vacio && h('details', {}, h('summary', {}, 'Ver datos'), tabla(cab, filas)));
}
export const leyenda = pares => h('ul', {class: 'leyenda'}, pares.map(([t, c]) => h('li', {}, h('i', {style: `background:${c}`}), t)));

export function barrasH(datos, {unidad = 'estudiantes', color = COLOR.principal, max, formato = v => v} = {}) {
  const tope = max ?? Math.max(...datos.map(d => d[1]), 1);
  return h('div', {class: 'barras'}, datos.map(([n, v, extra]) => conGlobo(h('div', {class: 'barra'}, h('span', {class: 'b-nombre'}, n),
    h('span', {class: 'b-pista'}, h('span', {class: 'b-valor', style: `width:${v == null ? 0 : v / tope * 100}%;background:${color}`})), h('b', {}, v == null ? '—' : formato(v))),
  `${n}: ${v == null ? 'sin datos' : formato(v)} ${unidad}${extra ? ` (${extra})` : ''}`)));
}
export function columnas(datos, {unidad = 'respuestas'} = {}) {
  const tope = Math.max(...datos.map(d => d[1]), 1), A = 150;
  return s('svg', {viewBox: '0 0 360 200', class: 'svg'}, s('line', {x1: 10, x2: 350, y1: 170, y2: 170, class: 'eje'}), datos.map(([n, v], i) => {
    const w = 340 / datos.length, x = 10 + i * w + w / 2, al = v / tope * (A - 20), r = Math.min(4, al);
    return conGlobo(s('g', {}, s('rect', {x: x - w / 2, y: 10, width: w, height: 180, fill: 'transparent'}),
      s('path', {d: `M${x - 14} 170v${-(al - r)}q0 ${-r} ${r} ${-r}h${28 - 2 * r}q${r} 0 ${r} ${r}v${al - r}z`, fill: COLOR.principal}),
      s('text', {x, y: 163 - al, class: 'valor'}, v), s('text', {x, y: 188, class: 'rotulo'}, n)), `Nivel ${n}: ${v} ${unidad}`);
  }));
}
export function circular(partes, centro) {
  const total = partes.reduce((a, p) => a + p[1], 0), R = 70, C = 2 * Math.PI * R; let ang = 0;
  return h('div', {class: 'circular'}, s('svg', {viewBox: '0 0 200 200', class: 'dona'}, partes.filter(p => p[1]).map(([n, v, col]) => {
    const f = v / total, hueco = f < 1 ? 2 : 0;
    const g = s('circle', {cx: 100, cy: 100, r: R, fill: 'none', stroke: col, 'stroke-width': 30, 'stroke-dasharray': `${Math.max(f * C - hueco, 1)} ${C}`, transform: `rotate(${ang * 360 - 90} 100 100)`});
    ang += f; return conGlobo(g, `${n}: ${v} (${Math.round(f * 100)} %)`);
  }), s('text', {x: 100, y: 102, class: 'centro'}, centro[0]), s('text', {x: 100, y: 122, class: 'rotulo'}, centro[1])),
  h('ul', {class: 'leyenda vertical'}, partes.map(([n, v, c]) => h('li', {}, h('i', {style: `background:${c}`}), n, h('b', {}, v)))));
}
export function apilada(partes) {
  const total = partes.reduce((a, p) => a + p[1], 0);
  return h('div', {}, h('div', {class: 'apilada'}, partes.filter(p => p[1]).map(([n, v, c]) => conGlobo(h('span', {style: `flex:${v};background:${c}`}), `${n}: ${v} (${Math.round(v / total * 100)} %)`))),
    h('ul', {class: 'leyenda'}, partes.map(([n, v, c]) => h('li', {}, h('i', {style: `background:${c}`}), `${n} `, h('b', {}, v)))));
}
// Una barra al 100 % por fila. filas: [{nombre, total, partes: [[nombre, valor, color]], rotulo}]
export function apiladas(filas) {
  if (!filas.length) return h('div');
  return h('div', {}, leyenda(filas[0].partes.map(([n, , c]) => [n, c])), h('div', {class: 'barras'}, filas.map(f => h('div', {class: 'barra ancha-fila'}, h('span', {class: 'b-nombre'}, f.nombre),
    h('span', {class: 'b-cien'}, f.partes.filter(p => p[1]).map(([n, v, c]) => conGlobo(h('span', {style: `flex:${v};background:${c}`}), `${f.nombre} · ${n}: ${v} de ${f.total} (${Math.round(v / f.total * 100)} %)`))), h('b', {}, f.rotulo)))));
}
export function lineas(puntos, series) {
  const W = 720, H = 240, x0 = 40, x1 = 700, y0 = 200, y1 = 20;
  const max = Math.max(...puntos.flatMap(p => series.map(q => p[q.clave])), 4), paso = Math.ceil(max / 4), tope = paso * 4;
  const X = i => x0 + i * (x1 - x0) / (puntos.length - 1), Y = v => y0 - v / tope * (y0 - y1);
  const mes = m => new Date(m + '-15T12:00:00Z').toLocaleDateString('es-EC', {month: 'short', timeZone: 'UTC'});
  return h('div', {}, leyenda(series.map(q => [q.nombre, q.color])), h('div', {class: 'desliza'}, s('svg', {viewBox: `0 0 ${W} ${H}`, class: 'svg'},
    [0, 1, 2, 3, 4].map(i => [s('line', {x1: x0, x2: x1, y1: Y(i * paso), y2: Y(i * paso), class: i ? 'guia' : 'eje'}), s('text', {x: x0 - 8, y: Y(i * paso) + 4, class: 'rotulo fin'}, i * paso)]),
    series.map(q => s('polyline', {points: puntos.map((p, i) => `${X(i)},${Y(p[q.clave])}`).join(' '), fill: 'none', stroke: q.color, 'stroke-width': 2, 'stroke-linejoin': 'round'})),
    puntos.map((p, i) => conGlobo(s('g', {class: 'punto'}, s('rect', {x: X(i) - 28, y: y1, width: 56, height: y0 - y1 + 30, fill: 'transparent'}), s('line', {x1: X(i), x2: X(i), y1, y2: y0, class: 'cruz'}),
      series.map(q => s('circle', {cx: X(i), cy: Y(p[q.clave]), r: 4, fill: q.color, stroke: '#fff', 'stroke-width': 2})), s('text', {x: X(i), y: 222, class: 'rotulo'}, mes(p.mes))),
    `${p.mes} · ` + series.map(q => `${q.nombre}: ${p[q.clave]}`).join(' · '))))));
}
