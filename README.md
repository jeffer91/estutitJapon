# EstuTit Japón

Portal inicial del Departamento de Titulación. Firebase Authentication + Cloud Firestore, proyecto japon-49890.

## Activación obligatoria antes de recibir datos reales
1. En Firebase Console > Authentication > Sign-in method, habilitar Correo electrónico/contraseña. En Settings > Authorized domains, agregar jeffer91.github.io si no existe.
2. En Firestore > Reglas, publicar el contenido de firestore.rules. Si el proyecto es compartido, conservar las reglas específicas seguras de las otras apps; NO conservar ninguna regla global que permita acceso público. Una regla permisiva solapada prevalece sobre otra restrictiva. Probar las reglas antes de producción. La comprobación del portal es complementaria, no sustituye las reglas.
3. Crear una cuenta administrativa en Authentication, verificar el correo y crear en Firestore Console la colección estutit_admins, documento con ID igual al UID de esa cuenta y campo activo (booleano) true. El permiso se basa en la existencia del documento; eliminarlo para revocar acceso. No permitir escritura de roles desde el navegador.
4. Probar con datos ficticios y dos cuentas verificadas: registro, rechazo de cédula duplicada, acceso exclusivo al perfil propio, edición de contacto, rechazo de consultas de otros perfiles, acceso administrativo, filtros y exportación. Confirmar rechazo de solicitudes sin autenticar y modalidades inválidas. El correo verificado no acredita identidad académica: contrastar el registro con el SGA.
5. Validar el catálogo de carreras y el aviso de privacidad con el instituto antes de compartir.

## Publicación
Settings > Pages > Source: GitHub Actions. El workflow pages.yml publica los archivos estáticos desde main. URL prevista: https://jeffer91.github.io/estutitJapon/

## Colecciones
- estutit_estudiantes/{uid}: perfil único, registro y actualización.
- estutit_cedulas/{cedula}: reserva única de cédula vinculada al UID; escritura atómica.
- estutit_admins/{uid}: autorización administrativa gestionada en consola.

Modalidades: Presencial, En línea, Intensivo, Trayectoria profesional. Telegram opcional. Catálogo preliminar basado en la oferta publicada del instituto con opción Otra carrera. Exportación CSV compatible con Excel. Aún no incluye solicitudes, convocatorias o integración con Telegram.
