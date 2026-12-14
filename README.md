# EstuTit Japón

Portal público de registro del Departamento de Titulación. No usa Firebase Authentication ni solicita cuenta o contraseña. Cloud Firestore, proyecto japon-49890.

## Activación obligatoria
1. En Firebase Console > Firestore > Reglas, publicar el contenido de firestore.rules. Si el proyecto es compartido, revisar y preservar reglas seguras específicas de otras aplicaciones; eliminar toda regla global permisiva. Las reglas solapadas se evalúan con OR. Probar en emulador antes de recibir datos reales.
2. Probar con datos ficticios: envío sin cuenta, confirmación, rechazo de cédula duplicada, rechazo de lectura/listado/edición/borrado desde cualquier cliente, rechazo de campos inválidos. El portal bloquea el envío si detecta lectura pública de las colecciones, pero esa comprobación no sustituye reglas y pruebas.
3. Consultar y corregir registros desde Firebase Console con una cuenta de Google que tenga permisos IAM adecuados. No exponer listados o una clave de administrador en GitHub Pages. El panel administrativo web queda retirado hasta definir un acceso privado seguro.
4. El formulario público no verifica titularidad de cédula ni correos; contrastar registros con SGA. Puede recibir spam o registros falsos; evaluar App Check y controles de abuso antes de difusión masiva. Validar catálogo de carreras y aviso de privacidad con el instituto.

## Publicación
Settings > Pages > Source: GitHub Actions. El workflow pages.yml publica desde main. URL prevista: https://jeffer91.github.io/estutitJapon/

## Colecciones
- estutit_estudiantes/{id}: perfil con ID aleatorio generado por Firestore (campo uid conserva el nombre anterior por compatibilidad).
- estutit_cedulas/{cedula}: reserva única vinculada al ID, creada atómicamente con el perfil.
- Los registros antiguos, si existen, no se borran. Las reservas existentes se conservan.
Modalidades: Presencial, En línea, Intensivo, Trayectoria profesional. Telegram opcional. Catálogo preliminar con opción Otra carrera.
No incluye aún solicitudes, convocatorias ni integración con Telegram.
