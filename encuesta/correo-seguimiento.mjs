// Cola de invitaciones: las respuestas y los graduados nunca son destinatarios.
import {hoy, RECUPERACION, ETAPAS_MODALIDAD, TRAMITES, ESTADOS_REQUISITO} from './catalogo.mjs?v=23';
import {loQueFalta, consta, difiere} from './mensaje.mjs?v=23';
const NOMBRES = {malla:'Malla curricular', practicas:'Prácticas', vinculacion:'Vinculación', ingles:'Inglés', ejes:'Ejes transversales', adeudar:'No adeudar', libro:'Donación del libro', carpeta:'Carpeta de graduación', titulacion:'Titulación', convalidacion:'Convalidación', medico:'Certificado médico'};
const base = ['malla','practicas','vinculacion','ingles','ejes','adeudar','libro','carpeta','titulacion'];
export function gruposCorreo(lista, direccion, dia = hoy()) {
  const normal = e => String(direccion(e)||'').trim().toLowerCase();
  const usados = new Set(lista.filter(e=>e.r || e.graduado || e.s.respondioCorreo || e.s.invitado || e.s.correoPreparado).map(normal).filter(Boolean));
  const vistos = new Set();
  const elegibles = lista.filter(e => !e.r && !e.graduado && !e.s.respondioCorreo && normal(e));
  const limite = new Date(dia+'T00:00:00Z'); limite.setUTCDate(limite.getUTCDate()-7);
  const corte = limite.toISOString().slice(0,10);
  const unicos = (filas, excluir = new Set()) => { vistos.clear(); return filas.filter(e=>{const k=normal(e);if(excluir.has(k)||vistos.has(k))return false;vistos.add(k);return true;}); };
  const respondidos = new Set(lista.filter(e=>e.r || e.graduado || e.s.respondioCorreo || e.s.correoPreparado || (e.s.invitado && e.s.invitado>corte)).map(normal).filter(Boolean));
  return {nuevos:unicos(elegibles.filter(e => !e.s.invitado && !e.s.correoPreparado), usados),
    preparados:unicos(elegibles.filter(e=>e.s.correoPreparado)),
    recordar:unicos(elegibles.filter(e => !e.s.correoPreparado && e.s.invitado && e.s.invitado <= corte).sort((a,b) => a.s.invitado.localeCompare(b.s.invitado)),respondidos),
    correoRespondido:lista.filter(e=>e.s.respondioCorreo && !e.r), respondieron:lista.filter(e => !!e.r), graduados:lista.filter(e => e.graduado && !e.r)};
}
export function destinatariosVigentes(lista, ids, grupo, direccion, dia = hoy()) {
  const permitidos = new Map((gruposCorreo(lista,direccion,dia)[grupo] ?? []).map(e => [e.cedula,e]));
  return [...new Set(ids)].map(id => permitidos.get(id)).filter(Boolean);
}
export function diagnosticoCorreo(e) {
  const r = e.r, s = e.s, pendientes = loQueFalta(e), cumplidos = [], desconocidos = [], declarados = [], diferencias = [];
  const claves = [...base, ...['convalidacion','medico'].filter(k => r?.requisitos?.[k] && r.requisitos[k] !== 'na')];
  for (const k of claves) {
    const n = NOMBRES[k], oficial = consta(e,k), declarado = r?.requisitos?.[k];
    if (oficial === 'cumplido') cumplidos.push(n);
    else if (oficial === 'pendiente' || oficial === 'proceso') {
      if (k === 'carpeta' && !pendientes.some(x => /carpeta/i.test(x))) pendientes.push(n);
      else if (!pendientes.some(x => x.toLowerCase().includes(n.toLowerCase())) && !['malla','practicas','vinculacion','ingles','ejes','adeudar','libro','titulacion'].includes(k)) pendientes.push(n);
    } else desconocidos.push(n);
    if (declarado && declarado !== 'na' && declarado !== 'desconoce' && (!oficial || difiere(e,k))) declarados.push(n + ': ' + ESTADOS_REQUISITO[declarado]);
    if (difiere(e,k)) diferencias.push(n);
  }
  if (e.matricula?.saldo && !pendientes.some(x=>/adeudar|saldo/i.test(x))) pendientes.push('Saldo pendiente');
  if (e.titulacion?.estado === 'reprobado' && !pendientes.includes('Titulación no aprobada')) pendientes.push('Titulación no aprobada');
  const adminVigente = s.estadoTitulacion && (s.estadoTitulacion === 9 || !r || s.estadoFecha > r.fecha);
  const detalle = !adminVigente && (TRAMITES[r?.tramitePendiente] || ETAPAS_MODALIDAD[r?.modalidad]?.[r?.etapaModalidad]);
  const etapa = e.graduado ? 'Graduado' : detalle || (e.estado ? e.estadoTexto : e.titulacion ? ('Modalidad: ' + (e.titulacion.estado === 'aprobado' ? 'aprobada' : e.titulacion.estado === 'reprobado' ? 'no aprobada' : 'en curso')) : pendientes.length ? 'Requisitos pendientes' : 'Estado sin confirmar');
  return {etapa, recuperacion:RECUPERACION[e.recuperacion], modalidad:e.modalidad, cumplidos, pendientes:[...new Set(pendientes)], desconocidos, declarados,diferencias};
}
