# EstuTit Japón — Firebase Spark sin Authentication

Entradas de GitHub Pages:
- Estudiantes: https://jeffer91.github.io/estutitJapon/
- Herramientas administrativas: https://jeffer91.github.io/estutitJapon/?area=admin
- Administración privada real: https://console.firebase.google.com/project/japon-49890/firestore/data

La rama main no usa Authentication, Cloud Functions ni Render. El estudiante envía una solicitud pendiente de aprobación. No se recopila PIN ni se abre lectura pública. Para activar el registro, publicar firestore.rules en Firebase Console después de revisar cualquier otra aplicación que comparta el proyecto y eliminar reglas públicas solapadas. El chequeo del navegador no sustituye las reglas ni las pruebas de acceso. No se han desplegado reglas ni efectuado pruebas reales. La solicitud pública no verifica identidad ni previene todos los abusos o duplicados; revisar cada solicitud antes de asignar datos.

El área administrativa de Pages únicamente prepara Excel en memoria del navegador: descarga plantillas, valida y visualiza, combina datos académicos por cédula conservando filas ausentes y celdas vacías, reemplaza cronogramas coincidentes y permite descargar resultados locales. No tiene acceso a datos privados de Firebase, no es un inicio de sesión administrativo y no publica cronogramas. La consola de Firebase, protegida por permisos IAM, es el único acceso administrativo a los registros reales. Probar con datos ficticios. El lector Excel se carga desde CDN oficial de SheetJS; revisar dependencia antes del uso institucional.

Pendiente: autenticación segura por PIN y cronogramas personalizados, aprobación y publicación sincronizadas, estadísticas reales. No se puede hacer una autorización segura basada en un PIN corto exclusivamente con Firestore público. No se ha almacenado el PIN administrativo ni se ha abierto ninguna colección a lecturas públicas. Las colecciones anteriores se conservan; no hay migración automática.

## Actualización de módulos
Portal estudiantil: navegación Cronograma, Requisitos, Titulación (solo consulta, sin materiales ni banco de preguntas) y Perfil (solicitud inicial de contacto; celular y correo personal obligatorios). Sin acceso privado no se muestran datos individuales ni supletorios reales.

Administración: menú Inicio, Estudiantes, Cronogramas, Requisitos y Titulación. Cuatro plantillas de titulación independientes: convocatorias, calificaciones ordinarias, calificaciones de supletorio y resultados. Las dos plantillas de notas contienen cinco hojas según modalidad; se admiten las hojas y encabezados históricos de las primeras tres modalidades. Nota final ingresada directamente (no calculada); notas de 0 a 10, fecha AAAA-MM-DD y hora HH:MM; resultados oficiales Pendiente/Aprobado/Supletorio/Reprobado. Se valida el archivo completo antes de confirmar; cédula como clave, excepto convocatoria por cédula + tipo de evaluación. Celdas vacías y registros ausentes se conservan; cero es una nota válida. Las cargas y exportaciones son locales en memoria; no existe publicación real ni almacenamiento permanente. No cargar datos personales reales mientras no se habilite un acceso privado. Los conteos de inicio son locales. 

Se corrigió la sintaxis del archivo de reglas de Firestore del repositorio, conservando el acceso de solo creación para solicitudes. No se publicaron las reglas en Firebase Console. Verificar reglas y cualquier aplicación compartida antes de activar. 

### Navegación de perfil
La entrada solicita la cédula y abre Resumen con el progreso y estado general, y las cinco pestañas sin consultar datos privados. El formulario de contacto se encuentra en Perfil y no bloquea la navegación. La cédula no autentica ni se utiliza para leer expedientes; el estado de envío se conserva solo durante la sesión. El aviso de perfil pendiente permite completar el registro o cambiar de cédula.


## Seguimiento del progreso de titulación
Según el manual de trabajo del ITS Japón (2026-12-17), cada modalidad tiene hitos particulares; Ensayo no exige un curso específico, Artículo Científico no exige anteproyecto ni lector y Proyecto Experimental no exige defensa oral ni tutorías. Complexivo diferencia teoría y práctica. El área Requisitos permite validar localmente siete controles por área responsable; los controles de certificado médico y libro permanecen separados y pendientes de parametrizar. El progreso combina esos controles, hitos confirmados y resultado oficial de Titulación. Se conserva Cronograma, Requisitos, Titulación y Perfil; Resumen es una pestaña independiente y la entrada principal. La barra de progreso solo aparece en Resumen, también en la vista previa administrativa. En Estudiantes se puede simular la vista por cédula con ficha académica, calendario y cuenta regresiva, requisitos, calificaciones, resultado y avance; exclusivamente datos ficticios de la sesión. Se distinguen generación de acta, estado Graduado en SGA, firma/archivo, emisión y registro del título e incorporación; los detalles de las tres últimas etapas requieren validación institucional. La ponderación igual por hito completado es provisional. El ingreso público por cédula conduce directamente a Resumen y no autentica ni consulta expedientes; el registro se realiza en Perfil; los módulos personales permanecen sin verificar. No se han cambiado Firebase ni las reglas. Descargar las nuevas plantillas de seguimiento; la plantilla de estudiantes conserva las seis columnas originales y añade campos opcionales. No hay persistencia ni publicación de datos locales.


## Google Calendar sin API
Botón junto a Mi perfil, exportación ICS del cronograma y convocatorias confirmadas y enlaces para añadir individualmente en Google Calendar. La importación y el guardado se confirman en Google; no se consultan cuentas, se usa OAuth ni se sincronizan cambios. Las fechas generales son de día completo (fin inclusivo), las convocatorias mantienen hora de inicio en America/Guayaquil; sin hora final se utiliza reserva provisional de un minuto, indicada en el evento. Los archivos incluyen recordatorios de 5 y 1 día, cuya aplicación depende de Google Calendar y la configuración del usuario. Resumen muestra avisos de próximos eventos y Cronograma cuenta regresiva por actividad. No se incluyen cédulas, nombres, notas ni observaciones en eventos; los títulos y lugares deben ser institucionales sin datos personales. La exportación real se habilitará únicamente con datos de una sesión privada; la vista previa administrativa admite datos ficticios con etiqueta PRUEBA. No se han modificado reglas de Firebase.


## Actas de evaluación del componente práctico del examen complexivo
- Administración: https://jeffer91.github.io/estutitJapon/?area=admin → **Actas de evaluación**.
- Docentes: https://jeffer91.github.io/estutitJapon/?area=docente.
- Demostración docente sin cuenta: https://jeffer91.github.io/estutitJapon/?area=docente&demo=1. Permite simular las tres evaluaciones con un estudiante ficticio y ver el promedio y el acta en memoria. No escribe en Firebase ni conserva datos al recargar.
- Descargar la plantilla XLSX, completar la hoja Actas (cédula, estudiante, carrera, tema, fecha, horas y tres docentes con sus correos), validar y revisar. El alta de cada acta y sus tres asignaciones es transaccional; la clave de cédula + fecha + hora impide sobrescrituras. Conserva los ceros iniciales. Los duplicados se omiten; los fallos se conservan para revisar/reintentar.
- Cada docente inicia sesión con su correo verificado, visualiza únicamente sus evaluaciones asignadas, califica los cinco criterios (3+2+2+2+1), y confirma una única vez. Las notas individuales se suman, la nota consolidada **provisional** es el promedio de las tres sobre 10, redondeado a dos decimales; no se convierte en resultado oficial ni se combina con la teoría.
- Administración puede actualizar el seguimiento, exportar calificaciones en Excel, consultar la vista previa, descargar PDF A4 individual, imprimir o descargar un ZIP de actas completas. Las firmas se dejan en blanco para firma manuscrita; no se simula una firma electrónica. El diseño reproduce la estructura y los textos visibles de las fotografías usando el logo disponible del repositorio; el membrete y marca de agua son aproximaciones que deben validarse con el archivo original.
- El nuevo módulo utiliza autenticación de Firebase exclusivamente para administración de actas y docentes. El portal estudiantil y los otros módulos administrativos siguen tal como estaban. La plantilla/validación/vista previa no requiere cuenta, pero no se publican datos ni se consultan actas remotas sin autorización. Usar datos ficticios hasta completar las pruebas siguientes.

### Activación privada (pendiente de realizar en Firebase Console)
1. En el proyecto japon-49890, activar Authentication → método correo/contraseña; autorizar el dominio jeffer91.github.io si es necesario. Crear las cuentas individuales de Titulación y docentes. Los usuarios deben verificar sus correos; el portal ofrece envío de verificación y recuperación de contraseña. Utilizar correos en minúsculas en cuentas y Excel.
2. En Firestore, crear mediante consola un documento vacío o con campo administrativo en `estutit_admins/{UID-del-administrador}` únicamente para cada cuenta autorizada. No usar correo ni PIN como UID. El cliente no crea estos roles.
3. Revisar y combinar los nuevos bloques de reglas de `firestore.rules` para estutit_admins, estutit_actas_complexivo y estutit_evaluaciones_complexivo con las reglas vigentes de las demás apps del proyecto; no reemplazar reglas ajenas ni permitir lecturas o escrituras globales. El código comprueba que la lectura anónima del módulo esté denegada antes de publicar.
4. Probar con datos ficticios: administrador autorizado, dos docentes distintos, cuenta no autorizada y navegador sin sesión. Verificar denegación de listado anónimo, edición de actas, lectura de otro docente, modificación del tema, repetición de evaluación y carga por docente. Las evaluaciones quedan inmutables tras el envío; cualquier corrección requiere un procedimiento de administración autorizado fuera del portal.
5. Las reglas se guardan en este repositorio, pero no se han publicado en el proyecto Firebase; la activación requiere permisos y pruebas reales. No cargar registros reales hasta verificar las reglas y el acceso. Las firmas manuscritas deben recabarse sobre el PDF conforme al procedimiento institucional.

Pruebas del núcleo: `node --test actas-test.mjs`.


## Cronogramas generales conectados a Firebase
La pestaña Cronograma consulta la colección `estutit_cronogramas_publicos` del proyecto `japon-49890` mediante una consulta con `publicado == true` y paginación (100 por consulta, máximo 500). No usa la cédula ni lee expedientes individuales. Los filtros son carrera, período, modalidad de estudios, modalidad de titulación y sede. El cronograma seleccionado habilita avisos generales, cuenta regresiva y exportación a Google Calendar. El Resumen y el progreso individual permanecen separados y sin datos privados hasta autenticación.

**Activación:** revisar las reglas vigentes en Firebase Console y añadir únicamente el bloque `match /estutit_cronogramas_publicos/{id}` de `firestore.rules` dentro de `match /databases/{database}/documents`. No sustituir las reglas de otras aplicaciones del proyecto. La lectura es pública solo para documentos publicados; escritura por navegador denegada. Las cuentas IAM pueden publicar y deben garantizar que el contenido sea exclusivamente general. La regla del repositorio no se despliega automáticamente.

En Administración → Cronograma: cargar Excel, validar y descargar «Preparar JSON público para Firebase». Se excluyen las observaciones del Excel. Revisar los títulos y todos los campos para eliminar cédulas, nombres de estudiantes, calificaciones y convocatorias individuales. Publicar un documento por grupo en la colección indicada mediante Firebase Console (o el script IAM incluido: `node publicar-cronograma.mjs cronograma_publico.json --confirmar-publicacion`, con gcloud autenticado y permisos de Firestore). El script sin la bandera solo valida y muestra el ID. Para retirar un cronograma, establecer `publicado=false` en Firebase Console. No se publican calendarios ficticios ni datos automáticamente.


## Encuesta y seguimiento de titulación
- Estudiantes: https://jeffer91.github.io/estutitJapon/encuesta/
- Administración e importación: https://jeffer91.github.io/estutitJapon/encuesta/admin.html

Módulo independiente con conexión directa a Firestore (plan Spark), sin Authentication y sin servidor. Sustituye a la API anterior en Render. La activación, el modelo de seguridad y sus límites están en `encuesta/INTEGRACION.md`.
