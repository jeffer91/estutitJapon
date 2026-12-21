# Encuesta y seguimiento de titulación

Conexión directa del navegador a Firestore (proyecto `japon-49890`, plan Spark). Sin Authentication, Render ni servidores.

## Activación (una sola vez)

1. Abre `encuesta/admin.html` → **Primera configuración** → **Generar clave**. Guárdala en un gestor de contraseñas.
2. Copia el bloque de reglas que muestra la página y pégalo en Firebase → Firestore → Reglas, dentro de `match /databases/{database}/documents`. Reemplaza las líneas anteriores de `estutit_encuesta_perfiles`, `estutit_encuestas` y `estutit_seguimiento`, si existen. Conserva las reglas de las demás aplicaciones. Publica.
3. Vuelve a la página y pulsa **Comprobar y activar**. Se comprueba en Firebase que un visitante no pueda listar, leer lo reservado ni modificar datos. Si algo está abierto, no se activa.
4. Importa primero un archivo con datos ficticios, responde una encuesta y revisa el panel.

`firestore.rules` contiene el mismo bloque con la huella `PENDIENTE`, que no deja entrar a nadie. Publicarlo tal cual cierra el módulo.

## Cómo se protegen los datos

| Dato | Dónde se guarda | Quién accede |
|---|---|---|
| Nombres, apellidos, carrera, período y sede | `estutit_encuesta_perfiles/{cédula}` | Quien escriba la cédula exacta. No se puede listar |
| Respuestas recién enviadas | `estutit_encuestas/{id}` | Cualquiera puede ver el sobre cifrado; solo la clave lo abre |
| Expediente: ficha con correos y teléfono, respuestas, seguimiento e historial | Subcolecciones de `estutit_encuesta_config/{ruta secreta}` | Solo quien tiene la clave, y los propietarios del proyecto en Firebase |

- La clave es aleatoria (unos 148 bits). De ella se deriva la ruta secreta; las reglas comparan el SHA-256 de esa ruta con la huella publicada.
- Las escrituras administrativas en rutas públicas incluyen en el mismo lote una prueba de la clave en `estutit_encuesta_sesiones/admin`, que nadie puede leer.
- Al abrir o actualizar el panel, las respuestas se descifran, se validan, pasan al expediente y se borran del buzón.

## Límites que conviene conocer

- **La cédula no demuestra identidad.** Quien conozca la cédula de otra persona puede ver su nombre y carrera, y responder en su nombre. Confirma los datos importantes con el estudiante.
- **La clave es compartida.** El responsable de cada gestión es el nombre que se escribe, no una identidad comprobada. Cambia la clave (sección **Clave**) cuando alguien deje el equipo.
- **Sin protección contra abuso masivo.** Alguien podría enviar respuestas falsas o agotar la cuota diaria. Los envíos con cédulas fuera de la base se descartan.
- **Cuota Spark:** 50 000 lecturas y 20 000 escrituras al día para todo el proyecto. Importar un estudiante usa unas dos escrituras. El panel guarda una copia local cifrada para descargar solo los cambios.
- Antes de usar datos reales, la institución debe aprobar el aviso de privacidad: responsable, plazo de conservación y canal para ejercer derechos.

- **Documentos extranjeros:** los pasaportes con letras y números se aceptan solos; los que tienen solo números se confirman en «Novedades». La ficha se guarda con un identificador de 10 dígitos que empieza en 99, para no cambiar las reglas, y el documento real solo está en el expediente privado.

## Criterios de cálculo

- **Graduado:** estado 9. Quien ya se incorporó y espera el título (estado 8) cuenta como no graduado.
- **No graduados:** solo estudiantes con estado conocido; los demás figuran como «sin información».
- **Estado vigente:** el más reciente entre la última respuesta y la actualización administrativa.
- **Satisfacción y NPS:** se preguntan en los estados 8 y 9. NPS = % promotores (9-10) − % detractores (0-6).
- **Días de espera:** desde el cumplimiento de requisitos, la aprobación o la incorporación, según el estado, hasta la notificación o hasta hoy.

## Pruebas

En `pruebas-encuesta/`: `npm test` (cálculos, importación, cifrado y exportación) y `npm install && npm run reglas` (reglas con el emulador oficial; requiere Java 21). GitHub Actions ejecuta ambas al publicar en `main`.


## Encuesta v23 — graduación, recuperación y satisfacción

El estudiante se identifica como antes, declara si ya se graduó y selecciona su modalidad. Para graduados se ofrecen las cinco modalidades identificadas (sin «otra modalidad»); se pregunta si se incorporó y recibió su título, se califican cinco aspectos sencillos, más recomendación NPS y mejora opcional. Para no graduados se ofrecen las tres modalidades vigentes o sin selección, se identifica el impedimento y se pregunta solo por requisitos, etapa de modalidad o trámite según corresponda. El certificado médico es un control de defensa; las horas y el nivel de idioma no se afirman universales en el nuevo formulario.

Las respuestas v23 viajan por el mismo buzón cifrado y se validan de nuevo al recogerlas. Se conserva el historial y la validación de los formatos anteriores; la declaración no reemplaza una graduación confirmada explícitamente por administración. Los nuevos campos aparecen en fichas, filtros, indicadores y archivos Excel. No se modifica el esquema Firestore ni se despliegan reglas. Recargar el panel de administración antes de difundir la nueva encuesta: una pestaña antigua no entiende los datos v23. Probar con datos ficticios antes de uso masivo.
