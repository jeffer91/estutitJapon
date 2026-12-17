import {adminActas,teacherActas} from './actas-ui.mjs';
import {PUBLIC_COLLECTION,decodePublicSchedule,filterPublicSchedules,scheduleOptions,buildPublicSchedule} from './public-schedules.mjs';
import {initializeApp} from 'https://www.gstatic.com/firebasejs/10.14.1/firebase-app.js';
import {getFirestore,doc,collection,getDocFromServer,getDocsFromServer,query,where,documentId,limit,orderBy,startAfter,setDoc,serverTimestamp} from 'https://www.gstatic.com/firebasejs/10.14.1/firebase-firestore.js';
const db=getFirestore(initializeApp({apiKey:"AIzaSyDxKo3LsyEhaeIjXYlXrFl2xZt_-Nf82cA",authDomain:"japon-49890.firebaseapp.com",projectId:"japon-49890",storageBucket:"japon-49890.firebasestorage.app",messagingSenderId:"236964313579",appId:"1:236964313579:web:d6faa8369a2687915081ae"}));
const $=id=>document.getElementById(id),view=$('view'),status=$('status');
const academic=['Carrera','Período académico','Modalidad de estudios','Modalidad de titulación','Sede'],studentHeaders=['Cédula',...academic,'Nombres','Apellidos','Celular','Correo personal','Correo institucional','Telegram'],activityHeaders=['Actividad','Fecha inicio','Fecha fin','Observaciones'];
const modes=['Presencial','En línea','Intensivo','Trayectoria profesional'];
const requests='estutit_solicitudes';
function el(tag,attrs={},...children){const n=document.createElement(tag);for(const [k,v] of Object.entries(attrs))if(v!=null&&v!==false)n.setAttribute(k,v===true?'':v);for(const c of children.flat(Infinity))if(c!=null)n.append(c instanceof Node?c:document.createTextNode(String(c)));return n}
function show(msg='',kind=''){status.hidden=!msg;status.className='notice'+(kind?' '+kind:'');status.textContent=msg}
function btn(label,fn,secondary=false){const b=el('button',{type:'button',class:secondary?'secondary':''},label);b.onclick=async()=>{b.disabled=true;show();try{await fn()}catch(e){show(e.message||'No se pudo completar la operación.','error')}finally{b.disabled=false}};return b}
function panel(title,...children){return el('section',{class:'panel'},el('h2',{},title),children)}
function actions(...children){return el('div',{class:'actions'},children)}
function field(label,name,attrs={}){return el('label',{},label,el('input',{name,...attrs}))}
function table(headers,rows){return el('div',{class:'table-wrap'},el('table',{},el('thead',{},el('tr',{},headers.map(h=>el('th',{},h)))),el('tbody',{},rows.map(r=>el('tr',{},r.map(c=>el('td',{},c??'')))))))}
function requireOk(v,msg){if(!v)throw new Error(msg)}
async function denied(action){try{await action();return false}catch(e){if(e.code==='permission-denied')return true;throw e}}
async function securityCheck(){const col=collection(db,requests),id=doc(col).id;const checks=await Promise.all([denied(()=>getDocFromServer(doc(col,id))),denied(()=>getDocsFromServer(query(col,where(documentId(),'==',id),limit(1)))),denied(()=>getDocFromServer(doc(db,'estutit_estudiantes',id))),denied(()=>getDocsFromServer(query(collection(db,'estutit_estudiantes'),where(documentId(),'==',id),limit(1)))),denied(()=>getDocFromServer(doc(db,'estutit_cedulas','0000000000')))]);requireOk(checks.every(Boolean),'El registro todavía no está habilitado. Contacta a Titulación.')}
function navigation(items,initial,content,render){let active=initial;const n=el('nav',{class:'portal-nav','aria-label':'Apartados'});function select(k){active=k;for(const b of n.children){const selected=b.dataset.tab===k;b.className=selected?'':'secondary';b.setAttribute('aria-pressed',String(selected))}show();render(k,content)}for(const [k,label] of items){const b=btn(label,()=>select(k));b.dataset.tab=k;n.append(b)}return {node:n,select}}
function empty(title,message){return panel(title,el('p',{class:'muted'},message))}


const requirementAreas=[
 ['Malla curricular','Coordinación de Carrera'],['Prácticas laborales','Prácticas'],['Vinculación','Vinculación'],['Obligaciones financieras','Colecturía'],['Inglés o segunda lengua','Centro de Idiomas'],['Ejes transversales','Ejes Transversales'],['Carpeta completa','Secretaría']
];
const requirementStatuses=['Sin verificar','Pendiente','No cumple','Cumple','No aplica'];
const requirementHeaders=['Cédula','Requisito','Estado'];
let localRequirements=new Map();
const progressRoutes={
 'Examen Complexivo':{pre:['Curso o seminario de titulación aprobado'],eval:['Examen teórico aprobado','Examen práctico aprobado']},
 'Trabajo de Integración Curricular':{pre:['Curso de titulación aprobado','Tutor asignado','Anteproyecto aprobado','Tutorías completadas','Avances registrados','Escrito aprobado por tutor','Escrito aprobado por lector 1','Escrito aprobado por lector 2'],eval:['Defensa oral aprobada']},
 'Artículo Científico':{pre:['Curso de titulación aprobado','Tutor asignado','Tutorías completadas','Artículo aprobado por tutor','Publicación efectiva acreditada'],eval:['Defensa oral aprobada']},
 'Proyecto Experimental':{pre:['Curso de titulación aprobado','Coordinador asignado como tutor','Anteproyecto aprobado por tutor'],eval:['Examen de proyecto experimental aprobado']},
 'Ensayo':{pre:['Anteproyecto aprobado','Tutor asignado','Tutorías completadas','Escrito aprobado por tutor','Escrito aprobado por lector'],eval:['Defensa oral aprobada']}
};
const progressModes=progressRoutes;
const progressStates=['Sin verificar','Pendiente','En proceso','Completado'];
const reqHito='Requisitos completos',officialHito='Resultado oficial aprobado',gate='Habilitación para evaluación';
const closeSteps=['Calificaciones registradas en SGA','Acta de grado generada','Estado Graduado en SGA','Acta de grado firmada y archivada','Título emitido','Título registrado','Incorporación realizada'];
const derivedHitos=new Set([reqHito,officialHito]);
const progressHeaders=['Cédula','Modalidad','Hito','Estado'];
let localProgress=new Map();
function progressSteps(mode){const r=progressRoutes[mode];return ['Inscripción y mecanismo de titulación registrados',...r.pre,reqHito,gate,...r.eval,officialHito,...closeSteps]}
function reqStatus(id){const r=localRequirements.get(id)||{},states=requirementAreas.map(([h])=>r[h]||'Sin verificar');return states.every(s=>s==='Cumple'||s==='No aplica')&&states.some(s=>s==='Cumple')?'Completado':states.every(s=>s==='Sin verificar')?'Sin verificar':'En proceso'}
function officialStatus(id){const r=titData.resultados.get(id)?.row[1];return r==='Aprobado'?'Completado':r==='Reprobado'||r==='Supletorio'?'En proceso':r==='Pendiente'?'Pendiente':'Sin verificar'}
function mergedProgress(id,raw={}){return {...raw,[reqHito]:reqStatus(id),[officialHito]:officialStatus(id)}}
function progressBlocks(mode){
 const steps=progressSteps(mode),pre=steps.slice(0,steps.indexOf(gate));
 const dependencies=new Map([[gate,pre]]);
 const exams=progressRoutes[mode].eval;
 exams.forEach((h,i)=>dependencies.set(h,[gate,...exams.slice(0,i)]));
 dependencies.set(officialHito,[gate,...exams]);
 closeSteps.forEach((h,i)=>dependencies.set(h,[officialHito,...closeSteps.slice(0,i)]));
 return dependencies
}
function effectiveProgress(mode,raw){const states={...raw};for(const [h,prereqs] of progressBlocks(mode))if(states[h]==='Completado'&&!prereqs.every(p=>states[p]==='Completado'))states[h]='Sin verificar';return states}
function progressPercent(mode,states){const steps=progressSteps(mode),effective=effectiveProgress(mode,states);return Math.floor(100*steps.filter(s=>effective[s]==='Completado').length/steps.length)}
function progressView(mode,states){
 states=effectiveProgress(mode,states);
 const steps=progressSteps(mode),done=steps.filter(s=>states[s]==='Completado').length,pct=progressPercent(mode,states);
 const bar=el('progress',{value:done,max:steps.length,'aria-label':'Avance de titulación',style:'width:100%;height:16px;accent-color:#287a4d;'},pct+'%');
 const details=el('details',{},el('summary',{},'Ver hitos de titulación'),el('div',{class:'mini-grid'},steps.map(s=>{const v=states[s]||'Sin verificar';return el('div',{class:'mini-card'},el('strong',{},s),el('p',{style:'font-size:.8rem;font-weight:650;color:'+(v==='Completado'?'#287a4d':v==='En proceso'?'#876100':'#676171')},(v==='Completado'?'✓ ':v==='En proceso'?'◉ ':'○ ')+v))})));
 return el('div',{},el('div',{class:'section-head'},el('strong',{},mode),el('strong',{class:'stat-num'},pct+'%')),bar,el('p',{class:'muted'},done+' de '+steps.length+' hitos completados · Próximo pendiente: '+(steps.find(s=>states[s]!=='Completado')||'Proceso completado')),details);
}
function unavailableProgress(){return panel('Mi progreso de titulación',el('div',{class:'section-head'},el('strong',{},'Avance por verificar'),el('strong',{class:'muted'},'Sin datos')),el('div',{role:'img','aria-label':'Progreso todavía no disponible',style:'width:100%;height:12px;border-radius:8px;background:#e3deeb'}),el('p',{class:'muted'},'Tu avance personalizado aparecerá cuando se habilite el acceso seguro y Titulación confirme tus hitos.'))}
function verifyProgress(mode,states,id){
 const steps=progressSteps(mode);for(const [h,s] of Object.entries(states))requireOk(steps.includes(h)&&progressStates.includes(s)&&!derivedHitos.has(h),'Hito o estado no válido, o calculado desde otro módulo: '+h);
 const assigned=localStudents.get(id);requireOk(!assigned||canonicalMode(assigned[4])===mode,'La modalidad no coincide con la ficha estudiantil registrada.');const merged=mergedProgress(id,states),effective=effectiveProgress(mode,merged);
 for(const h of steps)if(!derivedHitos.has(h)&&states[h]==='Completado')requireOk(effective[h]==='Completado','Para confirmar '+h+' verifica sus hitos previos, requisitos y resultados oficiales.');
}
function requirementView(id){
 const r=id?localRequirements.get(id)||{}:{};
 return panel('Mis requisitos',table(['Requisito','Área responsable','Estado'],requirementAreas.map(([h,a])=>[h,a,r[h]||'Sin verificar'])),el('p',{class:'muted'},'Certificado médico (ingreso a defensa) y libro (Biblioteca): controles separados según aplicabilidad confirmada; no incluidos en el porcentaje.'));
}
function requirementsPanel(){
 const ced=el('input',{placeholder:'Cédula de prueba',maxlength:10,inputmode:'numeric','aria-label':'Cédula'}),edit=el('div'),file=el('input',{type:'file',accept:'.xlsx','aria-label':'Excel de requisitos'}),out=el('div'),overview=el('div');let fields={};
 function loadEditor(){const r=localRequirements.get(ced.value.trim())||{};fields={};edit.replaceChildren(el('div',{class:'fields'},requirementAreas.map(([h,a])=>{const sel=el('select',{},requirementStatuses.map(v=>el('option',{value:v},v)));sel.value=r[h]||'Sin verificar';fields[h]=sel;return el('label',{},h+' — '+a,sel)})))}
 function render(){overview.replaceChildren(localRequirements.size?preview(['Cédula','Requisitos'],[...localRequirements.keys()].map(id=>[id,reqStatus(id)])):el('p',{class:'muted'},'Sin registros confirmados.'))}
 const save=btn('Confirmar requisitos locales',()=>{const id=ced.value.trim();requireOk(/^\d{10}$/.test(id),'Cédula de prueba inválida.');localRequirements.set(id,Object.fromEntries(Object.entries(fields).map(([h,n])=>[h,n.value])));out.replaceChildren();render();show('Requisitos actualizados localmente.','ok')});
 const upload=btn('Validar Excel',async()=>{out.replaceChildren();const {X,w}=await read(file.files[0]),input=rows(X,w,'Requisitos',requirementHeaders);requireOk(input.length,'Archivo sin registros.');const next=new Map([...localRequirements].map(([id,r])=>[id,{...r}])),seen=new Set();for(const [id,h,s] of input){requireOk(/^\d{10}$/.test(id)&&requirementAreas.some(([name])=>name===h)&&requirementStatuses.includes(s),'Registro inválido: '+id+' '+h);const k=JSON.stringify([id,h]);requireOk(!seen.has(k),'Requisito duplicado: '+id+' '+h);seen.add(k);next.set(id,{...next.get(id),[h]:s})}out.replaceChildren(preview(requirementHeaders,input),btn('Confirmar carga local',()=>{localRequirements=next;loadEditor();render();out.replaceChildren();show('Requisitos cargados localmente.','ok')}))});
 ced.addEventListener('change',loadEditor);file.addEventListener('change',()=>out.replaceChildren());loadEditor();render();
 return panel('Gestionar requisitos',el('p',{class:'muted'},'No aplica solo si el área competente lo confirma. El requisito de Titulación se valida por el resultado de la modalidad, no por esta lista.'),el('label',{},'Cédula',ced),actions(btn('Consultar',loadEditor,true)),edit,actions(save),el('h3',{},'Carga masiva'),actions(btn('Descargar plantilla',()=>download('Plantilla_requisitos.xlsx',{Requisitos:[requirementHeaders,...requirementAreas.map(([h])=>['',h,'Sin verificar'])]}),true),btn('Exportar requisitos locales',()=>download('Requisitos_local.xlsx',{Requisitos:[requirementHeaders,...[...localRequirements].flatMap(([id,r])=>requirementAreas.map(([h])=>[id,h,r[h]||'Sin verificar']))]}),true)),file,actions(upload),out,el('h3',{},'Registros de la sesión'),overview)
}
function progressPanel(){
 const ced=el('input',{placeholder:'Cédula de prueba',maxlength:10,inputmode:'numeric','aria-label':'Cédula'}),mode=el('select',{'aria-label':'Modalidad de titulación'},Object.keys(progressModes).map(s=>el('option',{value:s},s))),editor=el('div'),result=el('div'),file=el('input',{type:'file',accept:'.xlsx','aria-label':'Excel de seguimiento'}),importPreview=el('div'),records=el('div');
 let fields={};
 function openEditor(){
  const id=ced.value.trim(),old=localProgress.get(id);
  if(old&&old.mode!==mode.value)mode.value=old.mode;
  const ficha=localStudents.get(id);const assigned=ficha&&canonicalMode(ficha[4]);if(assigned&&!old)mode.value=assigned;const steps=progressSteps(mode.value).filter(h=>!derivedHitos.has(h));fields={};editor.replaceChildren(el('div',{class:'fields'},steps.map(s=>{const input=el('select',{},progressStates.map(v=>el('option',{value:v},v)));input.value=old?.states[s]||'Sin verificar';fields[s]=input;input.addEventListener('change',renderPreview);return el('label',{},s,input)})));renderPreview();
 }
 function renderPreview(){result.replaceChildren(progressView(mode.value,mergedProgress(ced.value.trim(),Object.fromEntries(Object.entries(fields).map(([s,n])=>[s,n.value])))))}
 function renderRecords(){const data=[...localProgress].map(([id,r])=>[id,r.mode,progressPercent(r.mode,mergedProgress(id,r.states))+'%']);records.replaceChildren(data.length?preview(['Cédula','Modalidad','Avance'],data):el('p',{class:'muted'},'Sin registros confirmados en esta sesión.'))}
 const workbook=()=>({Seguimiento:[progressHeaders,...[...localProgress].flatMap(([id,r])=>progressSteps(r.mode).filter(h=>!derivedHitos.has(h)).map(h=>[id,r.mode,h,r.states[h]||'Sin verificar']))]});
 const save=btn('Confirmar avance local',()=>{const id=ced.value.trim();requireOk(/^\d{10}$/.test(id),'Ingresa una cédula de prueba de 10 dígitos.');const states=Object.fromEntries(Object.entries(fields).map(([s,n])=>[s,n.value]));verifyProgress(mode.value,states,id);localProgress.set(id,{mode:mode.value,states});importPreview.replaceChildren();renderRecords();show('Avance registrado localmente; no se ha publicado.','ok')});
 ced.addEventListener('change',openEditor);mode.addEventListener('change',()=>{const old=localProgress.get(ced.value.trim());if(old&&old.mode!==mode.value){mode.value=old.mode;show('El registro existente conserva su modalidad.','error')}openEditor()});
 file.addEventListener('change',()=>importPreview.replaceChildren());
 const upload=btn('Validar Excel',async()=>{importPreview.replaceChildren();const {X,w}=await read(file.files[0]);const input=rows(X,w,'Seguimiento',progressHeaders);requireOk(input.length,'El archivo no contiene hitos.');const next=new Map([...localProgress].map(([id,r])=>[id,{mode:r.mode,states:{...r.states}}])),seen=new Set(),touched=new Set();for(const [id,m,h,s] of input){requireOk(/^\d{10}$/.test(id)&&Object.hasOwn(progressModes,m),'Cédula o modalidad inválida: '+id);requireOk(progressSteps(m).includes(h)&&!derivedHitos.has(h)&&progressStates.includes(s),'Hito o estado inválido: '+h);const k=JSON.stringify([id,h]);requireOk(!seen.has(k),'Hito duplicado: '+id+' '+h);seen.add(k);const record=next.get(id)||{mode:m,states:{}};requireOk(record.mode===m,'Modalidad incompatible: '+id);record.states[h]=s;next.set(id,record);touched.add(id)}for(const id of touched){const r=next.get(id);verifyProgress(r.mode,r.states,id)}importPreview.replaceChildren(el('p',{},touched.size+' estudiantes con cambios.'),preview(progressHeaders,input),btn('Confirmar carga local',()=>{localProgress=next;openEditor();renderRecords();importPreview.replaceChildren();show('Seguimiento actualizado localmente.','ok')}))});
 openEditor();renderRecords();
 return panel('Seguimiento del progreso',el('p',{class:'muted'},'Registra solo hitos confirmados. Ponderación provisional por hitos completos. Requisitos y resultado oficial se calculan desde sus respectivos módulos. Emisión, registro e incorporación requieren confirmación institucional.'),el('div',{class:'fields'},el('label',{},'Cédula',ced),el('label',{},'Modalidad',mode)),actions(btn('Consultar registro local',openEditor,true)),editor,result,actions(save),el('h3',{},'Carga masiva'),el('p',{class:'muted'},'La plantilla usa la modalidad seleccionada. Conserva los nombres de hitos y estados; repite la cédula en cada fila. Descarga una plantilla nueva si usaste la versión anterior.'),actions(btn('Descargar plantilla',()=>download('Plantilla_seguimiento.xlsx',{Seguimiento:[progressHeaders,...progressSteps(mode.value).filter(h=>!derivedHitos.has(h)).map(h=>['',mode.value,h,'Sin verificar'])]}),true),btn('Exportar seguimiento local',()=>download('Seguimiento_local.xlsx',workbook()),true)),file,actions(upload),importPreview,el('h3',{},'Avance por estudiante'),records);
}

function student(){
let completed=false,submitting=false,selectedPublic=null;
const headerProfile=btn('Mi perfil',()=>tabs.select('perfil'),true);
headerProfile.classList.add('header-profile');headerProfile.hidden=!completed;headerProfile.setAttribute('aria-label','Mi perfil');
const profileIcon=document.createElementNS('http://www.w3.org/2000/svg','svg');profileIcon.setAttribute('viewBox','0 0 24 24');profileIcon.setAttribute('fill','none');profileIcon.setAttribute('stroke','currentColor');profileIcon.setAttribute('stroke-width','1.8');profileIcon.setAttribute('aria-hidden','true');
for(const [name,attrs] of [['circle',{cx:12,cy:8,r:3.5}],['path',{d:'M4.5 21v-2a7.5 7.5 0 0 1 15 0v2'}]]){const n=document.createElementNS('http://www.w3.org/2000/svg',name);for(const [k,v] of Object.entries(attrs))n.setAttribute(k,v);profileIcon.append(n)}headerProfile.prepend(profileIcon);const headerCalendar=btn('Google Calendar',()=>selectedPublic?calendarDialog({schedule:selectedPublic}):show('Selecciona un cronograma general en la pestaña Cronograma.',''),true);headerCalendar.classList.add('header-profile');headerCalendar.hidden=true;const headerActions=el('div',{class:'header-actions'},headerCalendar,headerProfile);document.querySelector('.header-inner').append(headerActions);
const form=el('form',{},el('div',{class:'fields'},field('Cédula *','cedula',{required:true,inputmode:'numeric',pattern:'[0-9]{10}',maxlength:10}),field('Nombres *','nombres',{required:true,maxlength:100}),field('Apellidos *','apellidos',{required:true,maxlength:100}),field('Celular *','celular',{required:true,type:'tel',maxlength:20}),field('Correo personal *','correoPersonal',{required:true,type:'email',maxlength:254}),field('Correo institucional *','correoInstitucional',{required:true,type:'email',maxlength:254}),field('Telegram (opcional)','telegram',{maxlength:100})),el('label',{class:'check'},el('input',{type:'checkbox',name:'consentimiento',required:true}),'Autorizo el uso de estos datos para la gestión de mi titulación y el contacto institucional.'),el('button',{type:'submit'},'Enviar solicitud'));
form.onsubmit=async e=>{e.preventDefault();if(submitting)return;submitting=true;const b=form.querySelector('button');b.disabled=true;show();try{const d=Object.fromEntries(new FormData(form));for(const k of Object.keys(d))d[k]=d[k].trim();d.celular=d.celular.replace(/[\s()-]/g,'');requireOk(/^\d{10}$/.test(d.cedula)&&d.nombres&&d.apellidos&&/^\+?\d{9,15}$/.test(d.celular),'Verifica los datos obligatorios.');d.consentimiento=true;await securityCheck();const r=doc(collection(db,requests));await setDoc(r,{...d,estado:'Pendiente de aprobación',fechaRegistro:serverTimestamp()});form.reset();completed=true;pendingNotice.hidden=true;tabs.node.hidden=false;headerProfile.hidden=false;headerCalendar.hidden=false;tabs.select('resumen');show('Solicitud enviada. Titulación verificará tu identidad y asignará tus datos académicos.','ok')}catch(err){show(err.code==='permission-denied'?'No se pudo enviar la solicitud. Contacta a Titulación.':err.message,'error')}finally{submitting=false;b.disabled=false}};
const body=el('div');const pendingNotice=el('div',{class:'notice',hidden:true},el('div',{class:'section-head'},el('span',{},'Acceso de consulta sin verificar. Si aún no has enviado tu perfil, complétalo aquí.')),actions(btn('Completar perfil',()=>tabs.select('perfil'),true),btn('Cambiar cédula',resetEntry,true)));const profile=panel('Mi perfil',el('p',{class:'muted'},'Completa tus datos de contacto si aún no has enviado una solicitud. Titulación verificará tu identidad y asignará los datos académicos. No envíes contraseñas ni PIN.'),form,actions(btn('Volver al resumen',()=>tabs.select('resumen'),true),btn('Cambiar cédula',resetEntry,true)));
const submittedProfile=panel('Mi perfil',el('p',{class:'notice ok'},'Solicitud de perfil enviada en esta sesión.'),el('p',{class:'muted'},'La consulta y actualización de tus datos personales estarán disponibles cuando se habilite el acceso seguro. Si usas un equipo compartido, puedes iniciar otro registro.'),actions(btn('Volver al resumen',()=>tabs.select('resumen'),true),btn('Registrar otro estudiante',resetEntry,true)));
const tabs=navigation([['resumen','Resumen'],['cronograma','Cronograma'],['requisitos','Requisitos'],['titulacion','Titulación'],['perfil','Perfil']],'resumen',body,(k,b)=>{pendingNotice.hidden=completed||k!=='resumen';headerProfile.setAttribute('aria-pressed',String(k==='perfil'));if(k==='perfil')b.replaceChildren(completed?submittedProfile:profile);else if(k==='cronograma')b.replaceChildren(publicSchedulesPanel(selectedPublic,s=>{selectedPublic=s}));else if(k==='resumen'&&selectedPublic)b.replaceChildren(renderStudentTab(k,{schedule:selectedPublic}));else b.replaceChildren(renderStudentTab(k,null))});
const entryCed=el('input',{name:'cedula',placeholder:'Número de cédula',inputmode:'numeric',maxlength:10,pattern:'[0-9]{10}',required:true}),entryForm=el('form',{},el('label',{},'Cédula',entryCed),el('button',{type:'submit'},'Continuar'));const entry=panel('Ingreso del estudiante',el('p',{class:'muted'},'Ingresa tu cédula para abrir el portal. Los datos personales, calificaciones y avances requieren verificación de identidad.'),entryForm);entryForm.onsubmit=e=>{e.preventDefault();if(!/^\d{10}$/.test(entryCed.value.trim())){show('Ingresa una cédula de 10 dígitos.','error');return}form.elements.cedula.value=entryCed.value.trim();form.elements.cedula.readOnly=true;tabs.node.hidden=false;headerProfile.hidden=false;headerCalendar.hidden=false;tabs.select('resumen')};function resetEntry(){if(submitting){show('Espera a que termine el envío de la solicitud.','error');return}if(!confirm('¿Volver al ingreso por cédula?'))return;completed=false;selectedPublic=null;form.reset();form.elements.cedula.readOnly=false;entryCed.value='';headerProfile.hidden=true;headerCalendar.hidden=true;tabs.node.hidden=true;pendingNotice.hidden=true;show();body.replaceChildren(entry);entryCed.focus()}tabs.node.hidden=true;view.replaceChildren(tabs.node,pendingNotice,body);body.replaceChildren(entry)}
let xl;
async function excel(){if(!xl)xl=import('https://cdn.sheetjs.com/xlsx-0.20.3/package/xlsx.mjs').catch(e=>{xl=null;throw new Error('No se pudo cargar el lector Excel.')});return xl}
async function download(filename,sheets){const X=await excel(),w=X.utils.book_new();for(const [name,rows] of Object.entries(sheets)){const s=X.utils.aoa_to_sheet(rows);s['!cols']=rows[0].map(h=>({wch:Math.max(18,String(h).length+4)}));X.utils.book_append_sheet(w,s,name)}X.writeFileXLSX(w,filename,{compression:true})}
const clean=v=>String(v??'').normalize('NFC').trim().replace(/\s+/g,' ');
function iso(v,X){if(typeof v==='number'){const d=X.SSF.parse_date_code(v);requireOk(d,'Fecha Excel inválida.');v=d.y+'-'+String(d.m).padStart(2,'0')+'-'+String(d.d).padStart(2,'0')}v=clean(v);const d=new Date(v+'T00:00:00Z');requireOk(/^\d{4}-\d{2}-\d{2}$/.test(v)&&!isNaN(d.valueOf())&&d.toISOString().slice(0,10)===v,'Fecha inválida: '+v);return v}
async function read(file){requireOk(file&&file.name.toLowerCase().endsWith('.xlsx')&&file.size<=5e6,'Selecciona un archivo .xlsx de hasta 5 MB.');const X=await excel();const w=X.read(await file.arrayBuffer(),{type:'array'});requireOk(!w.Workbook?.WBProps?.date1904,'Usa fechas de la plantilla (sistema 1900).');return {X,w}}
function rows(X,w,name,headers,minHeaders=headers.length){const s=w.Sheets[name];requireOk(s,'Falta la hoja '+name);const range=X.utils.decode_range(s['!ref']||'A1');requireOk(range.e.r<=5000&&range.e.c<=30,'La hoja excede el tamaño admitido.');for(const [k,v] of Object.entries(s))if(!k.startsWith('!'))requireOk(!v.f,'No se admiten fórmulas.');const a=X.utils.sheet_to_json(s,{header:1,raw:true,defval:'',blankrows:false});requireOk(a.length&&headers.every((h,i)=>i>=minHeaders&&!clean(a[0][i])||clean(a[0][i])===h),'Encabezados incorrectos en '+name);return a.slice(1).filter(r=>r.some(v=>clean(v))).map(r=>headers.map((h,i)=>h==='Cédula'&&typeof r[i]==='number'?String(r[i]).padStart(10,'0'):['Fecha inicio','Fecha fin'].includes(h)?iso(r[i],X):clean(r[i])))}
let localStudents=new Map(),localSchedules=new Map();
const key=a=>JSON.stringify(a.map(x=>clean(x).toLocaleLowerCase('es')));
function preview(headers,data){let p=0;const area=el('div');function render(){area.replaceChildren(table(headers,data.slice(p*10,p*10+10)),actions(btn('Anterior',()=>{p=Math.max(0,p-1);render()},true),el('span',{class:'muted'},'Página '+(p+1)+' de '+Math.max(1,Math.ceil(data.length/10))),btn('Siguiente',()=>{p=Math.min(Math.max(0,Math.ceil(data.length/10)-1),p+1);render()},true)))}render();return area}

const gradeModes=[{sheet:'Examen complexivo',mode:'Examen Complexivo',columns:['Cédula','Examen teórico','Caso práctico','Nota final']},{sheet:'Proyecto de titulación',mode:'Trabajo de Integración Curricular',legacy:4,columns:['Cédula','Trabajo escrito','Defensa oral','Nota final','Nota tutor','Nota lector 1','Nota lector 2']},{sheet:'Proyecto experimental',mode:'Proyecto Experimental',columns:['Cédula','Proyecto anillado','Examen teórico','Nota final']},{sheet:'Artículo científico',mode:'Artículo Científico',columns:['Cédula','Nota tutor','Defensa oral','Nota final']},{sheet:'Ensayo',mode:'Ensayo',columns:['Cédula','Nota tutor','Nota lector','Defensa oral','Nota final']}];
const titSpecs={
 convocatoria:{title:'Convocatorias',sheet:'Convocatorias',columns:['Cédula','Fecha','Hora','Sede','Aula','Tipo de evaluación','Observaciones']},
 resultados:{title:'Resultados',sheet:'Resultados',columns:['Cédula','Resultado','Observaciones']},
 ordinarias:{title:'Calificaciones ordinarias',grades:true},
 supletorios:{title:'Calificaciones de supletorio',grades:true}
};
const titData={convocatoria:new Map(),resultados:new Map(),ordinarias:new Map(),supletorios:new Map()};
const resultValues=['Pendiente','Aprobado','Supletorio','Reprobado'];
function hour(v){if(typeof v==='number'){requireOk(v>=0&&v<1,'Hora Excel inválida.');const m=Math.round(v*1440);requireOk(m<1440,'Hora inválida.');return String(Math.floor(m/60)).padStart(2,'0')+':'+String(m%60).padStart(2,'0')}const s=clean(v);requireOk(/^([01]\d|2[0-3]):[0-5]\d$/.test(s),'Hora inválida. Usa HH:MM.');return s}
function grade(v){const s=clean(v);if(s==='')return '';requireOk(/^\d+(?:[.,]\d+)?$/.test(s),'Calificación inválida: '+s);const n=Number(s.replace(',','.'));requireOk(Number.isFinite(n)&&n>=0&&n<=10,'Calificación fuera del rango de 0 a 10: '+s);return String(n)}
function titRows(X,w,sheet,headers,minHeaders=headers.length){const s=w.Sheets[sheet];requireOk(s,'Falta la hoja '+sheet);const range=X.utils.decode_range(s['!ref']||'A1');requireOk(range.e.r<=5000&&range.e.c<=30,'La hoja excede el tamaño admitido.');for(const [k,v] of Object.entries(s))if(!k.startsWith('!'))requireOk(!v.f,'No se admiten fórmulas.');const raw=X.utils.sheet_to_json(s,{header:1,raw:true,defval:'',blankrows:false});requireOk(raw.length&&headers.every((h,i)=>i>=minHeaders&&!clean(raw[0][i])||clean(raw[0][i])===h),'Encabezados incorrectos en '+sheet);return raw.slice(1).filter(r=>r.some(v=>clean(v))).map(r=>headers.map((h,i)=>{const v=r[i];if(h==='Cédula'&&typeof v==='number')return String(v).padStart(10,'0');if(h==='Fecha')return clean(v)===''?'':iso(v,X);if(h==='Hora')return clean(v)===''?'':hour(v);return clean(v)}))}
function titKey(kind,sheet,r){return kind==='convocatoria'?JSON.stringify([r[0],r[5].toLocaleLowerCase('es')]):r[0]}
function prepareTit(kind,X,w,current){const spec=titSpecs[kind],sheets=spec.grades?gradeModes:[spec],next=new Map(current),seen=new Set();let added=0,updated=0;
for(const sheet of sheets){if(spec.grades&&!w.Sheets[sheet.sheet])continue;for(const row of titRows(X,w,sheet.sheet,sheet.columns,sheet.legacy||sheet.columns.length)){
 requireOk(/^\d{10}$/.test(row[0]),'Cédula inválida: '+row[0]);
 if(spec.grades){for(let i=1;i<row.length;i++)row[i]=grade(row[i]);requireOk(row.slice(1).some(x=>x!==''),'Incluye al menos una calificación: '+row[0]);}
 if(kind==='convocatoria')requireOk(row[5]&&row[5].length<=160,'Indica el tipo de evaluación: '+row[0]);
 if(kind==='resultados'&&row[1]){const match=resultValues.find(x=>x.toLocaleLowerCase('es')===row[1].toLocaleLowerCase('es'));requireOk(match,'Resultado inválido: '+row[1]);row[1]=match;}
 const k=titKey(kind,sheet.sheet,row);requireOk(!seen.has(k),'Registro duplicado en el archivo: '+row[0]);seen.add(k);const old=next.get(k);
 requireOk(!old||old.sheet===sheet.sheet,'La cédula ya tiene calificaciones de otra modalidad. Revisa el registro: '+row[0]);
 const merged=row.map((v,i)=>v!==''?v:old?.row[i]??'');
 if(kind==='convocatoria')requireOk(merged.slice(0,6).every(Boolean),'Convocatoria incompleta: '+row[0]);
 if(kind==='resultados')requireOk(resultValues.includes(merged[1]),'Indica un resultado: '+row[0]);
 requireOk(merged.every(x=>String(x).length<=500),'Campo demasiado largo: '+row[0]);
 next.set(k,{sheet:sheet.sheet,row:merged});old?updated++:added++;
}}
requireOk(seen.size>0,'El archivo no contiene registros.');return {next,added,updated,retained:current.size-updated}}
function titWorkbook(kind,values){const spec=titSpecs[kind],sheets=spec.grades?gradeModes:[spec];return Object.fromEntries(sheets.map(s=>[s.sheet,[s.columns,...values.filter(x=>x.sheet===s.sheet).map(x=>x.row)]]))}
function titPreview(kind,values){const spec=titSpecs[kind],sheets=spec.grades?gradeModes:[spec];return el('div',{},sheets.map(s=>{const items=values.filter(x=>x.sheet===s.sheet).map(x=>x.row);return el('div',{},el('h3',{},s.sheet+' · '+items.length),items.length?preview(s.columns,items):el('p',{class:'muted'},'Sin registros'))}))}
function titPanel(refresh){const body=el('div');const tabs=navigation(Object.entries(titSpecs).map(([k,v])=>[k,v.title]),'convocatoria',body,(kind,b)=>{const spec=titSpecs[kind],file=el('input',{type:'file',accept:'.xlsx','aria-label':'Archivo de '+spec.title}),out=el('div'),records=el('div'),search=el('input',{placeholder:'Buscar por cédula','aria-label':'Buscar por cédula'});
function renderRecords(){const q=search.value.trim();const values=[...titData[kind].values()].filter(x=>x.row[0].includes(q));records.replaceChildren(titPreview(kind,values))}
search.addEventListener('input',renderRecords);renderRecords();
file.addEventListener('change',()=>out.replaceChildren());
b.replaceChildren(panel(spec.title,el('p',{class:'muted'},spec.grades?'Completa la hoja de la modalidad correspondiente. Nota final ingresada directamente; no se calcula automáticamente.':'Actualiza los datos por cédula. Los registros ausentes y las celdas vacías conservan la información anterior.'),actions(btn('Descargar plantilla',()=>download('Plantilla_'+kind+'.xlsx',titWorkbook(kind,[])),true),btn('Exportar registros locales',()=>download('Registros_'+kind+'.xlsx',titWorkbook(kind,[...titData[kind].values()])),true)),file,actions(btn('Validar y visualizar',async()=>{out.replaceChildren();const {X,w}=await read(file.files[0]);const p=prepareTit(kind,X,w,titData[kind]);out.append(el('p',{},'Nuevos: '+p.added+' · Actualizados: '+p.updated+' · Conservados: '+p.retained),titPreview(kind,[...p.next.values()]),btn('Confirmar carga local',()=>{if(!confirm('¿Confirmas esta actualización local? No se publica en Firebase.'))return;titData[kind]=p.next;out.replaceChildren();renderRecords();refresh();show('Carga local completada. No se ha publicado en Firebase.','ok')}))})),out),panel('Registros de la sesión',search,records))});
const root=el('div',{},tabs.node,body);tabs.select('convocatoria');return root}

function canonicalMode(value){const v=clean(value).toLocaleLowerCase('es');return Object.keys(progressRoutes).find(m=>m.toLocaleLowerCase('es')===v)||({'tesis':'Trabajo de Integración Curricular','proyecto de titulación':'Trabajo de Integración Curricular','trabajo de integración curricular (tesis)':'Trabajo de Integración Curricular','artículo académico':'Artículo Científico'}[v]||null)}
function nextActivity(activities,today){return activities.find(a=>a[2]>=today)||null}
function todayEcuador(){const parts=new Intl.DateTimeFormat('en-CA',{timeZone:'America/Guayaquil',year:'numeric',month:'2-digit',day:'2-digit'}).formatToParts(new Date());const m=Object.fromEntries(parts.map(p=>[p.type,p.value]));return m.year+'-'+m.month+'-'+m.day}

const CAL_TZ='America/Guayaquil';
const CAL_REMINDERS=[5,1];
function calendarDate(v){if(!/^\d{4}-\d{2}-\d{2}$/.test(v||''))return false;const ms=Date.parse(v+'T00:00:00Z');return Number.isFinite(ms)&&new Date(ms).toISOString().slice(0,10)===v}
function dateShift(v,n){return new Date(Date.parse(v+'T00:00:00Z')+n*86400000).toISOString().slice(0,10)}
function dateDays(a,b){return Math.round((Date.parse(b+'T00:00:00Z')-Date.parse(a+'T00:00:00Z'))/86400000)}
function calendarStamp(v){return v.toISOString().replace(/[-:]/g,'').replace(/\.\d{3}Z$/,'Z')}
function timedStamp(d,t,minutes=0){return calendarStamp(new Date(Date.parse(d+'T'+t+':00-05:00')+minutes*60000))}
function eventHash(s){let h=2166136261;for(const c of s){h^=c.codePointAt(0);h=Math.imul(h,16777619)}return (h>>>0).toString(16).padStart(8,'0')}
function calendarEvents(s,demo=false){
 if(!s||s.conflict)return [];
 const context=JSON.stringify(s.student?.slice(1,6)||s.schedule?.meta||[]),events=[];
 const push=(e)=>{if(!calendarDate(e.start)||!calendarDate(e.end)||e.end<e.start||!e.title)return;if(e.time&&!/^([01]\d|2[0-3]):[0-5]\d$/.test(e.time))return;const uid=eventHash(context+'|'+e.source+'|'+e.title.toLocaleLowerCase('es'));events.push({...e,uid:(demo?'prueba-':'')+uid+'@estutitjapon',title:(demo?'PRUEBA · ':'')+e.title,demo})};
 for(const a of s.schedule?.activities||[])push({source:'Cronograma general',title:a[0],start:a[1],end:a[2],time:'',location:''});
 for(const r of s.conv||[]){const a=r.row;push({source:'Convocatoria individual',title:a[5],start:a[1],end:a[1],time:a[2],location:[a[3],a[4]].filter(Boolean).join(' · ')})}
 return [...new Map(events.map(e=>[e.uid,e])).values()].sort((a,b)=>a.start.localeCompare(b.start)||a.time.localeCompare(b.time)||a.title.localeCompare(b.title));
}
function eventDescription(e){return (e.demo?'Datos ficticios de prueba. ':'')+'EstuTit Japón · '+e.source+'. '+(e.time?'Hora de inicio confirmada; hora de fin no informada. Reserva provisional de 1 minuto: ajusta la hora de fin. ':'')+'Consulta el portal institucional para verificar cambios. Los eventos importados no se sincronizan automáticamente.'}
function icsEscape(s){return String(s||'').replace(/\\/g,'\\\\').replace(/\r\n|\r|\n/g,'\\n').replace(/;/g,'\\;').replace(/,/g,'\\,')}
function foldIcs(line){const enc=new TextEncoder();let out='',bytes=0;for(const c of line){const n=enc.encode(c).length;if(bytes+n>75){out+='\r\n ';bytes=1}out+=c;bytes+=n}return out}
function buildCalendarICS(events,demo=false,now=new Date()){
 const lines=['BEGIN:VCALENDAR','VERSION:2.0','PRODID:-//EstuTit Japon//Cronograma//ES','CALSCALE:GREGORIAN','METHOD:PUBLISH','X-WR-CALNAME:'+(demo?'PRUEBA - EstuTit Japon':'EstuTit Japon - Titulacion'),'X-WR-TIMEZONE:'+CAL_TZ];
 for(const e of events){lines.push('BEGIN:VEVENT','UID:'+e.uid,'DTSTAMP:'+calendarStamp(now),'SUMMARY:'+icsEscape(e.title),'DESCRIPTION:'+icsEscape(eventDescription(e)));
 if(e.location)lines.push('LOCATION:'+icsEscape(e.location));
 if(e.time)lines.push('DTSTART:'+timedStamp(e.start,e.time),'DTEND:'+timedStamp(e.start,e.time,1));else lines.push('DTSTART;VALUE=DATE:'+e.start.replace(/-/g,''),'DTEND;VALUE=DATE:'+dateShift(e.end,1).replace(/-/g,''));
 for(const days of CAL_REMINDERS)lines.push('BEGIN:VALARM','ACTION:DISPLAY','TRIGGER:-P'+days+'D','DESCRIPTION:'+icsEscape('Recordatorio: '+e.title),'END:VALARM');
 lines.push('END:VEVENT')}
 return [...lines,'END:VCALENDAR'].map(foldIcs).join('\r\n')+'\r\n'
}
function googleEventURL(e){const dates=e.time?timedStamp(e.start,e.time)+'/'+timedStamp(e.start,e.time,1):e.start.replace(/-/g,'')+'/'+dateShift(e.end,1).replace(/-/g,'');return 'https://calendar.google.com/calendar/render?'+new URLSearchParams({action:'TEMPLATE',text:e.title,dates,ctz:CAL_TZ,details:eventDescription(e),...(e.location?{location:e.location}:{})}).toString()}
function saveCalendar(events,demo=false){requireOk(events.length,'No hay fechas confirmadas para exportar.');const url=URL.createObjectURL(new Blob([buildCalendarICS(events,demo)],{type:'text/calendar;charset=utf-8'}));const a=el('a',{href:url,download:demo?'PRUEBA_EstuTit_Japon.ics':'EstuTit_Japon_Cronograma.ics'});document.body.append(a);a.click();a.remove();setTimeout(()=>URL.revokeObjectURL(url),1000)}
function eventCountdown(e,today=todayEcuador()){
 if(e.end<today)return {label:'Finalizada según fecha',days:null};
 if(e.start<today){const days=dateDays(today,e.end);return {label:days===0?'Hoy finaliza: '+e.title:(days===1?'Falta 1 día para que finalice: ':'Faltan '+days+' días para que finalice: ')+e.title,days}}
 const days=dateDays(today,e.start),target=/defensa|sustentaci[oó]n/i.test(e.title)&&e.source==='Convocatoria individual'?'tu defensa':e.title;
 return {label:days===0?'Hoy: '+target:days===1?'Mañana: '+target:'Faltan '+days+' días para '+target,days};
}
function eventDateLabel(e){return e.start+(e.end!==e.start?' a '+e.end:'')+(e.time?' · '+e.time:'')}
function eventLink(e){return el('a',{href:googleEventURL(e),target:'_blank',rel:'noopener noreferrer',class:'calendar-link','aria-label':'Añadir '+e.title+' a Google Calendar'},'Añadir a Google Calendar')}
function calendarAlerts(s,demo=false){const today=todayEcuador(),events=calendarEvents(s,demo).filter(e=>e.end>=today),ranked=events.map(e=>({e,...eventCountdown(e,today)})).sort((a,b)=>a.days-b.days||Number(b.e.source==='Convocatoria individual')-Number(a.e.source==='Convocatoria individual'));const near=ranked.filter(a=>a.days<=15);const chosen=(near.length?near:ranked.slice(0,1)).slice(0,3);return panel('Próximos avisos',chosen.length?chosen.map(({e,label,days})=>el('div',{class:'calendar-alert '+(days<=1?'urgent':days<=5?'soon':'')},el('strong',{},label),el('p',{class:'muted'},e.source+' · '+eventDateLabel(e)),eventLink(e))):el('p',{class:'muted'},s?'No hay actividades próximas confirmadas.':'Los avisos aparecerán cuando se verifiquen tus fechas de titulación.'))}
function calendarDialog(s,demo=false){const events=calendarEvents(s,demo),dlg=el('dialog',{class:'calendar-dialog','aria-label':'Google Calendar'});const close=btn('Cerrar',()=>dlg.close(),true);
 const content=events.length?[el('p',{class:'muted'},demo?'Datos ficticios de prueba; no representan fechas institucionales.':s?.student?'Descarga las fechas confirmadas de tu cronograma y convocatorias.':'Descarga las fechas generales publicadas del grupo seleccionado.'),actions(btn('Descargar cronograma (.ics)',()=>saveCalendar(events,demo)),el('a',{class:'calendar-link',href:'https://calendar.google.com/calendar/u/0/r/settings/export',target:'_blank',rel:'noopener noreferrer'},'Abrir Importar y exportar de Google Calendar')),el('ol',{},['Descarga el archivo .ics.','En Google Calendar, abre Configuración → Importar y exportar.','Selecciona el archivo y el calendario de destino.','Revisa las fechas y configura notificaciones 5 y 1 día antes.'].map(t=>el('li',{},t))),el('p',{class:'notice'},'La importación es manual: no sincroniza cambios posteriores. No compartas el archivo. Google Calendar puede requerir configurar los avisos manualmente. Las convocatorias sin hora de fin deben revisarse antes de guardar.'),el('h3',{},'Añadir actividades individualmente'),el('div',{class:'calendar-list'},events.map(e=>el('div',{class:'calendar-item'},el('div',{},el('strong',{},e.title),el('p',{class:'muted'},eventDateLabel(e)+' · '+e.source)),eventLink(e))))]:[el('p',{},'Todavía no hay fechas confirmadas disponibles para tu cuenta.'),el('p',{class:'muted'},'Cuando se habilite el acceso seguro, podrás descargar tu cronograma y añadir tus convocatorias sin conceder acceso a tu cuenta de Google. No necesitas comunicar tu contraseña.')];
 dlg.append(el('div',{class:'section-head'},el('h2',{},'Google Calendar'),close),...content);document.body.append(dlg);dlg.addEventListener('close',()=>dlg.remove(),{once:true});dlg.showModal()
}


let publicScheduleCache=null,publicSchedulePromise=null;
async function loadPublicSchedules(force=false){
 if(!force&&publicScheduleCache&&Date.now()-publicScheduleCache.at<60000)return publicScheduleCache;
 if(publicSchedulePromise)return publicSchedulePromise;
 publicSchedulePromise=(async()=>{
  const schedules=[];let rejected=0,cursor=null,more=false;
  for(let page=0;page<5;page++){
   const base=[where('publicado','==',true),orderBy(documentId()),limit(100)];
   if(cursor)base.push(startAfter(cursor));
   const snap=await getDocsFromServer(query(collection(db,PUBLIC_COLLECTION),...base));
   for(const doc of snap.docs){const item=decodePublicSchedule(doc.id,doc.data());if(item)schedules.push(item);else rejected++;}
   if(snap.size<100){more=false;break;}more=page===4;cursor=snap.docs.at(-1);
  }
  schedules.sort((a,b)=>a.meta.join(' · ').localeCompare(b.meta.join(' · '),'es'));
  return publicScheduleCache={schedules,rejected,more,at:Date.now()};
 })();
 try{return await publicSchedulePromise}finally{publicSchedulePromise=null}
}
function publicSchedulesPanel(initial,onSelect){
 const content=el('div',{'aria-live':'polite'},el('p',{class:'muted'},'Consultando cronogramas publicados en Firebase…'));
 const refresh=btn('Actualizar',()=>load(true),true);
 let selection=initial?.id||'',filters=initial?.meta.slice()||Array(5).fill('');
 const result=panel('Cronogramas generales',el('p',{class:'muted'},'Consulta las fechas oficiales del grupo. Selecciona tu carrera, período, modalidad y sede. No se consultan expedientes ni convocatorias individuales.'),actions(refresh,btn('Probar actividad en 10 minutos',()=>{location.href='./?area=prueba-cronograma'},true)),content);
 async function load(force=false){
  refresh.disabled=true;
  try{
   const data=await loadPublicSchedules(force);if(!result.isConnected)return;
   if(!data.schedules.length){onSelect(null);content.replaceChildren(el('p',{class:'notice'},'Todavía no hay cronogramas generales publicados y válidos en Firebase.'),data.rejected?el('p',{class:'muted'},data.rejected+' documento(s) no cumplen el formato público.'):null);return;}
   const fields=el('div',{class:'fields'}),picker=el('select',{'aria-label':'Cronograma publicado'}),display=el('div');
   academic.forEach((name,i)=>{const sel=el('select',{'aria-label':name},el('option',{value:''},'Todos'),scheduleOptions(data.schedules,i).map(v=>el('option',{value:v},v)));sel.value=filters[i];filters[i]=sel.value;sel.onchange=()=>{filters[i]=sel.value;selection='';onSelect(null);renderChoices()};fields.append(el('label',{},name,sel))});
   function renderChoices(){
    const matches=filterPublicSchedules(data.schedules,filters);
    picker.replaceChildren(el('option',{value:''},'Seleccionar cronograma'),...matches.map(s=>el('option',{value:s.id},s.meta.join(' · '))));
    if(!matches.some(s=>s.id===selection))selection='';picker.value=selection;
    if(!selection&&matches.length===1){selection=matches[0].id;picker.value=selection;}
    if(!matches.length){onSelect(null);display.replaceChildren(el('p',{class:'muted'},'No hay cronogramas para estos filtros.'));return;}
    renderSelection();
   }
   function renderSelection(){
    const item=data.schedules.find(s=>s.id===selection);onSelect(item||null);
    if(!item){display.replaceChildren(el('p',{class:'muted'},'Selecciona un cronograma de la lista para ver sus actividades.'));return;}
    const s={schedule:item},events=calendarEvents(s),today=todayEcuador();
    const next=events.find(e=>e.end>=today);
    display.replaceChildren(el('p',{class:'muted'},item.meta.join(' · ')),next?el('div',{class:'mini-card'},el('strong',{},eventCountdown(next,today).label),el('p',{class:'muted'},eventDateLabel(next))):el('p',{class:'muted'},'No hay actividades futuras.'),actions(btn('Google Calendar',()=>calendarDialog(s),true)),table(['Actividad','Fecha inicio','Fecha fin','Estado','Cuenta regresiva','Calendario'],events.map(e=>[e.title,e.start,e.end,e.end<today?'Finalizada':e.start>today?'Programada':'En curso',eventCountdown(e,today).label,eventLink(e)])));
   }
   picker.onchange=()=>{selection=picker.value;renderSelection()};
   content.replaceChildren(fields,el('label',{},'Cronograma publicado',picker),data.rejected||data.more?el('p',{class:'notice'},(data.rejected?data.rejected+' cronograma(s) con formato inválido se omitieron. ':'')+(data.more?'Se alcanzó el límite de consulta (500 documentos). Contacta a Titulación si falta tu período.':'')):null,display);renderChoices();
  }catch(e){if(!result.isConnected)return;onSelect(null);content.replaceChildren(el('p',{class:'notice error'},e.code==='permission-denied'?'Firebase todavía no autoriza la lectura de cronogramas públicos. Titulación debe publicar la regla específica de acceso.':'No se pudo consultar Firebase. Revisa tu conexión e inténtalo de nuevo.'));}finally{refresh.disabled=false}
 }
 queueMicrotask(()=>load());
 return result;
}
function publicPayloadDownload(meta,activities){
 const payload=buildPublicSchedule(meta,activities);
 if(!confirm('El archivo preparado contiene información pública del grupo. Confirma que no incluye nombres, cédulas, calificaciones ni convocatorias individuales. No se publicará automáticamente.'))return;
 const url=URL.createObjectURL(new Blob([JSON.stringify(payload,null,2)],{type:'application/json'}));
 const a=el('a',{href:url,download:'cronograma_publico.json'});document.body.append(a);a.click();a.remove();setTimeout(()=>URL.revokeObjectURL(url),1000);
}

function snapshot(id){const student=localStudents.get(id),record=localProgress.get(id);if(!student)return null;const mode=canonicalMode(student[4]);const conflict=Boolean(record&&record.mode!==mode);return {id,student,mode,conflict,states:mode&&!conflict?mergedProgress(id,record?.states||{}):null,schedule:localSchedules.get(key(student.slice(1,6))),conv:[...titData.convocatoria.values()].filter(r=>r.row[0]===id),ordinary:titData.ordinarias.get(id),supp:titData.supletorios.get(id),outcome:titData.resultados.get(id)}}
function studentProgress(s){return s?.mode&&s.states?panel('Mi progreso de titulación',progressView(s.mode,s.states)):s?.conflict?empty('Mi progreso de titulación','La modalidad del seguimiento no coincide con la ficha académica.'):unavailableProgress()}
function renderStudentTab(k,s,demo=false){
 if(k==='resumen'){
  const states=s?.mode&&s.states?effectiveProgress(s.mode,s.states):{},route=s?.mode?progressRoutes[s.mode]:null;
  const course=route?.pre.find(h=>/curso o seminario|curso de titulación/i.test(h));
  const summary=[['Curso de titulación',course?states[course]||'Sin verificar':s?.mode?'No aplica curso específico':'Sin verificar'],['Requisitos',states[reqHito]||'Sin verificar'],['Evaluación final',states[officialHito]||'Sin verificar'],['Graduación',states['Estado Graduado en SGA']||'Sin verificar'],['Incorporación',states['Incorporación realizada']||'Sin verificar']];
  return el('div',{},studentProgress(s),calendarAlerts(s,demo),panel('Estado general',el('div',{class:'mini-grid'},summary.map(([label,value])=>el('div',{class:'mini-card'},el('small',{},label),el('strong',{},value))))));
 }
 if(k==='cronograma'){
  const events=calendarEvents(s,demo),today=todayEcuador();
  if(!events.length)return empty('Mi cronograma',s?'No existe un cronograma o convocatoria confirmado para esta carrera, período, sede y modalidades.':'La consulta personalizada y la cuenta regresiva estarán disponibles cuando se habilite el acceso seguro.');
  return panel('Mi cronograma',s?.schedule?el('p',{class:'muted'},s.schedule.meta.join(' · ')):null,actions(btn('Google Calendar',()=>calendarDialog(s,demo),true)),table(['Actividad','Fecha','Origen','Cuenta regresiva','Calendario'],events.map(e=>[e.title,eventDateLabel(e),e.source,eventCountdown(e,today).label,eventLink(e)])),s?.schedule?el('details',{},el('summary',{},'Ver observaciones del cronograma'),table(activityHeaders,s.schedule.activities)):null);
 }
 if(k==='requisitos')return requirementView(s?.id);
 if(k==='perfil')return s?panel('Mi perfil',table(['Dato','Información'],studentHeaders.map((h,i)=>[h,s.student[i]||'Sin verificar']))):empty('Mi perfil','La ficha académica se asignará después de verificar tu identidad.');
 const grades=(label,r)=>{const spec=r&&gradeModes.find(g=>g.sheet===r.sheet);return el('div',{},el('h3',{},label),spec&&spec.mode===s?.mode?table(['Componente','Nota'],spec.columns.slice(1).map((h,i)=>[h,r.row[i+1]||'Sin verificar'])):el('p',{class:'muted'},r?'La modalidad no coincide con la ficha académica.':'Sin información confirmada.'))};
 return panel('Mi titulación',el('p',{class:'muted'},'Modalidad: '+(s?.mode||'Sin verificar')),el('h3',{},'Convocatorias'),s?.conv.length?table(titSpecs.convocatoria.columns.slice(1),s.conv.map(r=>r.row.slice(1))):el('p',{class:'muted'},'Sin convocatoria confirmada.'),grades('Calificaciones ordinarias',s?.ordinary),grades('Calificaciones de supletorio',s?.supp),el('h3',{},'Resultado oficial'),el('p',{},s?.outcome?.row[1]||'Sin verificar'),s?.outcome?.row[2]?el('p',{class:'muted'},s.outcome.row[2]):null);
}
function studentPreviewPanel(){
 const ced=el('input',{placeholder:'Cédula ficticia registrada',maxlength:10,inputmode:'numeric','aria-label':'Cédula de prueba para vista estudiantil'}),out=el('div');
 function open(){out.replaceChildren();const id=ced.value.trim();requireOk(/^\d{10}$/.test(id),'Cédula de prueba inválida.');const s=snapshot(id);requireOk(s,'No existe ficha local para esa cédula. Importa primero el Excel de estudiantes ficticios.');const body=el('div');const nav=navigation([['resumen','Resumen'],['cronograma','Cronograma'],['requisitos','Requisitos'],['titulacion','Titulación'],['perfil','Perfil']],'resumen',body,(k,b)=>b.replaceChildren(renderStudentTab(k,s,true)));out.replaceChildren(panel('Vista del estudiante',el('strong',{},[s.student[6],s.student[7]].filter(Boolean).join(' ')||'Estudiante de prueba'),el('p',{class:'muted'},[s.student[1],s.student[2],s.mode||s.student[4],s.student[5]].join(' · ')),actions(btn('Google Calendar (prueba)',()=>calendarDialog(s,true),true)),nav.node,body));nav.select('resumen')}
 return panel('Vista previa por cédula',el('p',{class:'muted'},'Simulación administrativa con datos ficticios de esta sesión. No equivale a un inicio de sesión.'),ced,actions(btn('Ver portal del estudiante',open)),out)
}

function localDashboard(){const cards=[['Estudiantes precargados',localStudents.size],['Cronogramas',localSchedules.size],['Convocatorias',titData.convocatoria.size],['Notas ordinarias',titData.ordinarias.size],['Supletorios',titData.supletorios.size],['Resultados',titData.resultados.size]];return panel('Resumen local',el('div',{class:'mini-grid'},cards.map(([label,n])=>el('div',{class:'mini-card'},el('small',{},label),el('strong',{class:'stat-num'},n)))),el('p',{class:'muted'},'Los conteos reflejan únicamente los archivos confirmados en esta sesión. No son estadísticas de Firebase.'))}
function admin(){document.title='EstuTit Japón | Administración';$('title').textContent='EstuTit Japón';$('subtitle').textContent='Portal administrativo';const stats=el('p',{class:'muted'});function refresh(){stats.textContent='En esta sesión local: '+localStudents.size+' estudiantes · '+localSchedules.size+' cronogramas.'}
const sf=el('input',{type:'file',accept:'.xlsx','aria-label':'Excel de estudiantes'}),sp=el('div');
const cf=el('input',{type:'file',accept:'.xlsx','aria-label':'Excel de cronograma'}),cp=el('div');
const consoleLink=el('a',{href:'https://console.firebase.google.com/project/japon-49890/firestore/data',target:'_blank',rel:'noopener noreferrer',class:'console-link'},'Abrir Firebase — administración privada');
const stu=panel('Cargar estudiantes',actions(btn('Descargar plantilla',()=>download('Plantilla_estudiantes.xlsx',{Estudiantes:[studentHeaders]}),true),btn('Exportar base local',()=>download('Estudiantes_local.xlsx',{Estudiantes:[studentHeaders,...localStudents.values()]}),true)),sf,actions(btn('Validar y visualizar',async()=>{sp.replaceChildren();const {X,w}=await read(sf.files[0]);const input=rows(X,w,'Estudiantes',studentHeaders,6);requireOk(input.length>0,'El archivo no contiene estudiantes.');const next=new Map(localStudents),seen=new Set();let created=0,updated=0;for(const r of input){requireOk(/^\d{10}$/.test(r[0])&&!seen.has(r[0]),'Cédula inválida o duplicada: '+r[0]);seen.add(r[0]);const old=next.get(r[0]);const merged=r.map((v,i)=>v||old?.[i]||'');requireOk(merged.slice(0,6).every(Boolean)&&modes.includes(merged[3]),'Datos académicos incompletos: '+r[0]);old?updated++:created++;next.set(r[0],merged)}sp.append(el('p',{},'Nuevos: '+created+' · Actualizados: '+updated+' · Conservados: '+(localStudents.size-updated)),preview(studentHeaders,[...next.values()]),btn('Confirmar actualización local',()=>{localStudents=next;refresh();sp.replaceChildren();show('Archivo validado y actualizado solo en esta sesión local.','ok')}))})),sp);
const sch=panel('Cargar cronograma',el('p',{class:'muted'},'Valida el Excel y prepara el JSON público. Solo la administración autorizada de Firebase puede publicar el cronograma.'),el('a',{href:'https://console.firebase.google.com/project/japon-49890/firestore/data',target:'_blank',rel:'noopener noreferrer',class:'console-link'},'Abrir Firebase para publicación'),actions(btn('Descargar plantilla',()=>download('Plantilla_cronograma.xlsx',{'Información general':[academic],Cronograma:[activityHeaders]}),true)),cf,actions(btn('Validar y visualizar',async()=>{cp.replaceChildren();const {X,w}=await read(cf.files[0]);const m=rows(X,w,'Información general',academic),a=rows(X,w,'Cronograma',activityHeaders);requireOk(m.length===1&&m[0].every(Boolean)&&modes.includes(m[0][2]),'Completa una fila válida de información general.');requireOk(a.length>0&&a.length<=250,'Incluye entre 1 y 250 actividades.');const seen=new Set();for(const r of a){const k=r[0].toLocaleLowerCase('es');requireOk(k&&!seen.has(k)&&r[1]<=r[2],'Actividad repetida, vacía o fechas incorrectas: '+r[0]);seen.add(k)}a.sort((x,y)=>x[1].localeCompare(y[1]));cp.append(el('p',{},m[0].join(' · ')),preview(activityHeaders,a),btn('Preparar JSON público para Firebase',()=>publicPayloadDownload(m[0],a),true),btn('Confirmar reemplazo local',()=>{localSchedules.set(key(m[0]),{meta:m[0],activities:a});refresh();cp.replaceChildren();show('Cronograma actualizado localmente. No se ha publicado en Firebase.','ok')}))})),cp,actions(btn('Visualizar cronogramas locales',()=>{cp.replaceChildren(...[...localSchedules.values()].map(x=>panel(x.meta.join(' · '),preview(activityHeaders,x.activities),btn('Descargar Excel',()=>download('Cronograma_local.xlsx',{'Información general':[academic,x.meta],Cronograma:[activityHeaders,...x.activities]}),true))))},true)));
const body=el('div');
const summary=btn('Resumen',()=>tabs.select('inicio'),true);
summary.classList.add('header-profile');summary.setAttribute('aria-label','Resumen administrativo');
document.querySelector('.header-inner').append(summary);
const localNotice=el('p',{class:'notice muted'},'Modo local: usa únicamente datos ficticios. Las cargas no se publican en Firebase y se pierden al recargar. Exporta los resultados antes de salir.');
let actas;
const tabs=navigation([['cronogramas','Cronograma'],['requisitos','Requisitos'],['titulacion','Titulación'],['estudiantes','Estudiantes'],['actas','Actas de evaluación']],'cronogramas',body,(k,b)=>{summary.setAttribute('aria-pressed',String(k==='inicio'));localNotice.hidden=k==='actas';if(k==='actas')b.replaceChildren(actas??=adminActas(db,{excel,download}));else if(k==='inicio')b.replaceChildren(localDashboard(),panel('Administración privada',consoleLink,stats));else if(k==='estudiantes')b.replaceChildren(stu,progressPanel(),studentPreviewPanel());else if(k==='cronogramas')b.replaceChildren(sch);else if(k==='requisitos')b.replaceChildren(requirementsPanel());else b.replaceChildren(titPanel(refresh))});
refresh();view.replaceChildren(tabs.node,localNotice,body);tabs.select('cronogramas')}
function testSchedule(){
 document.title='EstuTit Japón | Prueba de cronograma';$('subtitle').textContent='Cronograma de prueba';
 const key='estutit-prueba-cronograma-v1', duration=10*60*1000, length=5*60*1000, title='PRUEBA · Actividad de titulación';
 let start=0, timer;
 try{const saved=Number(sessionStorage.getItem(key));if(Number.isFinite(saved)&&saved>0)start=saved}catch{}
 const count=el('strong',{class:'stat-num'}),when=el('p',{class:'muted'}),state=el('p',{'aria-live':'polite'}),links=el('div',{class:'actions'});
 const format=new Intl.DateTimeFormat('es-EC',{timeZone:CAL_TZ,dateStyle:'medium',timeStyle:'medium'});
 function calendarLink(){const dates=calendarStamp(new Date(start))+'/'+calendarStamp(new Date(start+length));return 'https://calendar.google.com/calendar/render?'+new URLSearchParams({action:'TEMPLATE',text:title,dates,ctz:CAL_TZ,details:'Actividad ficticia de prueba de EstuTit Japón. Configura una notificación a la hora de inicio antes de guardar.'}).toString()}
 function downloadTest(){const stamp=calendarStamp(new Date(start)),end=calendarStamp(new Date(start+length));
  const lines=['BEGIN:VCALENDAR','VERSION:2.0','PRODID:-//EstuTit Japon//Prueba//ES','CALSCALE:GREGORIAN','BEGIN:VEVENT','UID:prueba-'+start+'@estutitjapon','DTSTAMP:'+calendarStamp(new Date()),'DTSTART:'+stamp,'DTEND:'+end,'SUMMARY:'+icsEscape(title),'DESCRIPTION:'+icsEscape('Actividad ficticia de prueba. No corresponde a una fecha institucional.'),'BEGIN:VALARM','ACTION:DISPLAY','TRIGGER:PT0M','DESCRIPTION:Inicia la actividad de prueba','END:VALARM','END:VEVENT','END:VCALENDAR'];
  const url=URL.createObjectURL(new Blob([lines.map(foldIcs).join('\r\n')+'\r\n'],{type:'text/calendar;charset=utf-8'}));const a=el('a',{href:url,download:'PRUEBA_EstuTit_10_minutos.ics'});document.body.append(a);a.click();a.remove();setTimeout(()=>URL.revokeObjectURL(url),1000);
 }
 function renderLinks(){links.replaceChildren(start?el('a',{href:calendarLink(),target:'_blank',rel:'noopener noreferrer',class:'calendar-link'},'Añadir a Google Calendar'):null,start?btn('Descargar .ics',downloadTest,true):null)}
 function tick(){if(!start){count.textContent='10:00';when.textContent='Pulsa Iniciar prueba para fijar la hora.';state.textContent='Sin iniciar';return}
  const seconds=Math.max(0,Math.ceil((start-Date.now())/1000));
  count.textContent=String(Math.floor(seconds/60)).padStart(2,'0')+':'+String(seconds%60).padStart(2,'0');
  when.textContent='Inicio: '+format.format(new Date(start))+' · hora de Ecuador';
  const current=seconds?'Programada':Date.now()<start+length?'¡La actividad de prueba ha iniciado!':'Actividad de prueba finalizada.';
  if(state.textContent!==current)state.textContent=current;
 }
 function begin(){start=Date.now()+duration;try{sessionStorage.setItem(key,String(start))}catch{}renderLinks();tick()}
 const startButton=btn('Iniciar / reiniciar prueba',begin);
 view.replaceChildren(panel('Mi cronograma · Prueba',el('p',{class:'notice'},'Modo de prueba local. No se guardan datos ni se consulta Firebase.'),el('div',{class:'mini-card'},el('h3',{},title),count,when,state),actions(startButton),links,el('p',{class:'muted'},'Para comprobar el aviso de Google Calendar, añade la actividad, configura una notificación a la hora de inicio y guarda el evento. La cuenta regresiva del portal se actualiza mientras esta página esté abierta.')),el('a',{href:'./',class:'calendar-link'},'Volver al portal de estudiantes'));
 renderLinks();tick();timer=setInterval(tick,250);window.addEventListener('pagehide',()=>clearInterval(timer),{once:true});
}
const area=new URLSearchParams(location.search).get('area');
if(area==='prueba-cronograma')testSchedule();else if(area==='admin')admin();else if(area==='docente'){document.title='EstuTit Japón | Docentes';$('subtitle').textContent='Portal docente · Evaluación';teacherActas(db,view)}else student();

