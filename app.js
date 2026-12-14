import {initializeApp} from 'https://www.gstatic.com/firebasejs/10.14.1/firebase-app.js';
import {getAuth,onAuthStateChanged,createUserWithEmailAndPassword,signInWithEmailAndPassword,sendEmailVerification,sendPasswordResetEmail,signOut,reload,getIdToken} from 'https://www.gstatic.com/firebasejs/10.14.1/firebase-auth.js';
import {getFirestore,doc,collection,getDocFromServer,getDocsFromServer,query,limit,where,documentId,writeBatch,updateDoc,serverTimestamp} from 'https://www.gstatic.com/firebasejs/10.14.1/firebase-firestore.js';
const config={apiKey:"AIzaSyDxKo3LsyEhaeIjXYlXrFl2xZt_-Nf82cA",authDomain:"japon-49890.firebaseapp.com",projectId:"japon-49890",storageBucket:"japon-49890.firebasestorage.app",messagingSenderId:"236964313579",appId:"1:236964313579:web:d6faa8369a2687915081ae"};
const app=initializeApp(config), auth=getAuth(app), db=getFirestore(app);
auth.languageCode='es';
const probe=getFirestore(initializeApp(config,'estutit-security-probe'));
const $=id=>document.getElementById(id), panels=['authPanel','verifyPanel','studentPanel','adminPanel'];
const STUDENTS='estutit_estudiantes', ADMINS='estutit_admins', IDS='estutit_cedulas';
const careers=['Administración','Administración de Empresas','Administración de Empresas e Inteligencia de Negocios','Administración del Talento Humano','Automatización e Instrumentación','Contabilidad','Contabilidad y Asesoría Tributaria','Contabilidad y Tributación','Desarrollo de Software','Desarrollo e Innovación Empresarial','Educación Básica','Educación e Innovación','Educación Inclusiva','Educación Inicial','Enfermería','Enfermería Veterinaria','Entrenamiento Deportivo','Estética Integral','Gastronomía','Gestión del Talento Humano','Inteligencia Artificial','Marketing','Mecánica Automotriz','Odontología','Rehabilitación Física','Sistemas de Información y Ciberseguridad','Transporte y Movilidad Sostenible'].sort((a,b)=>a.localeCompare(b,'es'));
const modes=['Presencial','En línea','Intensivo','Trayectoria profesional'];
let profile=null, adminRows=[], filtered=[], editId=null, generation=0;
function option(value,label=value){const o=document.createElement('option');o.value=value;o.textContent=label;return o}
for(const c of careers)$('career').append(option(c));
$('career').append(option('__other__','Otra carrera (especificar)'));
function status(message,type=''){const n=$('status');n.textContent=message;n.className='notice'+(type?' '+type:'')}
function show(id){for(const p of panels)$(p).hidden=p!==id}
function fail(e){const code=e?.code||'';const msgs={'auth/invalid-credential':'Correo o contraseña incorrectos.','auth/email-already-in-use':'Ya existe una cuenta. Inicia sesión o recupera tu contraseña.','auth/weak-password':'La contraseña debe tener al menos 6 caracteres.','auth/operation-not-allowed':'El acceso por correo y contraseña aún no está habilitado en Firebase.','auth/too-many-requests':'Demasiados intentos. Inténtalo más tarde.','permission-denied':'Operación denegada. Comprueba que los datos sean correctos, que la cédula no esté registrada y que Firebase tenga las reglas publicadas.','unavailable':'No hay conexión con Firebase. Intenta nuevamente.'};status(msgs[code]||e?.message||'No se pudo completar la operación.','error')}
async function denied(action){try{await action();return false}catch(e){if(e.code==='permission-denied')return true;throw e}}
async function securityCheck(){
 const checks=await Promise.all([
 denied(()=>getDocFromServer(doc(probe,STUDENTS,'__security_probe__'))),
 denied(()=>getDocsFromServer(query(collection(probe,STUDENTS),where(documentId(),'==','__security_probe__'),limit(1)))),
 denied(()=>getDocFromServer(doc(probe,ADMINS,'__security_probe__'))),
 denied(()=>getDocFromServer(doc(probe,IDS,'__security_probe__')))]);
 if(checks.some(x=>!x))throw new Error('Registro bloqueado: Firestore permite accesos públicos. Titulación debe publicar las reglas de seguridad antes de recibir datos.');
}
async function busy(button,action){if(button.disabled)return;button.disabled=true;try{await action()}catch(e){fail(e)}finally{button.disabled=false}}
const form=$('studentForm'), field=name=>form.elements.namedItem(name);
function other(){const isOther=$('career').value==='__other__';$('otherWrap').hidden=!isOther;$('otherCareer').required=isOther}
$('career').addEventListener('change',other);
function setProfile(user,data){
 profile=data;form.reset();
 for(const key of ['cedula','nombres','apellidos','carrera','modalidad','correoPersonal','celular','correoInstitucional','telegram']){
  if(key==='carrera'&&data?.carrera&&!careers.includes(data.carrera)){$('career').value='__other__';$('otherCareer').value=data.carrera}
  else field(key).value=data?.[key]??(key==='correoPersonal'?user.email:'');
 }
 for(const key of ['cedula','nombres','apellidos'])field(key).readOnly=!!data;
 for(const key of ['carrera','modalidad'])field(key).disabled=!!data;
 $('otherCareer').readOnly=!!data;other();
 field('correoPersonal').readOnly=!data;
 field('consentimiento').checked=!!data;field('consentimiento').disabled=!!data;
 $('profileTitle').textContent=data?'Mis datos registrados':'Registro de datos';
 $('profileHelp').textContent=data?'Puedes actualizar tus datos de contacto.':'Completa tus datos para que Titulación pueda comunicarse contigo.';
 $('save').textContent=data?'Actualizar contacto':'Guardar datos';
}
async function session(user){
 const seq=++generation;profile=null;adminRows=[];filtered=[];$('students').replaceChildren();$('editForm').reset();if($('editDialog').open)$('editDialog').close();editId=null;show(null);$('logout').hidden=!user;
 if(!user){show('authPanel');status('Ingresa con tu cuenta o crea una nueva.');return}
 try{
  if(!user.emailVerified){show('verifyPanel');status('Tu correo todavía no está verificado.');return}
  await getIdToken(user,true);await securityCheck();
  const role=await getDocFromServer(doc(db,ADMINS,user.uid));
  if(seq!==generation)return;
  if(role.exists()){show('adminPanel');status('Acceso autorizado a Titulación.','ok');await loadAdmin(seq);return}
  const result=await getDocFromServer(doc(db,STUDENTS,user.uid));
  if(seq!==generation)return;
  setProfile(user,result.exists()?result.data():null);show('studentPanel');
  status(result.exists()?'Registro recuperado.':'Completa el formulario para registrar tus datos.',result.exists()?'ok':'');
 }catch(e){if(seq===generation)fail(e)}
}
$('authForm').addEventListener('submit',e=>{e.preventDefault();busy(e.submitter||$('authForm').querySelector('button'),async()=>{await signInWithEmailAndPassword(auth,$('authEmail').value.trim(),$('authPass').value)})});
$('signup').onclick=()=>busy($('signup'),async()=>{
 if(!$('authForm').reportValidity())return;
 const result=await createUserWithEmailAndPassword(auth,$('authEmail').value.trim(),$('authPass').value);
 await sendEmailVerification(result.user);status('Cuenta creada. Revisa tu correo y verifica tu dirección.','ok');
});
$('reset').onclick=()=>busy($('reset'),async()=>{if(!$('authEmail').reportValidity())return;await sendPasswordResetEmail(auth,$('authEmail').value.trim());status('Si la cuenta existe, recibirás instrucciones para recuperar la contraseña.','ok')});
$('verified').onclick=()=>busy($('verified'),async()=>{const u=auth.currentUser;if(!u)return;await reload(u);await session(u)});
$('resend').onclick=()=>busy($('resend'),async()=>{if(!auth.currentUser)return;await sendEmailVerification(auth.currentUser);status('Correo de verificación reenviado.','ok')});
$('logout').onclick=()=>busy($('logout'),async()=>{await signOut(auth);$('authForm').reset()});
function contacts(f){const value=k=>f.elements.namedItem(k).value.trim();const celular=value('celular').replace(/[\s()-]/g,'');if(!/^\+?\d{9,15}$/.test(celular))throw new Error('Ingresa un número celular válido (9 a 15 dígitos, con prefijo internacional opcional).');return {correoPersonal:value('correoPersonal'),correoInstitucional:value('correoInstitucional'),celular,telegram:value('telegram'),fechaActualizacion:serverTimestamp()}}
form.addEventListener('submit',e=>{e.preventDefault();busy($('save'),async()=>{
 const user=auth.currentUser;if(!user?.emailVerified)throw new Error('Verifica tu correo primero.');
 const data=contacts(form);await securityCheck();
 const ref=doc(db,STUDENTS,user.uid);
 if(profile){await updateDoc(ref,data)}
 else {
  const cedula=field('cedula').value.trim(), nombres=field('nombres').value.trim(), apellidos=field('apellidos').value.trim(), carrera=$('career').value==='__other__'?$('otherCareer').value.trim():$('career').value, modalidad=field('modalidad').value;
  if(!/^\d{10}$/.test(cedula)||!nombres||!apellidos||!carrera||!modes.includes(modalidad)||!field('consentimiento').checked)throw new Error('Completa correctamente todos los campos obligatorios.');
  const batch=writeBatch(db);
  batch.set(ref,{...data,correoPersonal:user.email,uid:user.uid,cedula,nombres,apellidos,carrera,modalidad,consentimiento:true,fechaRegistro:serverTimestamp()});
  batch.set(doc(db,IDS,cedula),{uid:user.uid});
  await batch.commit();
 }
 const latest=await getDocFromServer(ref);setProfile(user,latest.data());status('Datos guardados correctamente.','ok');
})});
async function loadAdmin(seq=generation){
 await securityCheck();
 const snap=await getDocsFromServer(collection(db,STUDENTS));
 if(seq!==generation)return;
 adminRows=snap.docs.map(d=>({...d.data(),id:d.id})).sort((a,b)=>String(a.apellidos).localeCompare(String(b.apellidos),'es'));
 const prev=$('careerFilter').value;$('careerFilter').replaceChildren(option('','Todas'));
 for(const c of [...new Set(adminRows.map(r=>r.carrera))].sort((a,b)=>a.localeCompare(b,'es')))$('careerFilter').append(option(c));
 $('careerFilter').value=prev;renderRows();
}
const normal=s=>String(s??'').normalize('NFD').replace(/[\u0300-\u036f]/g,'').toLowerCase();
function renderRows(){
 const search=normal($('search').value),career=$('careerFilter').value,mode=$('modeFilter').value;
 filtered=adminRows.filter(r=>(!career||r.carrera===career)&&(!mode||r.modalidad===mode)&&normal([r.cedula,r.nombres,r.apellidos,r.correoPersonal,r.correoInstitucional,r.celular].join(' ')).includes(search));
 $('total').textContent=adminRows.length;$('filtered').textContent=filtered.length;$('export').disabled=!filtered.length;
 const body=$('students');body.replaceChildren();
 for(const r of filtered){const tr=document.createElement('tr');for(const val of [r.cedula,[r.nombres,r.apellidos].join(' '),r.carrera,r.modalidad,r.correoPersonal,r.celular,r.correoInstitucional,r.telegram]){const td=document.createElement('td');td.textContent=val||'—';tr.append(td)}const td=document.createElement('td'), btn=document.createElement('button');btn.textContent='Editar';btn.className='secondary';btn.onclick=()=>openEdit(r);td.append(btn);tr.append(td);body.append(tr)}
 if(!filtered.length){const tr=document.createElement('tr'),td=document.createElement('td');td.colSpan=9;td.textContent='No hay estudiantes que coincidan.';tr.append(td);body.append(tr)}
}
function openEdit(r){editId=r.id;$('editName').textContent=r.nombres+' '+r.apellidos;for(const k of ['correoPersonal','correoInstitucional','celular','telegram'])$('editForm').elements.namedItem(k).value=r[k]||'';$('editDialog').showModal()}
$('cancelEdit').onclick=()=>$('editDialog').close();
$('editForm').addEventListener('submit',e=>{e.preventDefault();busy(e.submitter||$('editForm').querySelector('button'),async()=>{if(!editId)throw new Error('Selecciona un estudiante.');await securityCheck();await updateDoc(doc(db,STUDENTS,editId),contacts($('editForm')));$('editDialog').close();await loadAdmin();status('Contacto actualizado.','ok')})});
$('search').oninput=renderRows;$('careerFilter').onchange=renderRows;$('modeFilter').onchange=renderRows;
$('refresh').onclick=()=>busy($('refresh'),async()=>{await loadAdmin();status('Listado actualizado.','ok')});
function csv(v){let s=String(v??'');if(/^[\s]*[=+@-]/.test(s)||/^[\t\r\n]/.test(s)||/^0\d+$/.test(s))s="'"+s;return '"'+s.replaceAll('"','""')+'"'}
$('export').onclick=()=>{if(!filtered.length)return;const keys=['cedula','nombres','apellidos','carrera','modalidad','correoPersonal','celular','correoInstitucional','telegram'];const titles=['Cédula','Nombres','Apellidos','Carrera','Modalidad','Correo personal','Celular','Correo institucional','Telegram'];const content='\uFEFF'+[titles.map(csv).join(';'),...filtered.map(r=>keys.map(k=>csv(r[k])).join(';'))].join('\r\n');const url=URL.createObjectURL(new Blob([content],{type:'text/csv;charset=utf-8'}));const a=document.createElement('a');a.href=url;a.download='estutit-estudiantes.csv';a.click();setTimeout(()=>URL.revokeObjectURL(url),1000)};
(async()=>{try{await securityCheck();onAuthStateChanged(auth,session)}catch(e){fail(e)}})();
