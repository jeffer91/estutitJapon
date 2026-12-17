# EstuTit Japón — Firebase Spark sin Authentication

Entradas de GitHub Pages:
- Estudiantes: https://jeffer91.github.io/estutitJapon/
- Herramientas administrativas: https://jeffer91.github.io/estutitJapon/?area=admin
- Administración privada real: https://console.firebase.google.com/project/japon-49890/firestore/data

La rama main no usa Authentication, Cloud Functions ni Render. El estudiante envía una solicitud pendiente de aprobación. No se recopila PIN ni se abre lectura pública. Para activar el registro, publicar firestore.rules en Firebase Console después de revisar cualquier otra aplicación que comparta el proyecto y eliminar reglas públicas solapadas. El chequeo del navegador no sustituye las reglas ni las pruebas de acceso. No se han desplegado reglas ni efectuado pruebas reales. La solicitud pública no verifica identidad ni previene todos los abusos o duplicados; revisar cada solicitud antes de asignar datos.

El área administrativa de Pages únicamente prepara Excel en memoria del navegador: descarga plantillas, valida y visualiza, combina datos académicos por cédula conservando filas ausentes y celdas vacías, reemplaza cronogramas coincidentes y permite descargar resultados locales. No tiene acceso a datos privados de Firebase, no es un inicio de sesión administrativo y no publica cronogramas. La consola de Firebase, protegida por permisos IAM, es el único acceso administrativo a los registros reales. Probar con datos ficticios. El lector Excel se carga desde CDN oficial de SheetJS; revisar dependencia antes del uso institucional.

Pendiente: autenticación segura por PIN y cronogramas personalizados, aprobación y publicación sincronizadas, estadísticas reales. No se puede hacer una autorización segura basada en un PIN corto exclusivamente con Firestore público. No se ha almacenado el PIN administrativo ni se ha abierto ninguna colección a lecturas públicas. Las colecciones anteriores se conservan; no hay migración automática.

## Actualización de módulos
Portal estudiantil: navegación Cronograma, Requisitos (reservado), Titulación (solo consulta, sin materiales ni banco de preguntas) y Perfil (solicitud inicial de contacto; celular y correo personal obligatorios). Sin acceso privado no se muestran datos individuales ni supletorios reales.

Administración: menú Inicio, Estudiantes, Cronogramas, Requisitos (reservado) y Titulación. Cuatro plantillas de titulación independientes: convocatorias, calificaciones ordinarias, calificaciones de supletorio y resultados. Las dos plantillas de notas contienen tres hojas según modalidad. Nota final ingresada directamente (no calculada); notas de 0 a 10, fecha AAAA-MM-DD y hora HH:MM; resultados oficiales Pendiente/Aprobado/Supletorio/Reprobado. Se valida el archivo completo antes de confirmar; cédula como clave, excepto convocatoria por cédula + tipo de evaluación. Celdas vacías y registros ausentes se conservan; cero es una nota válida. Las cargas y exportaciones son locales en memoria; no existe publicación real ni almacenamiento permanente. No cargar datos personales reales mientras no se habilite un acceso privado. Los conteos de inicio son locales. 

Se corrigió la sintaxis del archivo de reglas de Firestore del repositorio, conservando el acceso de solo creación para solicitudes. No se publicaron las reglas en Firebase Console. Verificar reglas y cualquier aplicación compartida antes de activar. 

### Navegación de perfil
El formulario de perfil aparece primero y oculta los módulos hasta que Firestore confirma el envío. Después se abre Cronograma y Mi perfil pasa al encabezado derecho. Se recuerda únicamente una bandera de envío en localStorage, sin datos personales ni credenciales. Esta bandera es específica del navegador, no verifica identidad ni equivale a una sesión. El perfil posterior muestra el estado local del envío y permite iniciar otro registro; la edición y consulta de datos reales siguen pendientes de acceso seguro.


## Seguimiento del progreso de titulación
En Estudiantes (portal administrativo) se puede registrar y consultar el avance local por cédula y una de cinco modalidades, cargar un Excel de seguimiento, validar antes de confirmar y exportar los datos. Los hitos comunes son curso aprobado, requisitos completos, acta emitida, titulado e incorporado; se agregan los hitos específicos de cada modalidad. El avance es la proporción de hitos completados, con pesos iguales, redondeada hacia abajo; no suma el estado En proceso. No se permite confirmar acta, titulación o incorporación si faltan hitos anteriores. Los hitos y la ponderación son una propuesta de seguimiento que deberá validarse institucionalmente. No se almacenan ni publican datos reales; al recargar se pierde la información local. El portal estudiantil muestra que el progreso está sin verificar, no 0%, hasta que exista una sesión privada y una fuente autorizada. No se han cambiado las reglas de Firebase.
