# Integración de encuesta

Proyecto Firestore: japon-49890. No se requiere Firebase Authentication para estudiantes. El navegador no debe consultar ni escribir datos personales directamente en Firestore. Un servicio de confianza con identidad IAM deberá implementar los siguientes endpoints HTTPS:

- POST /identificar: cédula y código individual aleatorio; devuelve nombres, apellidos, carrera y token de sesión temporal. Respuesta genérica ante credenciales inválidas, límites de intentos y expiración.
- POST /respuestas: token de sesión, consentimiento versionado, estado, modalidad, requisitos, fechas y respuestas. Validar esquema y derivar identidad del token; no confiar en cédula enviada por el navegador.
- POST /admin/importar: acceso administrativo verificado por el servicio; importa Excel con cédula, nombres, apellidos y carrera; genera códigos individuales sin publicarlos.
- GET /admin/resultados: acceso administrativo verificado; filtros y exportación.

Colecciones privadas: estutit_encuesta_perfiles, estutit_encuestas, estutit_seguimiento. Los códigos deben almacenarse como hashes resistentes, nunca en texto plano. No registrar cédulas en logs. Usar datos sintéticos para pruebas. Antes de producción, publicar reglas restrictivas y aprobar aviso de privacidad con responsable, conservación, derechos y contacto. No utilizar allow read, write: if true.

Estado: contrato técnico, servicio intermediario y despliegue pendientes. No cargar datos reales todavía.
