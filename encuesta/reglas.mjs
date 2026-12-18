// Única fuente del bloque de reglas de este módulo. firestore.rules contiene una copia con huella pendiente.
export const HUELLA_PENDIENTE = 'PENDIENTE';
export const bloqueReglas = (...huellas) => `    // === INICIO MÓDULO ENCUESTA DE TITULACIÓN ===
    // Sin Authentication: solo quien conoce la clave administrativa puede construir la ruta privada.
    // Aquí se publica la huella SHA-256 de esa ruta, que no permite deducir la clave.
    function encuestaClave(clave) {
      return clave is string && clave.size() == 64
        && hashing.sha256(clave).toHexString().lower() in [${huellas.map(h => `'${h}'`).join(', ')}];
    }
    // Las escrituras administrativas en rutas públicas van en un lote que demuestra la clave en ese instante.
    function encuestaAdmin() {
      let s = getAfter(/databases/$(database)/documents/estutit_encuesta_sesiones/admin).data;
      return s.fecha == request.time && encuestaClave(s.clave);
    }
    function encuestaTexto(v, min, max) { return v is string && v.size() >= min && v.size() <= max; }
    match /estutit_encuesta_sesiones/admin {
      allow create, update: if request.resource.data.keys().hasOnly(['clave','fecha'])
        && request.resource.data.fecha == request.time && encuestaClave(request.resource.data.clave);
      allow read, delete: if false;
    }
    // Ficha mínima: consulta individual por cédula, nunca listado. No contiene correos ni teléfonos.
    match /estutit_encuesta_perfiles/{cedula} {
      allow get: if cedula.matches('^[0-9]{10}$');
      allow list: if false;
      allow create, update: if cedula.matches('^[0-9]{10}$') && encuestaAdmin()
        && request.resource.data.keys().hasOnly(['nombres','apellidos','carrera','periodo','sede'])
        && encuestaTexto(request.resource.data.nombres, 1, 120) && encuestaTexto(request.resource.data.apellidos, 1, 120)
        && encuestaTexto(request.resource.data.carrera, 1, 160)
        && encuestaTexto(request.resource.data.periodo, 0, 80) && encuestaTexto(request.resource.data.sede, 0, 80);
      allow delete: if encuestaAdmin();
    }
    // Buzón de respuestas cifradas: cualquiera deposita; el contenido solo se abre con la clave administrativa.
    match /estutit_encuestas/{id} {
      allow create: if id.matches('^[a-zA-Z0-9]{20}$')
        && request.resource.data.keys().hasOnly(['v','llave','iv','datos','fecha'])
        && request.resource.data.v == 1 && request.resource.data.fecha == request.time
        && encuestaTexto(request.resource.data.llave, 80, 100) && encuestaTexto(request.resource.data.iv, 16, 16)
        && encuestaTexto(request.resource.data.datos, 40, 20000);
      allow list: if request.query.limit != null && request.query.limit <= 100;
      allow get, update: if false;
      allow delete: if encuestaAdmin();
    }
    match /estutit_encuesta_config/publica {
      allow get: if true;
      allow create, update: if encuestaAdmin() && request.resource.data.keys().hasOnly(['llavePublica','actualizado'])
        && encuestaTexto(request.resource.data.llavePublica, 80, 100);
      allow list, delete: if false;
    }
    // Expediente administrativo completo, accesible únicamente por la ruta derivada de la clave.
    match /estutit_encuesta_config/{clave} {
      allow get, write: if encuestaClave(clave);
      match /{coleccion}/{id} {
        allow read, write: if encuestaClave(clave)
          && coleccion in ['estutit_encuesta_perfiles','estutit_encuestas','estutit_seguimiento','estutit_encuesta_historial'];
      }
    }
    match /estutit_seguimiento/{id} { allow read, write: if false; }
    match /estutit_encuesta_historial/{id} { allow read, write: if false; }
    // === FIN MÓDULO ENCUESTA DE TITULACIÓN ===`;
