// Catálogos y validación compartidos por el estudiante y la administración.
export const ESTADOS = {
  1: 'Tengo requisitos pendientes',
  2: 'No he iniciado mi modalidad de titulación',
  3: 'Estoy desarrollando mi modalidad',
  4: 'Cumplí todos los requisitos y espero fecha de examen o defensa',
  5: 'Ya recibí la fecha de examen o defensa por correo',
  6: 'Aprobé mi modalidad y espero fecha de incorporación',
  7: 'Ya recibí la fecha de incorporación por correo',
  8: 'Me incorporé, pero espero mi título',
  9: 'Ya me gradué',
  10: 'Desconozco mi estado actual',
  11: 'Declara cumplidos todos los requisitos'
};
export const GRADUADO = 9;
export const SIN_MODALIDAD = 'Todavía no he seleccionado una modalidad';
export const MODALIDADES = ['Trabajo de Integración Curricular', 'Examen complexivo', 'Ensayo académico', 'Artículo científico', 'Proyecto experimental', 'Participación en congresos', SIN_MODALIDAD];
// Los únicos procesos abiertos hoy. Los demás se conservan para quien ya se graduó o ya los registró.
export const MODALIDADES_ACTIVAS = ['Artículo científico', 'Proyecto experimental', 'Examen complexivo'];
// Nombre usado por versiones anteriores de la encuesta que puedan seguir abiertas o en caché.
const MODALIDAD_ANTERIOR = {'Artículo académico': 'Artículo científico'};
// "requisito" distingue los requisitos académicos o administrativos de las circunstancias personales.
export const MOTIVOS = [
  ['No completé mi carpeta de graduación', true], ['Malla curricular pendiente', true],
  ['Prácticas preprofesionales', true], ['Vinculación con la sociedad', true],
  ['Inglés o segunda lengua', true], ['Ejes transversales', true],
  ['Obligaciones financieras', true], ['Biblioteca', true], ['Certificado médico', true],
  ['Requisito de titulación pendiente', true], ['Convalidación pendiente', true], ['Dificultades económicas', false],
  ['Falta de tiempo', false], ['No aprobé mi modalidad de titulación', false],
  ['Falta de información', false], ['Problemas personales o familiares', false],
  ['No he recibido fecha de defensa', false], ['No he recibido fecha de incorporación', false],
  ['Ningún requisito pendiente', false], ['Otro motivo', false]
].map(([nombre, requisito]) => ({nombre, requisito}));
export const NINGUNO = 'Ningún requisito pendiente';
export const OTRO = 'Otro motivo';
export const REQUISITOS = MOTIVOS.filter(m => m.requisito).map(m => m.nombre);
export const INTENCIONES = ['Inmediatamente', 'En 30 días', 'En tres meses', 'En seis meses', 'Necesito asesoramiento', 'Actualmente no puedo continuar'];
export const SIN_INTERES = INTENCIONES[5];
export const ASPECTOS = {
  informacion: 'Información recibida', titulacion: 'Atención de Titulación', secretaria: 'Atención de Secretaría',
  docentes: 'Acompañamiento docente', cronograma: 'Cumplimiento del cronograma', general: 'Satisfacción general'
};
// Requisitos del expediente que declara el estudiante. motivo: nombre con el que cuenta en el panel si no está cumplido.
export const EXPEDIENTE = {
  malla: {nombre: 'Materias y niveles de la malla aprobados', motivo: 'Malla curricular pendiente'},
  practicas: {nombre: 'Prácticas preprofesionales terminadas (240 horas)', motivo: 'Prácticas preprofesionales'},
  vinculacion: {nombre: 'Vinculación con la sociedad terminada (96 horas)', motivo: 'Vinculación con la sociedad'},
  ingles: {nombre: 'Inglés B1, con certificado', motivo: 'Inglés o segunda lengua'},
  ejes: {nombre: 'Ejes transversales: coaching, neuroliderazgo y neurooratoria', motivo: 'Ejes transversales'},
  convalidacion: {nombre: 'Convalidación lista', motivo: 'Convalidación pendiente', opcional: true},
  adeudar: {nombre: 'Certificado de no adeudar', motivo: 'Obligaciones financieras'},
  libro: {nombre: 'Acta de donación del libro', motivo: 'Biblioteca'},
  titulacion: {nombre: 'Titulación aprobada dentro del cronograma', motivo: 'Requisito de titulación pendiente'},
  carpeta: {nombre: 'Carpeta completa y entregada', motivo: 'No completé mi carpeta de graduación'}
};
export const DECLARA = {cumplido: 'Cumplido', proceso: 'En proceso', pendiente: 'Pendiente', na: 'No aplica'};
export const opcionesDe = k => Object.keys(DECLARA).filter(d => d !== 'na' || EXPEDIENTE[k].opcional);
// Los reportes traen las carreras en mayúsculas y a veces sin tildes.
const TILDES = {administracion: 'administración', educacion: 'educación', enfermeria: 'enfermería', gestion: 'gestión', rehabilitacion: 'rehabilitación', fisica: 'física', estetica: 'estética', tecnologia: 'tecnología', mecanica: 'mecánica', gastronomia: 'gastronomía'};
export const carreraLegible = t => String(t ?? '').toLowerCase().split(/\s+/).filter(Boolean).map((x, i) => { const y = TILDES[x] ?? x; return i && /^(de|del|en|y|la|el|las|los)$/.test(y) ? y : y[0].toUpperCase() + y.slice(1); }).join(' ');
export const RECUPERACION = {
  1: 'Estudiante identificado', 2: 'Contacto pendiente', 3: 'Estudiante contactado', 4: 'Requisitos en regularización',
  5: 'Modalidad de titulación en desarrollo', 6: 'Examen o defensa programada', 7: 'Modalidad aprobada',
  8: 'Incorporación programada', 9: 'Estudiante graduado'
};
// Etapa de recuperación mínima que implica lo que declara el estudiante.
export const ETAPA_POR_ESTADO = {1: 4, 2: 2, 3: 5, 4: 5, 5: 6, 6: 7, 7: 8, 8: 8, 9: 9, 10: 2, 11: 7};

// Preguntas que corresponden a cada estado. Una fecha con * es obligatoria.
export const FECHAS = {
  fechaRequisitos: 'Fecha de cumplimiento de requisitos', fechaNotificacion: 'Fecha de notificación por correo',
  fechaDefensa: 'Fecha asignada de examen o defensa', fechaIncorporacion: 'Fecha asignada de incorporación'
};
const P = (modalidad, motivos, intencion, fechas, satisfaccion, notificado = false) => ({modalidad, motivos, intencion, fechas, satisfaccion, notificado});
export const PREGUNTAS = {
  1: P(true, true, true, [], false), 2: P(true, true, true, [], false), 3: P(true, true, true, [], false),
  4: P(true, true, true, ['fechaRequisitos*'], false, true),
  5: P(true, false, true, ['fechaRequisitos*', 'fechaNotificacion*', 'fechaDefensa*'], false),
  6: P(true, false, true, ['fechaRequisitos*'], false, true),
  7: P(true, false, true, ['fechaRequisitos*', 'fechaNotificacion*', 'fechaIncorporacion*'], false),
  8: P(true, false, false, ['fechaIncorporacion*'], true),
  9: P(true, false, false, ['fechaIncorporacion'], true),
  10: P(true, true, true, [], false)
};
// En los estados posteriores a la aprobación la espera se cuenta desde la aprobación.
export const etiquetaFecha = (campo, estado) =>
  campo === 'fechaRequisitos' && (estado === 6 || estado === 7) ? 'Fecha en que aprobaste tu modalidad'
  : campo === 'fechaIncorporacion' && estado >= 8 ? 'Fecha de tu incorporación' : FECHAS[campo];

export const hoy = () => new Date().toLocaleDateString('en-CA', {timeZone: 'America/Guayaquil'});
export function esFecha(v) {
  return typeof v === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(v) && !Number.isNaN(Date.parse(v + 'T00:00:00Z'))
    && new Date(v + 'T00:00:00Z').toISOString().slice(0, 10) === v;
}
export const diasEntre = (a, b) => Math.round((Date.parse(b + 'T00:00:00Z') - Date.parse(a + 'T00:00:00Z')) / 864e5);

// Días de espera del trámite en curso; null cuando el estado no implica espera.
export function espera(r, dia = hoy()) {
  if (!r) return null;
  const cuenta = (proceso, desde, hasta) => esFecha(desde) && esFecha(hasta) ? {proceso, dias: Math.max(0, diasEntre(desde, hasta))} : null;
  if (r.versionEncuesta === 23 && r.tramitePendiente) return cuenta(TRAMITES[r.tramitePendiente], r.esperaDesde, dia);
  switch (r.estado) {
    case 4: return cuenta('Espera de fecha de defensa', r.fechaRequisitos, r.fechaNotificacion || dia);
    case 5: return cuenta('Defensa ya notificada', r.fechaRequisitos, r.fechaNotificacion);
    case 6: return cuenta('Espera de fecha de incorporación', r.fechaRequisitos, r.fechaNotificacion || dia);
    case 7: return cuenta('Incorporación ya notificada', r.fechaRequisitos, r.fechaNotificacion);
    case 8: return cuenta('Espera del título', r.fechaIncorporacion, dia);
    default: return null;
  }
}

export const cedulaConFormato = c => typeof c === 'string' && /^\d{10}$/.test(c);
export function cedulaValida(c) { // Dígito verificador ecuatoriano
  if (!cedulaConFormato(c)) return false;
  const provincia = Number(c.slice(0, 2));
  if (!((provincia >= 1 && provincia <= 24) || provincia === 30) || Number(c[2]) > 5) return false;
  const suma = [...c.slice(0, 9)].reduce((s, d, i) => { let n = Number(d) * (i % 2 ? 1 : 2); if (n > 9) n -= 9; return s + n; }, 0);
  return (10 - suma % 10) % 10 === Number(c[9]);
}

// Documentos extranjeros (pasaporte o cédula de otro país). Las reglas de Firebase guardan cada ficha con 10 dígitos,
// así que se usa un identificador derivado que empieza en 99, provincia que no existe en las cédulas ecuatorianas.
export const normalizarDocumento = t => String(t ?? '').toUpperCase().replace(/[^A-Z0-9]/g, '');
export function idDocumento(t) {
  const d = normalizarDocumento(t); let a = 0xdeadbeef, b = 0x41c6ce57;
  for (let i = 0; i < d.length; i++) { const c = d.charCodeAt(i); a = Math.imul(a ^ c, 2654435761); b = Math.imul(b ^ c, 1597334677); }
  a = Math.imul(a ^ (a >>> 16), 2246822507) ^ Math.imul(b ^ (b >>> 13), 3266489909); b = Math.imul(b ^ (b >>> 16), 2246822507) ^ Math.imul(a ^ (a >>> 13), 3266489909);
  return '99' + String((4294967296 * (2097151 & b) + (a >>> 0)) % 1e8).padStart(8, '0');
}
// Con letras y números es un pasaporte. Uno con 10 dígitos más letras parece una cédula mal escrita.
export const pareceExtranjero = t => /^[A-Z0-9]{5,20}$/.test(t) && /[A-Z]/.test(t) && /\d/.test(t) && t.replace(/\D/g, '').length !== 10;

const texto = (v, max) => typeof v === 'string' ? v.trim().slice(0, max) : '';
const entero = (v, min, max) => Number.isInteger(v) && v >= min && v <= max;
// Devuelve {respuesta, errores}. Se ejecuta al enviar y otra vez al recibir: nunca se confía en el navegador del estudiante.
export function validarRespuesta(x, dia = hoy()) {
  const errores = [], r = {};
  if (!x || typeof x !== 'object') return {respuesta: null, errores: ['Respuesta vacía']};
  if (x.versionEncuesta === 23) return validarEncuestaActual(x, dia);
  if (!cedulaConFormato(x.cedula)) errores.push('Cédula no válida');
  if (x.requisitos) return validarExpediente(x, errores);
  if (!Object.hasOwn(PREGUNTAS, x.estado) || !Number.isInteger(x.estado)) return {respuesta: null, errores: [...errores, 'Selecciona tu estado de titulación']};
  const p = PREGUNTAS[x.estado];
  Object.assign(r, {cedula: x.cedula, estado: x.estado, consentimiento: texto(x.consentimiento, 20)});
  if (!r.consentimiento) errores.push('Falta aceptar el tratamiento de datos');
  const modalidad = MODALIDAD_ANTERIOR[x.modalidad] ?? x.modalidad;
  if (!MODALIDADES.includes(modalidad)) errores.push('Selecciona la modalidad de titulación'); else r.modalidad = modalidad;
  if (p.motivos) {
    const m = Array.isArray(x.motivos) ? MOTIVOS.map(o => o.nombre).filter(n => x.motivos.includes(n)) : [];
    if (!m.length) errores.push('Marca al menos un motivo, o «Ningún requisito pendiente»');
    if (m.includes(NINGUNO) && m.some(n => REQUISITOS.includes(n))) errores.push('«Ningún requisito pendiente» no puede combinarse con requisitos pendientes');
    r.motivos = m;
    r.otroMotivo = m.includes(OTRO) ? texto(x.otroMotivo, 300) : '';
    if (m.includes(OTRO) && !r.otroMotivo) errores.push('Describe el otro motivo');
  }
  const pedidas = [...p.fechas];
  if (p.notificado) {
    if (typeof x.notificado !== 'boolean') errores.push('Indica si recibiste la notificación por correo');
    else { r.notificado = x.notificado; if (x.notificado) pedidas.push('fechaNotificacion*', x.estado === 4 ? 'fechaDefensa' : 'fechaIncorporacion'); }
  } else if (x.estado === 5 || x.estado === 7) r.notificado = true;
  for (const f of pedidas) {
    const campo = f.replace('*', ''), v = x[campo];
    if (!v) { if (f.endsWith('*')) errores.push('Completa: ' + etiquetaFecha(campo, x.estado)); continue; }
    const pasada = campo === 'fechaRequisitos' || campo === 'fechaNotificacion' || x.estado >= 8;
    if (!esFecha(v) || v < '1990-01-01' || v > '2100-01-01') errores.push('Fecha no válida: ' + etiquetaFecha(campo, x.estado));
    else if (pasada && v > dia) errores.push(etiquetaFecha(campo, x.estado) + ': no puede ser una fecha futura');
    else r[campo] = v;
  }
  if (r.fechaRequisitos && r.fechaNotificacion && r.fechaNotificacion < r.fechaRequisitos) errores.push('La notificación no puede ser anterior a: ' + etiquetaFecha('fechaRequisitos', x.estado));
  if (p.intencion) { if (INTENCIONES.includes(x.intencion)) r.intencion = x.intencion; else errores.push('Indica cuándo deseas culminar'); }
  if (p.satisfaccion) {
    r.satisfaccion = {};
    for (const [k, nombre] of Object.entries(ASPECTOS)) {
      if (entero(x.satisfaccion?.[k], 1, 5)) r.satisfaccion[k] = x.satisfaccion[k]; else errores.push('Califica: ' + nombre);
    }
    if (entero(x.nps, 0, 10)) r.nps = x.nps; else errores.push('Indica si recomendarías el instituto');
    r.mejora = texto(x.mejora, 1500);
  }
  r.observaciones = texto(x.observaciones, 1500);
  return {respuesta: errores.length ? null : r, errores};
}
// Encuesta vigente: el estudiante declara cada requisito. El estado y los motivos se deducen para que el panel los cuente igual.
function validarExpediente(x, errores) {
  const requisitos = {};
  for (const [k, q] of Object.entries(EXPEDIENTE)) if (opcionesDe(k).includes(x.requisitos[k])) requisitos[k] = x.requisitos[k]; else errores.push('Marque una opción en: ' + q.nombre);
  if (![...MODALIDADES_ACTIVAS, SIN_MODALIDAD].includes(x.modalidad)) errores.push('Seleccione su proceso de titulación');
  else if (x.modalidad === SIN_MODALIDAD && requisitos.titulacion === 'cumplido') errores.push('Si su titulación está aprobada, seleccione en qué proceso');
  const consentimiento = texto(x.consentimiento, 20); if (!consentimiento) errores.push('Falta aceptar el tratamiento de datos');
  const faltan = Object.keys(EXPEDIENTE).filter(k => ['proceso', 'pendiente'].includes(requisitos[k]));
  const respuesta = {cedula: x.cedula, estado: faltan.length ? 1 : 11, consentimiento, modalidad: x.modalidad, requisitos, motivos: faltan.length ? faltan.map(k => EXPEDIENTE[k].motivo) : [NINGUNO], otroMotivo: '', observaciones: texto(x.observaciones, 1500)};
  return {respuesta: errores.length ? null : respuesta, errores};
}


// Encuesta v23: rutas explícitas. Los formatos históricos se siguen validando por separado.
export const MODALIDADES_GRADUADOS = ['Examen complexivo', 'Artículo científico', 'Proyecto experimental', 'Ensayo académico', 'Trabajo de Integración Curricular'];
export const ASPECTOS_ACTUALES = {informacion: 'Información sobre el proceso', titulacion: 'Atención de Titulación', secretaria: 'Atención de Secretaría', docentes: 'Apoyo de los docentes', general: 'Satisfacción general'};
export const ESTADOS_REQUISITO = {...DECLARA, desconoce: 'No sé'};
export const REQUISITOS_ACTUALES = {
  malla: {...EXPEDIENTE.malla}, practicas: {...EXPEDIENTE.practicas, nombre: 'Prácticas preprofesionales'},
  vinculacion: {...EXPEDIENTE.vinculacion, nombre: 'Vinculación con la sociedad'},
  ingles: {...EXPEDIENTE.ingles, nombre: 'Certificado de inglés'}, ejes: {...EXPEDIENTE.ejes, nombre: 'Ejes transversales'},
  convalidacion: {...EXPEDIENTE.convalidacion}, adeudar: {...EXPEDIENTE.adeudar}, libro: {...EXPEDIENTE.libro},
  carpeta: {...EXPEDIENTE.carpeta}, medico: {nombre: 'Certificado médico para la defensa', motivo: 'Certificado médico', opcional: true}
};
export const EXPEDIENTE_TODOS = {...EXPEDIENTE, ...REQUISITOS_ACTUALES};
export const opcionesActuales = k => Object.keys(ESTADOS_REQUISITO).filter(d => d !== 'na' || REQUISITOS_ACTUALES[k]?.opcional);
export const IMPEDIMENTOS = {requisitos: 'Tengo requisitos pendientes', titulacion: 'No he culminado mi modalidad de titulación', ambos: 'Me faltan requisitos y titulación', tramites: 'Ya cumplí todo y espero trámites institucionales', desconoce: 'No sé qué me falta'};
export const ETAPAS_MODALIDAD = {
  'Examen complexivo': {inicio: 'No he iniciado el seminario', seminario: 'Estoy cursando el seminario', banco: 'Espero el banco de preguntas', preparacion: 'Me preparo para el examen', fecha: 'Espero la fecha del examen', teorico: 'Me falta aprobar el examen teórico', practico: 'Me falta aprobar el componente práctico', segunda: 'Debo rendir una segunda oportunidad', aprobado: 'Ya aprobé ambos componentes'},
  'Artículo científico': {inicio: 'No he iniciado el seminario', tema: 'Me falta definir el tema', tutor: 'Espero asignación de tutor', desarrollo: 'Estoy desarrollando el artículo', aprobacion: 'Espero la aprobación del tutor', publicacion: 'Me falta publicar el artículo', fecha: 'Espero la fecha de defensa', segunda: 'Debo rendir una segunda oportunidad', aprobado: 'Ya aprobé la modalidad'},
  'Proyecto experimental': {inicio: 'No he iniciado el seminario', anteproyecto: 'Me falta aprobar el anteproyecto', desarrollo: 'Estoy desarrollando el proyecto', anillado: 'Me falta entregar el anillado', banco: 'Espero el banco de preguntas', fecha: 'Espero rendir el examen', segunda: 'Debo rendir una segunda oportunidad', aprobado: 'Ya aprobé la modalidad'}
};
export const TRAMITES = {validacion: 'Validación de mis requisitos', fecha: 'Fecha de examen o defensa', notas: 'Registro de calificaciones', acta: 'Generación del acta de grado', firma: 'Convocatoria para firmar el acta', incorporacion: 'Fecha de incorporación', registro: 'Registro de mi título', otro: 'Otro trámite'};
export const TITULO_ESTADOS = {incorporado: 'Ya me incorporé y recibí mi título', pendiente: 'Ya me gradué, pero aún no me incorporo'};
export const necesitaRequisitos = i => ['requisitos', 'ambos', 'desconoce'].includes(i);
export const necesitaEtapa = i => ['titulacion', 'ambos', 'desconoce'].includes(i);
export function validarEncuestaActual(x, dia = hoy()) {
  const errores = [], r = {versionEncuesta: 23, cedula: x.cedula, consentimiento: texto(x.consentimiento, 20)};
  if (!cedulaConFormato(r.cedula)) errores.push('Cédula no válida');
  if (!r.consentimiento) errores.push('Falta aceptar el tratamiento de datos');
  if (typeof x.graduadoDeclarado !== 'boolean') errores.push('Indique si ya se graduó');
  r.graduadoDeclarado = x.graduadoDeclarado;
  const permitidas = x.graduadoDeclarado ? MODALIDADES_GRADUADOS : [...MODALIDADES_ACTIVAS, SIN_MODALIDAD];
  if (!permitidas.includes(x.modalidad)) errores.push('Seleccione su modalidad de titulación'); else r.modalidad = x.modalidad;
  r.observaciones = texto(x.observaciones, 1500);
  if (x.graduadoDeclarado === true) {
    r.estado = 9;
    if (!Object.hasOwn(TITULO_ESTADOS, x.tituloEstado)) errores.push('Indique si ya se incorporó'); else r.tituloEstado = x.tituloEstado;
    r.satisfaccion = {};
    for (const [k, nombre] of Object.entries(ASPECTOS_ACTUALES)) {
      if (entero(x.satisfaccion?.[k], 1, 5)) r.satisfaccion[k] = x.satisfaccion[k]; else errores.push('Califique: ' + nombre);
    }
    if (entero(x.nps, 0, 10)) r.nps = x.nps; else errores.push('Indique si recomendaría el instituto');
    r.mejora = texto(x.mejora, 1500);
  } else if (x.graduadoDeclarado === false) {
    r.estado = 10; r.motivos = [];
    if (!Object.hasOwn(IMPEDIMENTOS, x.impedimento)) errores.push('Indique qué le impide graduarse'); else r.impedimento = x.impedimento;
    if (necesitaRequisitos(r.impedimento)) {
      r.requisitos = {};
      for (const [k, q] of Object.entries(REQUISITOS_ACTUALES)) {
        const v = x.requisitos?.[k];
        if (!opcionesActuales(k).includes(v)) errores.push('Indique: ' + q.nombre);
        else { r.requisitos[k] = v; if (['pendiente', 'proceso'].includes(v)) r.motivos.push(q.motivo); }
      }
      if (['requisitos', 'ambos'].includes(r.impedimento) && !r.motivos.length && !Object.values(r.requisitos).includes('desconoce')) errores.push('No marcó ningún requisito pendiente. Revise su respuesta anterior.');
      if (r.motivos.length || ['requisitos', 'ambos'].includes(r.impedimento)) r.estado = 1;
    }
    if (necesitaEtapa(r.impedimento) && r.modalidad && r.modalidad !== SIN_MODALIDAD) {
      if (!Object.hasOwn(ETAPAS_MODALIDAD[r.modalidad] ?? {}, x.etapaModalidad)) errores.push('Seleccione la etapa de su modalidad'); else r.etapaModalidad = x.etapaModalidad;
      if (r.etapaModalidad === 'aprobado' && ['titulacion','ambos'].includes(r.impedimento)) errores.push('Si ya aprobó su modalidad, revise qué le falta en la pregunta anterior.');
      if (r.estado !== 1 && r.etapaModalidad) r.estado = r.etapaModalidad === 'inicio' ? 2 : r.etapaModalidad === 'aprobado' ? 6 : 3;
    }
    if (r.modalidad === SIN_MODALIDAD && r.estado !== 1) r.estado = 2;
    if (r.impedimento === 'titulacion' || r.impedimento === 'ambos') r.motivos.push('Requisito de titulación pendiente');
    if (r.impedimento === 'tramites') {
      if (r.modalidad === SIN_MODALIDAD) errores.push('Seleccione la modalidad antes de indicar que terminó todo.');
      if (!Object.hasOwn(TRAMITES, x.tramitePendiente)) errores.push('Indique el trámite que está esperando'); else r.tramitePendiente = x.tramitePendiente;
      if (r.tramitePendiente === 'otro') { r.otroTramite = texto(x.otroTramite, 300); if (!r.otroTramite) errores.push('Describa el trámite'); }
      r.estado = r.tramitePendiente === 'fecha' || r.tramitePendiente === 'validacion' ? 4 : 6;
      if (x.esperaDesde) {
        if (!esFecha(x.esperaDesde) || x.esperaDesde < '1990-01-01' || x.esperaDesde > dia) errores.push('La fecha de inicio de espera no es válida');
        else r.esperaDesde = x.esperaDesde;
      }
      if (typeof x.recibioComunicacion !== 'boolean') errores.push('Indique si recibió una comunicación institucional'); else r.recibioComunicacion = x.recibioComunicacion;
    }
    if (INTENCIONES.includes(x.intencion)) r.intencion = x.intencion; else errores.push('Indique cuándo desea culminar');
    if (typeof x.necesitaAyuda !== 'boolean') errores.push('Indique si necesita asesoramiento'); else r.necesitaAyuda = x.necesitaAyuda;
  }
  return {respuesta: errores.length ? null : r, errores};
}
