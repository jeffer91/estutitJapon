// Cálculos puros sobre los datos del expediente.
import {ESTADOS, INTENCIONES, SIN_MODALIDAD, GRADUADO, REQUISITOS, MOTIVOS, MODALIDADES, SIN_INTERES, ASPECTOS, RECUPERACION, EXPEDIENTE_TODOS as EXPEDIENTE, ESTADOS_REQUISITO as DECLARA, ASPECTOS_ACTUALES, IMPEDIMENTOS, TRAMITES, espera, hoy} from './catalogo.mjs?v=23';
import {CURSOS, EJES, NIVELES_INGLES, TITULACION, situacionIngles, situacionEjes, modalidadCursada} from './matriz.mjs?v=23';
import {difiere} from './mensaje.mjs?v=23';
import {SITUACION, situacionMatricula} from './archivos.mjs?v=23';
import {cumpleDocumento, resumenDocs} from './titulacion.mjs?v=23';
export const fechaLocal = ms => ms ? new Date(ms).toLocaleDateString('en-CA', {timeZone: 'America/Guayaquil'}) : '';

export const METAS = {practicas: 240, vinculacion: 96}; // horas exigidas por la malla
export const REQ = {niveles: 'Malla aprobada', practicas: 'Prácticas (240 h)', vinculacion: 'Vinculación (96 h)', ingles: 'Inglés B1', ejes: 'Ejes transversales', carpeta: 'Carpeta'};
// Situación de cada requisito: completo, proceso, cero o sin (el Excel no trae el dato).
function situacion(p, s, practicas, vinculacion, ingles, ejes) {
  const n = (p.nivelesAprobados || '').split(', '), horas = x => !x ? 'sin' : x.completa ? 'completo' : x.horas > 0 ? 'proceso' : 'cero';
  return {niveles: !p.nivelesAprobados ? 'sin' : ['I', 'II', 'III', 'IV'].every(x => n.includes(x)) ? 'completo' : n[0] === 'Ninguno' ? 'cero' : 'proceso', practicas: horas(practicas), vinculacion: horas(vinculacion), ingles: ingles.fase, ejes: ejes.fase, carpeta: s.carpeta ? 'completo' : 'cero'};
}
const cumpleFiltro = (sit, f) => !f || (f === 'si' ? sit === 'completo' : f === 'no' ? sit !== 'completo' : sit === f);
const avanceHoras = (v, meta) => v === '' || v == null ? null : {horas: Number(v), meta, completa: Number(v) >= meta};

// Une ficha, última respuesta y seguimiento. Para el estado prevalece lo más reciente entre encuesta y administración.
export function unir({perfiles, respuestas, seguimiento}, dia = hoy()) {
  const ultima = {}, cuantas = {};
  for (const r of Object.values(respuestas)) {
    cuantas[r.cedula] = (cuantas[r.cedula] || 0) + 1;
    if (!ultima[r.cedula] || r.fecha > ultima[r.cedula].fecha) ultima[r.cedula] = r;
  }
  const periodoMatriz = Object.values(perfiles).reduce((m, p) => p.matricula?.periodo > m ? p.matricula.periodo : m, '');
  return Object.values(perfiles).map(p => {
    const r = ultima[p.cedula] ?? null, s = seguimiento[p.cedula] ?? {recuperacion: 1, hitos: {}};
    const manda = s.estadoTitulacion && (s.estadoTitulacion === GRADUADO || !r || s.estadoFecha > r.fecha);
    const practicas = avanceHoras(p.horasPracticas, METAS.practicas), vinculacion = avanceHoras(p.horasVinculacion, METAS.vinculacion);
    const ingles = situacionIngles(p.cursos), ejes = situacionEjes(p.cursos), titulacion = modalidadCursada(p.cursos);
    // Lo que ya consta como cumplido deja de contar como pendiente, aunque el estudiante lo haya marcado.
    const req = situacion(p, s, practicas, vinculacion, ingles, ejes), faltan = Object.keys(REQ).filter(r => req[r] !== 'completo');
    const cumplidos = [s.carpeta && 'No completé mi carpeta de graduación', practicas?.completa && 'Prácticas preprofesionales', vinculacion?.completa && 'Vinculación con la sociedad', ingles.fase === 'completo' && 'Inglés o segunda lengua', ejes.fase === 'completo' && 'Ejes transversales'];
    const estado = manda ? s.estadoTitulacion : r?.estado ?? null;
    // Si administración cambió el estado, las fechas de la respuesta anterior ya no miden la espera actual.
    const e = r && estado === r.estado ? espera(r, dia) : null;
    return {
      ...p, extranjero: !!p.documento, documento: p.documento || p.cedula, nombre: `${p.apellidos} ${p.nombres}`.trim(), r, s, estado, estadoTexto: estado === GRADUADO ? 'Graduado' : ESTADOS[estado] ?? 'Sin información',
      graduado: estado === GRADUADO, motivos: estado === GRADUADO ? [] : (r?.motivos ?? []).filter(m => !cumplidos.includes(m)), practicas, vinculacion, ingles, ejes, titulacion, situacion: situacionMatricula(p, periodoMatriz), periodoMatriz, req, faltan, listo: !faltan.length,
      modalidad: s.modalidad || titulacion?.nombre || p.modalidadTitulacion || r?.modalidad || '', intencion: estado === GRADUADO ? '' : r?.intencion ?? '',
      espera: e, respuestas: cuantas[p.cedula] || 0, fechaRespuesta: fechaLocal(r?.fecha), recuperacion: s.recuperacion || 1
    };
  }).sort((a, b) => a.nombre.localeCompare(b.nombre, 'es'));
}

const declaracionGraduacion = r => !r ? null : r.versionEncuesta === 23 ? r.graduadoDeclarado : r.estado === GRADUADO ? true : r.estado >= 2 && r.estado <= 8 ? false : null;
const eligio = e => !!e.modalidad && e.modalidad !== SIN_MODALIDAD;
export function filtrar(lista, f) {
  const igual = (v, x) => !x || v === x;
  const q = (f.texto || '').normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase().trim();
  return lista.filter(e => igual(e.carrera, f.carrera) && igual(e.sede, f.sede) && igual(e.periodo, f.periodo) && igual(e.nivel, f.nivel) && (!f.modalidad || (f.modalidad === 'sin' ? !eligio(e) : f.modalidad === 'con' ? eligio(e) : e.modalidad === f.modalidad))
    && Object.keys(REQ).every(r => cumpleFiltro(e.req[r], f[r])) && (!f.listo || (f.listo === 'si') === e.listo) && (!f.falta || (e.faltan.length === 1 && e.faltan[0] === f.falta))
    && igual(e.situacion, f.situacion) && (!f.saldo || !!e.matricula?.saldo) && cumpleDocumento(e, f.documento) && (!f.difiere || Object.keys(EXPEDIENTE).some(k => (f.difiere === 'si' || f.difiere === k) && difiere(e, k)))
    && (!f.graduacionDeclarada || declaracionGraduacion(e.r) === (f.graduacionDeclarada === 'si')) && (!f.impedimento || e.r?.impedimento === f.impedimento) && (!f.ayuda || e.r?.necesitaAyuda === true) && (!f.tramite || e.r?.tramitePendiente === f.tramite)
    && (!f.respondio || (f.respondio === 'si') === !!e.r) && (!f.invitado || !!e.s.invitado)
    && (!f.estado || (f.estado === 'sin' ? !e.estado : e.estado === Number(f.estado)))
    && (!f.requisito || e.motivos.includes(f.requisito)) && igual(e.intencion, f.intencion)
    && (!f.recuperacion || e.recuperacion === Number(f.recuperacion))
    && (!f.desde || (e.fechaRespuesta && e.fechaRespuesta >= f.desde)) && (!f.hasta || (e.fechaRespuesta && e.fechaRespuesta <= f.hasta))
    && (!f.dias || (e.espera && e.espera.dias >= Number(f.dias)))
    && (!f.contacto || (e.s.proximoContacto && e.s.proximoContacto <= f.contacto))
    && (!q || (e.nombre + ' ' + e.nombres + ' ' + e.apellidos + ' ' + e.documento).normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase().includes(q)));
}

export const tieneRequisitos = e => !e.graduado && (e.r?.versionEncuesta === 23 ? ['requisitos', 'ambos'].includes(e.r.impedimento) || e.motivos.some(m => REQUISITOS.includes(m) && m !== 'Requisito de titulación pendiente') : e.estado === 1 || e.motivos.some(m => REQUISITOS.includes(m)));
const contar = (lista, f) => { const n = new Map(); for (const x of lista) for (const k of [f(x)].flat()) if (k) n.set(k, (n.get(k) || 0) + 1); return n; };
const media = a => a.length ? a.reduce((s, x) => s + x, 0) / a.length : null;
const ordenar = m => [...m].sort((a, b) => b[1] - a[1] || a[0].localeCompare(b[0], 'es'));

const FASES = ['completo', 'proceso', 'cero', 'sin'];
const porFase = (l, r) => Object.fromEntries(FASES.map(f => [f, l.filter(e => e.req[r] === f).length]));
const todos = l => Object.fromEntries(Object.keys(REQ).map(r => [r, porFase(l, r)]));
const porSituacion = l => Object.fromEntries(Object.keys(SITUACION).map(k => [k, l.filter(e => e.situacion === k).length]));
export function calcular(lista) {
  const con = lista.filter(e => e.r), grad = lista.filter(e => e.graduado), noGrad = lista.filter(e => e.estado && !e.graduado);
  const sat = con.filter(e => e.r.satisfaccion).map(e => e.r), nps = sat.map(r => r.nps).filter(n => Number.isInteger(n) && n >= 0 && n <= 10);
  const prom = nps.filter(n => n >= 9).length, det = nps.filter(n => n <= 6).length;
  const procesos = new Map();
  for (const e of lista) if (e.espera) procesos.set(e.espera.proceso, [...(procesos.get(e.espera.proceso) || []), e.espera.dias]);
  const motivos = contar(noGrad, e => e.motivos), modal = contar(lista, e => e.modalidad), general = contar(sat, r => String(r.satisfaccion.general));
  return {
    graduadosDeclarados: con.filter(e => declaracionGraduacion(e.r) === true).length,
    noGraduadosDeclarados: con.filter(e => declaracionGraduacion(e.r) === false).length,
    sinGraduacionDeclarada: con.filter(e => declaracionGraduacion(e.r) === null).length,
    impedimentos: Object.entries(IMPEDIMENTOS).map(([id, t]) => [t, con.filter(e => e.r.impedimento === id).length]),
    tramites: Object.entries(TRAMITES).map(([id, t]) => [t, con.filter(e => e.r.tramitePendiente === id).length]),
    incorporados: con.filter(e => e.r.tituloEstado === 'incorporado').length,
    ayuda: con.filter(e => e.r.necesitaAyuda === true).length,
    total: lista.length, respondidas: con.length, graduados: grad.length, noGraduados: noGrad.length,
    sinInformacion: lista.length - grad.length - noGrad.length,
    requisitos: lista.filter(tieneRequisitos).length,
    req: todos(lista), listos: lista.filter(e => e.listo).length, conPendientes: lista.filter(e => !e.listo).length,
    cumplidos: Array.from({length: Object.keys(REQ).length + 1}, (_, n) => lista.filter(e => Object.keys(REQ).length - e.faltan.length === n).length),
    nivelesIngles: [...NIVELES_INGLES].reverse().map(k => CURSOS[k].replace('Inglés ', '')).map(n => [n, lista.filter(e => e.ingles.nivel === n).length]),
    ejesAprobados: EJES.map(k => [CURSOS[k], lista.filter(e => e.ejes.aprobados.includes(k)).length]),
    titulacion: TITULACION.map(k => [CURSOS[k], ...['aprobado', 'curso', 'reprobado'].map(x => lista.filter(e => e.cursos?.[k]?.e === x).length)]),
    faltaSolo: Object.keys(REQ).map(r => [r, lista.filter(e => e.faltan.length === 1 && e.faltan[0] === r).length]),
    porCarrera: ordenar(contar(lista, e => e.carrera)).map(([carrera, total]) => { const l = lista.filter(e => e.carrera === carrera); return {carrera, total, listos: l.filter(e => e.listo).length, situacion: porSituacion(l), docs: resumenDocs(l), ...todos(l)}; }),
    declarado: Object.entries(EXPEDIENTE).map(([id, q]) => ({id, nombre: q.nombre, ...Object.fromEntries(Object.keys(DECLARA).map(d => [d, lista.filter(e => e.r?.requisitos?.[id] === d).length])), difieren: lista.filter(e => difiere(e, id)).length})), difieren: lista.filter(e => Object.keys(EXPEDIENTE).some(k => difiere(e, k))).length,
    docs: resumenDocs(lista), situacion: porSituacion(lista), periodoMatriz: lista[0]?.periodoMatriz ?? '', conSaldo: lista.filter(e => e.matricula?.saldo).length,
    sinModalidad: lista.filter(e => !eligio(e)).length, invitados: lista.filter(e => e.s.invitado).length,
    estados: ordenar(contar(lista, e => e.estado && ESTADOS[e.estado])), intenciones: (m => INTENCIONES.map(i => [i, m.get(i) || 0]).filter(x => x[1]))(contar(noGrad, e => e.intencion)),
    esperaDefensa: lista.filter(e => e.estado === 4).length, esperaIncorporacion: lista.filter(e => e.estado === 6).length,
    interesados: noGrad.filter(e => e.intencion && e.intencion !== SIN_INTERES).length,
    satisfaccion: media(sat.map(r => r.satisfaccion.general).filter(Number.isFinite)), evaluaciones: sat.length,
    nps: nps.length ? Math.round((prom - det) / nps.length * 100) : null,
    grupos: {promotores: prom, pasivos: nps.length - prom - det, detractores: det},
    carreras: ordenar(contar(lista, e => e.carrera)),
    motivos: ordenar(new Map(MOTIVOS.map(m => [m.nombre, motivos.get(m.nombre) || 0]).filter(x => x[1]))),
    modalidades: MODALIDADES.map(m => [m, modal.get(m) || 0]),
    niveles: [1, 2, 3, 4, 5].map(n => [String(n), general.get(String(n)) || 0]),
    aspectos: Object.entries(ASPECTOS_ACTUALES).map(([k, n]) => [n, media(sat.map(r => r.satisfaccion[k]).filter(Number.isFinite))]),
    esperas: [...procesos].map(([p, d]) => [p, Math.round(media(d)), d.length]).sort((a, b) => b[1] - a[1]),
    evolucion: evolucion(lista),
    etapas: Object.entries(RECUPERACION).map(([n, t]) => [t, lista.filter(e => e.recuperacion === Number(n)).length])
  };
}

// Acumulado mensual de estudiantes contactados (etapa 3 o superior) y graduados, últimos 12 meses.
export function evolucion(lista, dia = hoy()) {
  const mes = (e, minimo) => { const t = Object.entries(e.s.hitos || {}).filter(([n]) => Number(n) >= minimo).map(([, v]) => v); return t.length ? fechaLocal(Math.min(...t)).slice(0, 7) : null; };
  const a = lista.map(e => mes(e, 3)).filter(Boolean), g = lista.map(e => mes(e, 9)).filter(Boolean);
  const [y, m] = dia.split('-').map(Number);
  return Array.from({length: 12}, (_, i) => {
    const k = new Date(Date.UTC(y, m - 12 + i, 1)).toISOString().slice(0, 7);
    return {mes: k, contactados: a.filter(x => x <= k).length, graduados: g.filter(x => x <= k).length};
  });
}

