# EstuTit Japón — Firebase Spark sin Authentication

Entradas de GitHub Pages:
- Estudiantes: https://jeffer91.github.io/estutitJapon/
- Herramientas administrativas: https://jeffer91.github.io/estutitJapon/?area=admin
- Administración privada real: https://console.firebase.google.com/project/japon-49890/firestore/data

La rama main no usa Authentication, Cloud Functions ni Render. El estudiante envía una solicitud pendiente de aprobación. No se recopila PIN ni se abre lectura pública. Para activar el registro, publicar firestore.rules en Firebase Console después de revisar cualquier otra aplicación que comparta el proyecto y eliminar reglas públicas solapadas. El chequeo del navegador no sustituye las reglas ni las pruebas de acceso. No se han desplegado reglas ni efectuado pruebas reales. La solicitud pública no verifica identidad ni previene todos los abusos o duplicados; revisar cada solicitud antes de asignar datos.

El área administrativa de Pages únicamente prepara Excel en memoria del navegador: descarga plantillas, valida y visualiza, combina datos académicos por cédula conservando filas ausentes y celdas vacías, reemplaza cronogramas coincidentes y permite descargar resultados locales. No tiene acceso a datos privados de Firebase, no es un inicio de sesión administrativo y no publica cronogramas. La consola de Firebase, protegida por permisos IAM, es el único acceso administrativo a los registros reales. Probar con datos ficticios. El lector Excel se carga desde CDN oficial de SheetJS; revisar dependencia antes del uso institucional.

Pendiente: autenticación segura por PIN y cronogramas personalizados, aprobación y publicación sincronizadas, estadísticas reales. No se puede hacer una autorización segura basada en un PIN corto exclusivamente con Firestore público. No se ha almacenado el PIN administrativo ni se ha abierto ninguna colección a lecturas públicas. Las colecciones anteriores se conservan; no hay migración automática.
