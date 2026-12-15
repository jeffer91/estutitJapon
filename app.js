import {initializeApp} from 'https://www.gstatic.com/firebasejs/10.14.1/firebase-app.js';
import {getFirestore,doc,collection,getDocFromServer,getDocsFromServer,query,limit,where,documentId,writeBatch,serverTimestamp} from 'https://www.gstatic.com/firebasejs/10.14.1/firebase-firestore.js';
const config={apiKey:"AIzaSyDxKo3LsyEhaeIjXYlXrFl2xZt_-Nf82cA",authDomain:"japon-49890.firebaseapp.com",projectId:"japon-49890",storageBucket:"japon-49890.firebasestorage.app",messagingSenderId:"236964313579",appId:"1:236964313579:web:d6faa8369a2687915081ae"};
const db=getFirestore(initializeApp(config));
const $=id=>document.getElementById(id);
const STUDENTS='estutit_estudiantes', IDS='estutit_cedulas';
const careers=['Administración','Administración de Empresas','Administración de Empresas e Inteligencia de Negocios','Administración del Talento Humano','Automatización e Instrumentación','Contabilidad','Contabilidad y Asesoría Tributaria','Contabilidad y Tributación','Desarrollo de Software','Desarrollo e Innovación Empresarial','Educación Básica','Educación e Innovación','Educación Inclusiva','Educación Inicial','Enfermería','Enfermería Veterinaria','Entrenamiento Deportivo','Estética Integral','Gastronomía','Gestión del Talento Humano','Inteligencia Artificial','Marketing','Mecánica Automotriz','Odontología','Rehabilitación Física','Sistemas de Información y Ciberseguridad','Transporte y Movilidad Sostenible'].sort((a,b)=>a.localeCompare(b,'es'));
const modes=['Presencial','En línea','Intensivo','Trayectoria profesional'];
const form=$('studentForm'), field=name=>form.elements.namedItem(name);
function option(value,label=value){const o=document.createElement('option');o.value=value;o.textContent=label;return o}
for(const c of careers)$('career').append(option(c));
$('career').append(option('__other__','Otra carrera (especificar)'));
function other(){const isOther=$('career').value==='__other__';$('otherWrap').hidden=!isOther;$('otherCareer').required=isOther}
$('career').addEventListener('change',other);
function status(message,type=''){const n=$('status');n.textContent=message;n.className='notice'+(type?' '+type:'')}
async function denied(action){try{await action();return false}catch(e){if(e.code==='permission-denied')return true;throw e}}
async function securityCheck(){
 const probeId=doc(collection(db,STUDENTS)).id;
 const checks=await Promise.all([
 denied(()=>getDocFromServer(doc(db,STUDENTS,probeId))),
 denied(()=>getDocsFromServer(query(collection(db,STUDENTS),where(documentId(),'==',probeId),limit(1)))),
 denied(()=>getDocFromServer(doc(db,IDS,'0000000000')))]);
 if(checks.some(x=>!x))throw new Error('Registro temporalmente deshabilitado: Titulación debe proteger la base de datos antes de recibir información.');
}
function fail(e){const msgs={'permission-denied':'No fue posible registrar los datos. Verifica la información o comunícate con Titulación si ya enviaste un registro.','unavailable':'No hay conexión con Firebase. Intenta nuevamente.'};status(msgs[e?.code]||e?.message||'No se pudo completar la operación.','error')}
function data(){
 const val=k=>field(k).value.trim();
 const cedula=val('cedula'), nombres=val('nombres'), apellidos=val('apellidos'), modalidad=val('modalidad'), carrera=val('carrera')==='__other__'?$('otherCareer').value.trim():val('carrera');
 const correoPersonal=val('correoPersonal'), correoInstitucional=val('correoInstitucional'), celular=val('celular').replace(/[\s()-]/g,''), telegram=val('telegram');
 const email=/^[^\s@]+@[^\s@]+\.[^\s@]+$/;
 if(!/^\d{10}$/.test(cedula)||!nombres||!apellidos||!carrera||!modes.includes(modalidad)||!field('consentimiento').checked)throw new Error('Completa correctamente los campos obligatorios.');
 if(!email.test(correoPersonal)||!email.test(correoInstitucional))throw new Error('Verifica ambos correos electrónicos.');
 if(!/^\+?\d{9,15}$/.test(celular))throw new Error('Ingresa un celular válido de 9 a 15 dígitos.');
 return {cedula,nombres,apellidos,carrera,modalidad,correoPersonal,correoInstitucional,celular,telegram,consentimiento:true,fechaRegistro:serverTimestamp(),fechaActualizacion:serverTimestamp()};
}
form.addEventListener('submit',async e=>{
 e.preventDefault();const save=$('save');if(save.disabled)return;save.disabled=true;
 try{
  const values=data();status('Enviando información…');await securityCheck();
  const ref=doc(collection(db,STUDENTS));
  const batch=writeBatch(db);
  batch.set(ref,{...values,uid:ref.id});
  batch.set(doc(db,IDS,values.cedula),{uid:ref.id});
  await batch.commit();
  form.reset();other();$('studentPanel').hidden=true;$('successPanel').hidden=false;
  status('Registro enviado correctamente.','ok');$('successPanel').scrollIntoView({behavior:'smooth',block:'start'});
 }catch(e){fail(e)}finally{save.disabled=false}
});
$('newRegistration').onclick=()=>{$('successPanel').hidden=true;$('studentPanel').hidden=false;status('Completa tus datos para enviar el registro.');$('studentPanel').scrollIntoView({behavior:'smooth',block:'start'})};
(async()=>{try{await securityCheck();$('save').disabled=false;status('Completa tus datos. No necesitas cuenta ni contraseña.')}catch(e){fail(e);$('save').disabled=true}})();
