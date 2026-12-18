export function validarImportacion(filas) {
  const registros = [], errores = [], vistos = new Set();
  for (const [i, fila] of filas.entries()) {
    const cedula = String(fila['Cédula'] ?? '').trim();
    const nombres = String(fila.Nombres ?? '').trim();
    const apellidos = String(fila.Apellidos ?? '').trim();
    const carrera = String(fila.Carrera ?? '').trim();
    const problemas = [];
    if (!/^\d{10}$/.test(cedula)) problemas.push('Cédula debe contener 10 dígitos; conservar ceros iniciales como texto');
    if (!nombres || !apellidos || !carrera) problemas.push('Campos obligatorios incompletos');
    if (vistos.has(cedula)) problemas.push('Cédula duplicada');
    vistos.add(cedula);
    if (problemas.length) errores.push({fila:i+2, problemas});
    else registros.push({cedula,nombres,apellidos,carrera,periodo:String(fila['Período académico']??'').trim(),sede:String(fila.Sede??'').trim()});
  }
  return {registros, errores, valido: errores.length===0 && registros.length>0};
}
