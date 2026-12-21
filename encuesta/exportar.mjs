import {ESTADOS, RECUPERACION, ASPECTOS, REQUISITOS, EXPEDIENTE_TODOS as EXPEDIENTE, ESTADOS_REQUISITO as DECLARA, IMPEDIMENTOS, TRAMITES, TITULO_ESTADOS, ETAPAS_MODALIDAD} from './catalogo.mjs?v=23';
import {calcular, fechaLocal, REQ} from './indicadores.mjs?v=23';
import {DOCS} from './titulacion.mjs?v=23';
import {SITUACION} from './archivos.mjs?v=23';
import {CURSOS, ESTADO_CURSO} from './matriz.mjs?v=23';
import {CAMPOS} from './validar-importacion.mjs?v=23';
const siNo = x => !x ? '' : x.completa ? 'Sí' : 'No';
const ficha = e => ({'Cédula': e.documento, 'Documento extranjero': e.extranjero ? 'Sí' : '', 'Nombres': e.nombres, 'Apellidos': e.apellidos, 'Carrera': e.carrera, 'Período académico': e.periodo, 'Sede': e.sede, 'Nivel': e.nivel || '', 'Niveles aprobados': e.nivelesAprobados || '', 'Documentos que faltan': (e.revision?.faltan ?? []).map(k => DOCS[k]).join(', '), 'Observación de la matriz manual': e.revision?.nota || '', 'Tutor': e.revision?.tutor || '', 'Tema': e.revision?.tema || '', 'Matrícula': SITUACION[e.situacion], 'Sección': e.matricula?.seccion || '', 'Coordinación': e.matricula?.coordinacion || '', 'Saldo pendiente': !e.matricula ? '' : e.matricula.saldo ? 'Sí' : 'No', 'Horas de prácticas': e.horasPracticas ?? '', 'Prácticas completas': siNo(e.practicas), 'Horas de vinculación': e.horasVinculacion ?? '', 'Vinculación completa': siNo(e.vinculacion), 'Inglés aprobado': e.ingles.nivel, 'Ejes transversales aprobados': e.ejes.aprobados.map(k => CURSOS[k]).join(', '), 'Curso de titulación': e.titulacion ? `${e.titulacion.nombre}: ${ESTADO_CURSO[e.titulacion.estado]}` : ''});
const contacto = e => ({'Correo institucional': e.correoInstitucional, 'Correo personal': e.correoPersonal, 'Teléfono': e.telefono});
const respuesta = r => ({
  'Fecha de respuesta': fechaLocal(r.fecha), 'Estado de titulación': ESTADOS[r.estado], 'Modalidad': r.modalidad, 'Versión de encuesta': r.versionEncuesta ?? 'Histórica', 'Se graduó (declarado)': r.versionEncuesta === 23 ? (r.graduadoDeclarado ? 'Sí' : 'No') : '', 'Incorporación': TITULO_ESTADOS[r.tituloEstado] || '', 'Impedimento': IMPEDIMENTOS[r.impedimento] || '', 'Etapa modalidad': ETAPAS_MODALIDAD[r.modalidad]?.[r.etapaModalidad] || '', 'Trámite pendiente': TRAMITES[r.tramitePendiente] || '', 'Otro trámite': r.otroTramite || '', 'Espera desde': r.esperaDesde || '', 'Recibió comunicación': r.recibioComunicacion == null ? '' : r.recibioComunicacion ? 'Sí' : 'No', 'Solicita asesoramiento': r.necesitaAyuda == null ? '' : r.necesitaAyuda ? 'Sí' : 'No', ...Object.fromEntries(Object.entries(EXPEDIENTE).map(([k, q]) => ['Declara: ' + q.nombre, DECLARA[r.requisitos?.[k]] ?? ''])), 'Motivos': (r.motivos || []).join('; '), 'Otro motivo': r.otroMotivo || '',
  'Intención de culminar': r.intencion || '', 'Fecha de cumplimiento o aprobación': r.fechaRequisitos || '', 'Notificación por correo': r.notificado == null ? '' : r.notificado ? 'Sí' : 'No',
  'Fecha de notificación': r.fechaNotificacion || '', 'Fecha de defensa': r.fechaDefensa || '', 'Fecha de incorporación': r.fechaIncorporacion || '',
  ...Object.fromEntries(Object.entries(ASPECTOS).map(([k, n]) => [n, r.satisfaccion?.[k] ?? ''])), 'Recomendación (0-10)': r.nps ?? '', '¿Qué debería mejorar?': r.mejora || '', 'Observaciones': r.observaciones || '', 'Versión de consentimiento': r.consentimiento
});
const gestion = e => ({'Carpeta entregada': e.s.carpeta || 'No', 'Etapa de recuperación': RECUPERACION[e.recuperacion], 'Responsable': e.s.responsable || '', 'Último contacto': e.s.ultimoContacto || '', 'Próximo contacto': e.s.proximoContacto || '', 'Observaciones administrativas': e.s.observaciones || ''});
const actual = e => ({'Estado actual': e.estadoTexto, 'Días de espera': e.espera?.dias ?? '', 'Proceso en espera': e.espera?.proceso ?? ''});
const r1 = v => v == null ? 'Sin datos' : Math.round(v * 100) / 100;

// lista: estudiantes unidos; respuestas: todas las respuestas crudas; historial: gestiones.
export const HOJAS = {
  base: ['Base de estudiantes', ({lista}) => lista.map(e => ({...ficha(e), ...contacto(e)}))],
  respuestas: ['Respuestas completas', ({lista, respuestas}) => { const por = new Map(lista.map(e => [e.cedula, e])); return Object.values(respuestas).filter(r => por.has(r.cedula)).sort((a, b) => b.fecha - a.fecha).map(r => ({...ficha(por.get(r.cedula)), ...respuesta(r)})); }],
  pendientes: ['Estudiantes pendientes', ({lista}) => lista.filter(e => !e.graduado).map(e => ({...ficha(e), ...contacto(e), ...actual(e), 'Modalidad': e.modalidad, 'Intención de culminar': e.intencion, ...gestion(e)}))],
  requisitos: ['Requisitos pendientes', ({lista}) => lista.filter(e => !e.graduado && !e.listo).map(e => ({...ficha(e), 'Estado actual': e.estadoTexto, ...Object.fromEntries(Object.entries(REQ).map(([r, n]) => [n, {completo: 'Cumple', proceso: 'En proceso', cero: 'Pendiente', sin: 'Sin dato'}[e.req[r]]])), ...Object.fromEntries(REQUISITOS.map(q => [q, e.motivos.includes(q) ? 'Pendiente' : '']))}))],
  seguimiento: ['Seguimiento', ({lista}) => lista.map(e => ({...ficha(e), ...actual(e), 'Modalidad': e.modalidad, ...gestion(e)}))],
  tareas: ['Pendientes por estudiante', ({lista}) => lista.flatMap(e => (e.s.pendientes ?? []).map(x => ({...ficha(e), 'Pendiente': x.texto, 'Fecha límite': x.limite || '', 'Creado': x.creado, 'Resuelto': x.hecho || 'No'})))],
  historial: ['Historial de gestiones', ({lista, historial}) => { const por = new Map(lista.map(e => [e.cedula, e])); return historial.filter(x => por.has(x.cedula)).map(x => ({'Fecha': new Date(x.fecha).toLocaleString('es-EC', {timeZone: 'America/Guayaquil'}), 'Cédula': por.get(x.cedula).documento, 'Estudiante': por.get(x.cedula).nombre, 'Tipo': x.tipo, 'Detalle': x.detalle, 'Responsable': x.responsable})); }],
  indicadores: ['Indicadores', ({lista}) => {
    const k = calcular(lista), f = (g, n, v) => ({'Grupo': g, 'Indicador': n, 'Valor': v});
    return [f('General', 'Total de estudiantes', k.total), f('General', 'Encuestas respondidas', k.respondidas), f('General', 'Estudiantes graduados', k.graduados), f('General', 'Estudiantes no graduados', k.noGraduados), f('General', 'Sin información', k.sinInformacion),
      f('General', 'Listos para titularse', k.listos), f('General', 'Con algún requisito pendiente', k.conPendientes), ...Object.entries(REQ).map(([r, n]) => f('Requisitos cumplidos', n, k.req[r].completo)), ...k.porCarrera.flatMap(c => Object.entries(REQ).map(([r, n]) => f('Cumplen por carrera: ' + c.carrera, n, c[r].completo))), f('General', 'En espera de defensa', k.esperaDefensa), f('General', 'En espera de incorporación', k.esperaIncorporacion), f('General', 'Interesados en culminar', k.interesados),
      f('General', 'Satisfacción promedio (1-5)', r1(k.satisfaccion)), f('General', 'Índice NPS', k.nps ?? 'Sin datos'), ...Object.entries(k.grupos).map(([n, v]) => f('NPS', n, v)),
      f('Encuesta', 'Graduados declarados', k.graduadosDeclarados), f('Encuesta', 'No graduados declarados', k.noGraduadosDeclarados), f('Encuesta', 'Incorporados declarados', k.incorporados), f('Encuesta', 'Solicitan asesoramiento', k.ayuda), ...k.impedimentos.map(([n,v]) => f('Impedimento declarado',n,v)), ...k.tramites.map(([n,v]) => f('Trámite pendiente',n,v)),
      ...k.carreras.map(([n, v]) => f('Carrera', n, v)), ...k.modalidades.map(([n, v]) => f('Modalidad', n, v)), ...k.motivos.map(([n, v]) => f('Motivo de no graduación', n, v)),
      ...k.aspectos.map(([n, v]) => f('Satisfacción por aspecto', n, r1(v))), ...k.esperas.map(([n, v]) => f('Días de espera (promedio)', n, v)), ...k.etapas.map(([n, v]) => f('Etapa de recuperación', n, v))];
  }]
};
export function libro(XLSX, claves, datos) {
  const wb = XLSX.utils.book_new();
  for (const c of claves) {
    const [nombre, f] = HOJAS[c], filas = f(datos);
    const ws = filas.length ? XLSX.utils.json_to_sheet(filas) : XLSX.utils.aoa_to_sheet([['Sin registros']]);
    if (filas.length) {
      ws['!cols'] = Object.keys(filas[0]).map(k => ({wch: Math.min(50, Math.max(k.length, ...filas.slice(0, 200).map(x => String(x[k] ?? '').length)) + 2)}));
      ws['!autofilter'] = {ref: ws['!ref']};
    }
    XLSX.utils.book_append_sheet(wb, ws, nombre);
  }
  return wb;
}
export function plantilla(XLSX) {
  const cab = CAMPOS.map(c => c.nombre), ws = XLSX.utils.aoa_to_sheet([cab]);
  // Formato texto en las columnas de cédula y teléfono para conservar los ceros iniciales.
  for (let f = 1; f <= 2000; f++) for (const col of [0, 8]) ws[XLSX.utils.encode_cell({r: f, c: col})] = {t: 's', v: '', z: '@'};
  ws['!ref'] = XLSX.utils.encode_range({s: {r: 0, c: 0}, e: {r: 2000, c: cab.length - 1}}); ws['!cols'] = cab.map(c => ({wch: Math.max(18, c.length + 2)}));
  const wb = XLSX.utils.book_new(); XLSX.utils.book_append_sheet(wb, ws, 'Estudiantes'); return wb;
}

