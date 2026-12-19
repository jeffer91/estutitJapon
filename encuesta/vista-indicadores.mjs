// Indicadores por apartados, con menú lateral. Recibe los datos ya filtrados y cómo abrir la lista de estudiantes.
import {h, tabla, selector} from './ui.mjs';
import * as G from './graficos.mjs?v=14';
import {REQ} from './indicadores.mjs?v=22';
import {DOCS} from './titulacion.mjs?v=22';
import {SITUACION} from './archivos.mjs?v=22';
const C = G.COLOR, entero = n => n == null ? '—' : n.toLocaleString('es-EC');
const decimal = n => n == null ? '—' : n.toLocaleString('es-EC', {minimumFractionDigits: 1, maximumFractionDigits: 1});
const pct = (n, t) => t ? Math.round(n / t * 100) : 0;
const FASES = {completo: C.principal, proceso: C.proceso, cero: C.neutro, sin: C.sinDato};
const NOMBRES = {niveles: ['Malla completa', 'Le faltan niveles', 'Ningún nivel aprobado', 'Sin dato'], practicas: ['Completas', 'En proceso', 'Sin horas', 'Sin dato'], vinculacion: ['Completa', 'En proceso', 'Sin horas', 'Sin dato'], ingles: ['B1 aprobado', 'En proceso', 'Reprobado', 'Sin dato'], ejes: ['Los 3 aprobados', 'En proceso', 'Reprobados', 'Sin dato'], carpeta: ['Entregada', '', 'Pendiente', '']};
export const APARTADOS = [
  ['General', {resumen: 'Resumen', carrera: 'Por carrera', requisito: 'Por requisito', matricula: 'Matrícula actual'}],
  ['Requisitos', {practicas: 'Prácticas (240 h)', vinculacion: 'Vinculación (96 h)', ingles: 'Inglés', ejes: 'Ejes transversales', carpeta: 'Carpeta y malla', documentos: 'Documentos que faltan'}],
  ['Titulación', {modalidades: 'Modalidades', proceso: 'Proceso y tiempos'}],
  ['Encuesta', {encuesta: 'Respuestas', satisfaccion: 'Satisfacción'}]
];

export function vistaIndicadores({k, apartado, cambiar, abrir}) {
  const T = k.total, est = ['', 'Estudiantes'];
  // Con un filtro, la cifra abre la lista de esos estudiantes.
  const kpi = (t, v, nota, filtro) => { const cont = [h('span', {}, t), h('b', {}, typeof v === 'number' ? entero(v) : v), h('small', {}, nota || '')];
    return filtro && v ? h('button', {type: 'button', class: 'kpi abre', title: 'Ver estos estudiantes', onclick: () => abrir(filtro)}, cont, h('small', {class: 'ver'}, 'Ver lista')) : h('div', {class: 'kpi'}, cont); };
  const kpis = (...x) => h('div', {class: 'kpis cuatro'}, x), graficos = (...x) => h('div', {class: 'graficos'}, x.filter(Boolean));
  const fases = r => Object.keys(FASES).map((f, i) => [f, NOMBRES[r][i], k.req[r][f], FASES[f]]).filter(x => x[1] && (x[0] !== 'sin' || x[2]));
  const porCarrera = r => { const f = fases(r); return G.tarjeta(`${REQ[r]} por carrera`, 'Cada barra es el 100 % de la carrera. A la derecha, cuántos cumplen.',
    G.apiladas(k.porCarrera.map(c => ({nombre: c.carrera, total: c.total, partes: f.map(([id, n, , color]) => [n, c[r][id], color]), rotulo: `${entero(c[r].completo)} de ${entero(c.total)}`}))), ['Carrera', ...f.map(x => x[1]), 'Total'], k.porCarrera.map(c => [c.carrera, ...f.map(([id]) => c[r][id]), c.total]), true); };
  const tarjetaFases = r => { const f = fases(r); return kpis(...f.map(([id, n, v]) => kpi(n, v, `${pct(v, T)} % del total`, {[r]: id}))); };

  const sinDato = h('p', {class: 'nota'}, '«Sin dato» significa que no aparece en las matrices de cursos que has subido; pudo aprobarlo en otro período.');
  const contenido = {
    resumen: () => [kpis(kpi('Estudiantes en titulación', T, 'en 4.º nivel o en la matriz de titulación'), kpi('Listos para titularse', k.listos, `${pct(k.listos, T)} % del total`, {listo: 'si'}), kpi('Con algo pendiente', k.conPendientes, `${pct(k.conPendientes, T)} % del total`, {listo: 'no'}), kpi('Encuestas respondidas', k.respondidas, `${pct(k.respondidas, T)} % del total`, {respondio: 'si'})),
      h('p', {class: 'nota'}, 'Listo para titularse: malla aprobada, 240 h de prácticas, 96 h de vinculación, inglés B1, los 3 ejes transversales y carpeta entregada.'),
      graficos(G.tarjeta('Cuántos cumplen cada requisito', `Sobre ${entero(T)} estudiantes`, G.barrasH(Object.keys(REQ).map(r => [REQ[r], k.req[r].completo, `${pct(k.req[r].completo, T)} %`]), {max: T || 1}), ['Requisito', 'Cumplen', 'No cumplen'], T ? Object.keys(REQ).map(r => [REQ[r], k.req[r].completo, T - k.req[r].completo]) : []),
        G.tarjeta('Estudiantes por carrera', '', G.barrasH(k.carreras), ['Carrera', est[1]], k.carreras))],
    carrera: () => [h('section', {class: 'tarjeta'}, h('h3', {}, 'Avance por carrera'), h('p', {class: 'nota'}, `Son ${entero(T)} estudiantes, inscritos en 4.º nivel o registrados en la matriz de titulación. Cada columna dice cuántos de ellos cumplen el requisito; pulsa una cifra para ver a quienes les falta. «Malla aprobada» significa que ya aprobaron los 4 niveles.`),
      T ? tabla(['Carrera', 'Estudiantes', ...Object.values(REQ), 'Listos'], k.porCarrera.map(c => [h('b', {}, c.carrera), h('button', {type: 'button', class: 'enlace', onclick: () => abrir({carrera: c.carrera})}, entero(c.total)),
        ...Object.keys(REQ).map(r => h('button', {type: 'button', class: 'celda', title: `Ver a los ${c.total - c[r].completo} que no cumplen`, disabled: c.total === c[r].completo, onclick: () => abrir({carrera: c.carrera, [r]: 'no'})}, h('span', {}, h('b', {}, entero(c[r].completo)), ` · ${pct(c[r].completo, c.total)} %`), h('span', {class: 'f-pista', 'aria-hidden': 'true'}, h('i', {style: `width:${pct(c[r].completo, c.total)}%;background:${C.principal}`})))),
        c.listos ? h('button', {type: 'button', class: 'enlace', onclick: () => abrir({carrera: c.carrera, listo: 'si'})}, entero(c.listos)) : '0'])) : h('p', {class: 'vacio'}, 'Sin datos todavía'))],
    requisito: () => [kpis(...Object.keys(REQ).map(r => kpi(`No cumplen: ${REQ[r]}`, T - k.req[r].completo, `${pct(T - k.req[r].completo, T)} % del total`, {[r]: 'no'}))),
      graficos(G.tarjeta('Cuántos requisitos cumplen', `De los ${k.cumplidos.length - 1} requisitos`, G.barrasH(k.cumplidos.map((n, i, a) => [i === a.length - 1 ? `Los ${i}` : i === 0 ? 'Ninguno' : `${i} de ${a.length - 1}`, n])), ['Requisitos', est[1]], T ? k.cumplidos.map((n, i) => [i, n]) : []),
        G.tarjeta('Les falta solo uno', 'Los más cercanos a titularse', G.barrasH(k.faltaSolo.map(([r, n]) => [REQ[r], n])), ['Requisito que falta', est[1]], k.faltaSolo.some(x => x[1]) ? k.faltaSolo.map(([r, n]) => [REQ[r], n ? h('button', {type: 'button', class: 'enlace', onclick: () => abrir({falta: r})}, `${n} · ver lista`) : 0]) : []))],
    matricula: () => !k.periodoMatriz ? [h('p', {class: 'vacio'}, 'Sube la «Matriz general de estudiantes registrados por período» en Importar para saber quién está matriculado.')]
      : [h('p', {class: 'nota'}, `Según la matriz del período ${k.periodoMatriz}. Quienes no están matriculados y tienen el nivel IV aprobado pueden haber terminado sin graduarse.`),
        kpis(...Object.entries(SITUACION).filter(([id]) => id !== 'sin').map(([id, t]) => kpi(t, k.situacion[id], `${pct(k.situacion[id], T)} % del total`, {situacion: id})), kpi('Con saldo pendiente', k.conSaldo, 'solo como aviso; cambia a diario', {saldo: 'si'})),
        h('section', {class: 'tarjeta'}, h('h3', {}, 'Por carrera'), tabla(['Carrera', ...Object.entries(SITUACION).filter(([id]) => id !== 'sin').map(x => x[1]), 'Total'], k.porCarrera.map(c => [h('b', {}, c.carrera), ...Object.keys(SITUACION).filter(id => id !== 'sin').map(id => c.situacion[id] ? h('button', {type: 'button', class: 'enlace', onclick: () => abrir({carrera: c.carrera, situacion: id})}, entero(c.situacion[id])) : '0'), entero(c.total)])))],
    practicas: () => [tarjetaFases('practicas'), porCarrera('practicas')],
    vinculacion: () => [tarjetaFases('vinculacion'), porCarrera('vinculacion')],
    ingles: () => [sinDato, tarjetaFases('ingles'), graficos(G.tarjeta('Nivel más alto aprobado', 'Se exige B1', G.barrasH(k.nivelesIngles), ['Nivel', est[1]], k.nivelesIngles.some(x => x[1]) ? k.nivelesIngles : [], true)), porCarrera('ingles')],
    ejes: () => [sinDato, tarjetaFases('ejes'), graficos(G.tarjeta('Cuántos aprobaron cada eje', '', G.barrasH(k.ejesAprobados, {max: T || 1}), ['Eje', est[1]], k.ejesAprobados.some(x => x[1]) ? k.ejesAprobados : [], true)), porCarrera('ejes')],
    carpeta: () => [h('h3', {}, 'Carpeta de graduación'), tarjetaFases('carpeta'), porCarrera('carpeta'), h('h3', {}, 'Malla aprobada'), tarjetaFases('niveles'), porCarrera('niveles')],
    documentos: () => !k.docs.revisado ? [h('p', {class: 'vacio'}, 'Sube la matriz de titulación que lleva la coordinación en Importar para ver qué documentos le faltan a cada estudiante.')]
      : [h('p', {class: 'nota'}, `Según las observaciones escritas a mano en la matriz de titulación. Hay revisión de ${entero(k.docs.revisado)} de ${entero(T)} estudiantes; del resto no se sabe.`),
        kpis(...[['alguno', 'Les falta algún documento'], ['uno', 'Les falta solo uno'], ['tramite', 'B1 aprobado, falta el certificado'], ['materias', 'Con materias por aprobar']].map(([id, t]) => kpi(t, k.docs[id], `${pct(k.docs[id], k.docs.revisado)} % de los revisados`, {documento: id}))),
        graficos(G.tarjeta('Qué documento falta más', `Sobre ${entero(k.docs.revisado)} revisados`, G.barrasH(Object.entries(DOCS).map(([id, t]) => [t, k.docs[id]]).sort((a, b) => b[1] - a[1])), ['Documento', est[1]], Object.entries(DOCS).map(([id, t]) => [t, k.docs[id] ? h('button', {type: 'button', class: 'enlace', onclick: () => abrir({documento: id})}, `${k.docs[id]} · ver lista`) : 0]), true)),
        h('section', {class: 'tarjeta'}, h('h3', {}, 'Por carrera'), tabla(['Carrera', 'Revisados', ...Object.values(DOCS)], k.porCarrera.filter(c => c.docs.revisado).map(c => [h('b', {}, c.carrera), entero(c.docs.revisado), ...Object.keys(DOCS).map(id => c.docs[id] ? h('button', {type: 'button', class: 'enlace', onclick: () => abrir({carrera: c.carrera, documento: id})}, entero(c.docs[id])) : '0')])))],
    modalidades: () => [kpis(kpi('Con modalidad', T - k.sinModalidad, `${pct(T - k.sinModalidad, T)} % del total`, {modalidad: 'con'}), kpi('Sin modalidad', k.sinModalidad, `${pct(k.sinModalidad, T)} % del total`, {modalidad: 'sin'})),
      graficos(G.tarjeta('Tipos de titulación', '', G.barrasH(k.modalidades), ['Modalidad', est[1]], k.modalidades.some(x => x[1]) ? k.modalidades.map(([m, n]) => [m, n ? h('button', {type: 'button', class: 'enlace', onclick: () => abrir({modalidad: m})}, `${n} · ver lista`) : 0]) : [], true),
        G.tarjeta('Cursos de titulación', 'Según las matrices de cursos', k.titulacion.some(x => x[1] + x[2] + x[3]) && tabla(['Curso', 'Aprobado', 'En curso', 'Reprobado'], k.titulacion), ['Curso', 'Aprobado', 'En curso', 'Reprobado'], k.titulacion.some(x => x[1] + x[2] + x[3]) ? k.titulacion : [], true))],
    proceso: () => [kpis(kpi('En espera de defensa', k.esperaDefensa, 'según su estado', {estado: '4'}), kpi('En espera de incorporación', k.esperaIncorporacion, 'según su estado', {estado: '6'}), kpi('Graduados', k.graduados, `${pct(k.graduados, T)} % del total`, {estado: '9'}), kpi('Sin información de estado', k.sinInformacion, 'no responden ni se registró', {estado: 'sin'})),
      graficos(G.tarjeta('Estado de titulación', '', G.barrasH(k.estados), ['Estado', est[1]], k.estados), G.tarjeta('Días de espera por proceso', 'Promedio de días', G.barrasH(k.esperas.map(([a, b, n]) => [a, b, `${n} ${n === 1 ? 'estudiante' : 'estudiantes'}`]), {unidad: 'días'}), ['Proceso', 'Días', 'Estudiantes'], k.esperas),
        G.tarjeta('Etapas de seguimiento', '', G.barrasH(k.etapas), ['Etapa', est[1]], T ? k.etapas : [], true),
        G.tarjeta('Evolución', 'Acumulado mensual. Contactados: alcanzaron la etapa 3 o una posterior.', G.lineas(k.evolucion, [{nombre: 'Contactados', clave: 'contactados', color: C.principal}, {nombre: 'Graduados', clave: 'graduados', color: C.dorado}]), ['Mes', 'Contactados', 'Graduados'], k.evolucion.some(p => p.contactados) ? k.evolucion.map(p => [p.mes, p.contactados, p.graduados]) : [], true))],
    encuesta: () => [kpis(kpi('Invitados por correo', k.invitados, `${pct(k.invitados, T)} % del total`, {invitado: 'si'}), kpi('Respondieron', k.respondidas, `${pct(k.respondidas, T)} % del total`, {respondio: 'si'}), kpi('Faltan por responder', T - k.respondidas, `${pct(T - k.respondidas, T)} % del total`, {respondio: 'no'}), kpi('No coincide con los registros', k.difieren, 'en al menos un requisito', {difiere: 'si'})),
      k.declarado.some(x => x.cumplido + x.proceso + x.pendiente) ? h('section', {class: 'tarjeta'}, h('h3', {}, 'Lo que declaran los estudiantes'), tabla(['Requisito', 'Cumplido', 'En proceso', 'Pendiente', 'No aplica', 'No coincide con los registros'], k.declarado.map(x => [h('b', {}, x.nombre), entero(x.cumplido), entero(x.proceso), entero(x.pendiente), x.na || '', x.difieren ? h('button', {type: 'button', class: 'enlace', onclick: () => abrir({difiere: x.id})}, entero(x.difieren)) : '0']))) : h('p', {class: 'vacio'}, 'Todavía no hay respuestas de la encuesta de requisitos.'),
      graficos(G.tarjeta('Qué les falta, según ellos', 'Un estudiante puede señalar varios requisitos.', G.barrasH(k.motivos), ['Motivo', est[1]], k.motivos), k.intenciones.length > 0 && G.tarjeta('Cuándo desean culminar', '', G.barrasH(k.intenciones), ['Intención', est[1]], k.intenciones))],
    satisfaccion: () => [kpis(kpi('Satisfacción promedio', decimal(k.satisfaccion), 'sobre 5'), kpi('Índice NPS', k.nps == null ? '—' : String(k.nps), 'de −100 a 100'), kpi('Evaluaciones', k.evaluaciones, 'incorporados y graduados')),
      graficos(G.tarjeta('Satisfacción general', '1: muy insatisfecho · 5: muy satisfecho', G.columnas(k.niveles), ['Nivel', 'Respuestas'], k.evaluaciones ? k.niveles : []), G.tarjeta('Satisfacción por aspecto', 'Promedio sobre 5', G.barrasH(k.aspectos, {max: 5, formato: decimal, unidad: 'sobre 5'}), ['Aspecto', 'Promedio'], k.evaluaciones ? k.aspectos.map(([a, b]) => [a, decimal(b)]) : []),
        G.tarjeta('Recomendación (NPS)', 'Promotores: 9-10 · Pasivos: 7-8 · Detractores: 0-6', G.apilada([['Promotores', k.grupos.promotores, C.principal], ['Pasivos', k.grupos.pasivos, C.neutro], ['Detractores', k.grupos.detractores, C.dorado]]), ['Grupo', 'Respuestas'], k.nps == null ? [] : [['Promotores', k.grupos.promotores], ['Pasivos', k.grupos.pasivos], ['Detractores', k.grupos.detractores]], true))]
  };
  const titulo = APARTADOS.map(x => x[1][apartado]).find(Boolean);
  const lateral = h('div', {class: 'lateral', role: 'navigation', 'aria-label': 'Apartados de indicadores'}, APARTADOS.map(([g, x]) => h('div', {}, h('span', {}, g), Object.entries(x).map(([id, t]) => h('button', {type: 'button', 'aria-current': id === apartado && 'page', onclick: () => cambiar(id)}, t)))));
  const movil = h('label', {class: 'campo lateral-movil'}, h('span', {}, 'Apartado'), selector({onchange: ev => cambiar(ev.target.value)}, APARTADOS.flatMap(x => Object.entries(x[1])), null, apartado));
  return h('div', {class: 'con-lateral'}, lateral, h('div', {class: 'apartado'}, movil, h('h2', {}, titulo), contenido[apartado]()));
}
