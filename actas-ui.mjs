import {downloadActa,downloadActasZip} from './actas-export.mjs';
import {HEADERS,CRITERIOS,check,readActas,scoreTotal,scoresValid,finalGrade,formatGrade,dateLabel,hourLabel} from './actas-model.mjs';
const SDK='https://www.gstatic.com/firebasejs/10.14.1/';
const ACTAS='estutit_actas_complexivo', EVALS='estutit_evaluaciones_complexivo';
let firebasePromise;
const e=(tag,attrs={},...children)=>{const n=document.createElement(tag);for(const [k,v] of Object.entries(attrs))if(v!=null&&v!==false)n.setAttribute(k,v===true?'':String(v));for(const child of children.flat(Infinity))if(child!=null)n.append(child instanceof Node?child:document.createTextNode(String(child)));return n};
const box=(title,...children)=>e('section',{class:'panel'},e('h2',{},title),children);
const actions=(...children)=>e('div',{class:'actions'},children);
const field=(label,control)=>e('label',{},label,control);
const link=()=>{const u=new URL(location.href);u.search='?area=docente';u.hash='';return u.href};
async function getService(db){if(!firebasePromise)firebasePromise=Promise.all([import(SDK+'firebase-auth.js'),import(SDK+'firebase-firestore.js')]).then(async([a,f])=>{const auth=a.getAuth(db.app);await auth.authStateReady();return {...a,...f,auth,db}}).catch(err=>{firebasePromise=null;throw err});return firebasePromise}
const rows=(headers,data)=>e('div',{class:'table-wrap'},e('table',{},e('thead',{},e('tr',{},headers.map(h=>e('th',{},h)))),e('tbody',{},data.map(r=>e('tr',{},r.map(v=>e('td',{},v??'')))))));
function controls(message){const notice=e('p',{class:'notice','role':'status','aria-live':'polite',hidden:true});const say=(s='',kind='')=>{notice.hidden=!s;notice.className='notice '+kind;notice.textContent=s};const button=(label,fn,secondary=false)=>{const b=e('button',{type:'button',class:secondary?'secondary':''},label);b.onclick=async()=>{b.disabled=true;say();try{await fn()}catch(err){say(err.code==='permission-denied'?'Acceso denegado. Verifica la autorización y las reglas privadas de Firebase.':err.message||String(err),'error')}finally{b.disabled=false}};return b};return {notice,say,button}}
function loginPanel(db,root,role,render,c){
 const {say,button}=c,account=e('div'),content=e('div'),email=e('input',{type:'email',autocomplete:'username',placeholder:'Correo institucional'}),pw=e('input',{type:'password',autocomplete:'current-password',placeholder:'Contraseña'});let generation=0;
 root.replaceChildren(account,content);
 function guest(){account.replaceChildren(box(role==='admin'?'Acceso privado de Titulación':'Acceso docente',e('p',{class:'muted'},'Usa tu cuenta autorizada de Firebase. No se admiten accesos por cédula ni PIN público.'),e('div',{class:'fields'},field('Correo electrónico',email),field('Contraseña',pw)),actions(button('Ingresar',async()=>{const f=await getService(db);await f.setPersistence(f.auth,f.browserSessionPersistence);await f.signInWithEmailAndPassword(f.auth,email.value.trim(),pw.value);pw.value=''}),button('Restablecer contraseña',async()=>{check(email.value.trim(),'Ingresa tu correo.');const f=await getService(db);await f.sendPasswordResetEmail(f.auth,email.value.trim());say('Si la cuenta existe, recibirás las instrucciones de recuperación.','ok')},true))))}
 guest();
 (async()=>{const f=await getService(db);f.onAuthStateChanged(f.auth,async user=>{
  const current=++generation;content.replaceChildren();
  if(!user){guest();return}
  account.replaceChildren(box('Cuenta conectada',e('p',{},user.email||'Cuenta institucional'),actions(button('Cerrar sesión',()=>f.signOut(f.auth),true))));
  if(!user.emailVerified){content.replaceChildren(box('Verifica tu correo',e('p',{},'Abre el correo de verificación y vuelve a iniciar sesión o comprueba la verificación.'),actions(button('Enviar verificación',async()=>{await f.sendEmailVerification(user);say('Correo de verificación enviado.','ok')}),button('Comprobar verificación',async()=>{await f.reload(user);await f.getIdToken(user,true);if(user.emailVerified){location.reload()}else say('El correo todavía no está verificado.','error')},true))));return}
  try{
   await f.getIdToken(user,true);
   if(role==='admin'){const a=await f.getDocFromServer(f.doc(db,'estutit_admins',user.uid));check(a.exists(),'Esta cuenta no está habilitada para administrar actas.')}
   if(current!==generation)return;
   await render(f,user,content,()=>current===generation);
  }catch(err){if(current===generation)say(err.code==='permission-denied'?'Acceso no autorizado o reglas de actas aún no publicadas.':err.message,'error')}
 })})().catch(err=>say('No se pudo conectar con Firebase: '+err.message,'error'));
}
function actaCareer(career){return /^TECNOLOG[ÍI]A\s+SUPERIOR/i.test(career)?career.toUpperCase():'TECNOLOGÍA SUPERIOR EN '+career.toUpperCase()}
export function actaNode(a,slots=[]){
 const meta=(label,value,cls='')=>e('div',{class:'acta-meta '+cls},e('strong',{},label),e('span',{},value));
 const grade=finalGrade(slots);
 return e('article',{class:'acta-paper'},
  e('div',{class:'acta-lines','aria-hidden':'true'}),
  e('img',{class:'acta-logo',src:'./logo.svg',alt:'Universitario Japón'}),
  e('div',{class:'acta-side','aria-hidden':'true'},'EDUCACIÓN SUPERIOR MÁS QUE UNIVERSIDAD AMOR AL CONOCIMIENTO'),
  e('div',{class:'acta-watermark','aria-hidden':'true'},e('img',{src:'./logo.svg',alt:''})),
  e('div',{class:'acta-content'},e('h3',{},actaCareer(a.career)),
   e('div',{class:'acta-heading'},'ACTA GENERAL DE VALIDACIÓN DEL COMPONENTE',e('br'),'PRÁCTICO DEL EXAMEN COMPLEXIVO'),
   meta('NOMBRE DE LA ESTUDIANTE:',a.student.toUpperCase()),
   meta('TEMA DEL CASO:',a.topic,'acta-topic'),
   e('div',{class:'acta-schedule'},e('span',{},e('strong',{},'FECHA: '),dateLabel(a.day)),e('span',{},e('strong',{},'HORA: '),hourLabel(a.start)+' a '+hourLabel(a.end))),
   e('ol',{class:'acta-rubric'},CRITERIOS.map(([label,max])=>e('li',{},e('div',{},e('span',{},label),e('span',{},'('+max+(max===1?' punto)':' puntos)')))))),
   e('h4',{},'TRIBUNAL DE EVALUACIÓN:'),
   e('table',{class:'acta-tribunal'},e('colgroup',{},[1,2,3].map(i=>e('col',{class:'col-'+i}))),e('thead',{},e('tr',{},e('th'),e('th',{},'NOTA'),e('th',{},'FIRMA'))),e('tbody',{},a.tribunal.map((t,i)=>e('tr',{},e('td',{},t.name.toUpperCase()),e('td',{class:'acta-grade'},slots[i]&&scoresValid(slots[i].scores)?formatGrade(scoreTotal(slots[i].scores)):''),e('td'))),e('tr',{class:'acta-final'},e('td',{},'CALIFICACIÓN FINAL'),e('td',{class:'acta-grade'},formatGrade(grade)),e('td'))))
  ),
  e('div',{class:'acta-footer'},e('div',{class:'acta-footer-crest'},e('img',{src:'./logo.svg',alt:''})),e('div',{},[
   ['SEDE MATRIZ QUITO','Pomasqui - Barrio Marieta de Veintimilla','022 356 368'],
   ['CAMPUS QUITO SUR','La Magdalena, frente al colegio Paulo Sexto','022 103 555'],
   ['SEDE SANTO DOMINGO','Calle Cuenca y Galápagos esquina','022 754 009'],
   ['CAMPUS VÍA CHONE SANTO DOMINGO','Vía a Chone Km 2 1/2','022 754 009']
  ].map(([s,t,p])=>e('div',{},e('b',{},'● '+s+' '),t+'  '+p)))),e('div',{class:'acta-corner','aria-hidden':'true'}));
}
async function printActas(items){
 check(items.length,'No hay actas disponibles.');const area=e('div',{class:'acta-print-area'},items.map(({a,slots})=>actaNode(a,slots)));
 document.body.append(area);document.body.classList.add('printing-actas');
 try{await Promise.all([...area.querySelectorAll('img')].map(img=>img.decode().catch(()=>{})));window.print()}finally{document.body.classList.remove('printing-actas');area.remove()}
}
function summaryRows(records,all){return records.map(a=>{const slots=[0,1,2].map(i=>all.get(a.id+'_'+i));return {a,slots}})}
async function assertNoPublicAccess(f){
 const sdk=await import(SDK+'firebase-app.js'),name='estutit-actas-probe';
 const app=sdk.getApps().find(x=>x.name===name)||sdk.initializeApp(f.db.app.options,name);
 const probe=f.getFirestore(app);
 for(const col of [ACTAS,EVALS]){
  for(const read of [()=>f.getDocFromServer(f.doc(probe,col,'__prueba_acceso__')),()=>f.getDocsFromServer(f.query(f.collection(probe,col),f.where(f.documentId(),'==','__prueba_acceso__'),f.limit(1)))]){
   try{await read()}catch(err){if(err.code==='permission-denied')continue;throw err}throw Error('Reglas inseguras: lectura pública de actas o evaluaciones; no se publicaron datos.')
  }
 }
}
async function publish(f,a){
 const ref=f.doc(f.db,ACTAS,a.id);
 return f.runTransaction(f.db,async t=>{
  const old=await t.get(ref);if(old.exists())return false;
  const {id,...data}=a;
  t.set(ref,{...data,createdAt:f.serverTimestamp()});
  for(let i=0;i<3;i++){const teacher=a.tribunal[i];t.set(f.doc(f.db,EVALS,id+'_'+i),{actaId:id,slot:i,student:a.student,career:a.career,topic:a.topic,day:a.day,start:a.start,end:a.end,teacherName:teacher.name,teacherEmail:teacher.email,createdAt:f.serverTimestamp()})}
  return true;
 })
}
let staged=[];
export function adminActas(db,{excel,download}){
 const c=controls(),{say,button}=c,root=e('div',{class:'actas-module'}),privateArea=e('div'),list=e('div'),previewArea=e('div'),importArea=e('div'),file=e('input',{type:'file',accept:'.xlsx','aria-label':'Excel de actas'});
 let authenticated=null,remote=[],evaluations=new Map();
 const copy=button('Copiar enlace docente',async()=>{await navigator.clipboard.writeText(link());say('Enlace docente copiado.','ok')},true);
 const prepare=button('Validar Excel',async()=>{const selected=file.files[0];check(selected&&selected.name.toLowerCase().endsWith('.xlsx')&&selected.size<=5e6,'Selecciona un Excel .xlsx de hasta 5 MB.');const X=await excel(),w=X.read(await selected.arrayBuffer(),{type:'array'});staged=readActas(X,w);showStaged();say(staged.length+' actas validadas. Revisa el contenido antes de publicar.','ok')});
 const publishButton=button('Publicar actas para docentes',async()=>{
  check(authenticated,'Ingresa con una cuenta de administración privada.');check(staged.length,'Valida primero el Excel.');
  if(!confirm('¿Publicar '+staged.length+' actas a sus tres docentes asignados? No se sobrescribirán actas existentes.'))return;
  const f=authenticated;await assertNoPublicAccess(f);let added=0,duplicates=0,failed=[];
  for(const a of staged){try{await publish(f,a)?added++:duplicates++}catch(err){failed.push(a);if(err.code==='permission-denied'){failed.push(...staged.slice(staged.indexOf(a)+1));break}}}
  staged=failed;showStaged();await refreshRemote(f);say('Publicadas: '+added+' · Existentes sin cambios: '+duplicates+' · No publicadas: '+failed.length,failed.length?'error':'ok');
 });
 function showStaged(){importArea.replaceChildren();publishButton.disabled=!authenticated||!staged.length;if(!staged.length)return;importArea.append(e('p',{class:'muted'},staged.length+' actas listas para revisión.'),rows(['Cédula','Estudiante','Carrera','Caso','Fecha','Horario','Tribunal','Acta'],staged.map(a=>[a.cedula,a.student,a.career,a.topic,a.day,a.start+'–'+a.end,a.tribunal.map(t=>t.name).join(' / '),button('Ver',()=>showPreview(a,[]),true)])),actions(publishButton))}
 function showPreview(a,slots){previewArea.replaceChildren(box('Vista previa del acta',e('p',{class:'muted'},'Firmas reservadas para firma manuscrita en el documento. El promedio de los tres evaluadores es provisional hasta validación institucional.'),actions(button('Descargar PDF',()=>downloadActa(a,slots)),button('Imprimir',()=>printActas([{a,slots}]),true)),e('div',{class:'acta-preview'},actaNode(a,slots))));previewArea.scrollIntoView({behavior:'smooth',block:'start'})}
 async function refreshRemote(f){
  const [aa,ee]=await Promise.all([f.getDocsFromServer(f.collection(db,ACTAS)),f.getDocsFromServer(f.collection(db,EVALS))]);if(authenticated!==f)return;remote=aa.docs.map(d=>({id:d.id,...d.data()})).sort((a,b)=>(a.day+a.start).localeCompare(b.day+b.start));evaluations=new Map(ee.docs.map(d=>[d.id,d.data()]));renderRemote()
 }
 const query=e('input',{type:'search',placeholder:'Buscar por estudiante, cédula o carrera','aria-label':'Buscar actas'});
 const recordArea=e('div');
 function renderRemote(){
  const data=summaryRows(remote,evaluations),done=data.filter(x=>finalGrade(x.slots)!=null).length,term=query.value.toLowerCase().trim(),shown=data.filter(({a})=>[a.student,a.cedula,a.career].some(v=>v.toLowerCase().includes(term)));
  recordArea.replaceChildren(e('div',{class:'mini-grid'},[['Actas',data.length],['Completadas',done],['Pendientes',data.length-done]].map(([k,v])=>e('div',{class:'mini-card'},e('strong',{class:'stat-num'},v),e('p',{},k)))),rows(['Estudiante','Fecha','Tribunal','Nota final','Acta'],shown.map(({a,slots})=>[a.student+' · '+a.cedula,a.day+' '+a.start,slots.filter(s=>s&&scoresValid(s.scores)).length+' / 3',formatGrade(finalGrade(slots))||'Pendiente',button('Ver acta',()=>showPreview(a,slots),true)])));
 }
 query.oninput=renderRemote;
 const spreadsheet=button('Descargar plantilla Excel',()=>download('Plantilla_actas_complexivo.xlsx',{Actas:[HEADERS]}),true);
 const exportData=button('Exportar calificaciones Excel',()=>download('Calificaciones_actas.xlsx',{Calificaciones:[['Cédula','Estudiante','Carrera','Fecha','Hora','Nota tribunal 1','Nota tribunal 2','Nota tribunal 3','Calificación final'],...summaryRows(remote,evaluations).map(({a,slots})=>[a.cedula,a.student,a.career,a.day,a.start,...slots.map(s=>s&&scoresValid(s.scores)?scoreTotal(s.scores):''),finalGrade(slots)??''])]}),true);
 const setup=e('div');
 loginPanel(db,setup,'admin',async(f,user,content,current)=>{authenticated=f;showStaged();content.replaceChildren(box('Actas publicadas',actions(button('Actualizar calificaciones',()=>refreshRemote(f),true),exportData,button('Descargar actas completas (ZIP)',()=>downloadActasZip(summaryRows(remote,evaluations).filter(x=>finalGrade(x.slots)!=null)),true),button('Imprimir actas completas',()=>printActas(summaryRows(remote,evaluations).filter(x=>finalGrade(x.slots)!=null)),true)),query,recordArea));await refreshRemote(f);f.onAuthStateChanged(f.auth,u=>{if(!u||u.uid!==user.uid){authenticated=null;remote=[];evaluations.clear();showStaged();previewArea.replaceChildren();recordArea.replaceChildren()}})},c);
 root.append(c.notice,box('Actas de evaluación · Examen complexivo',e('p',{class:'muted'},'Carga masiva del componente práctico. El enlace docente requiere una cuenta verificada y solo muestra asignaciones de ese correo.'),actions(spreadsheet,copy,e('a',{class:'console-link',href:link(),target:'_blank',rel:'noopener noreferrer'},'Abrir portal docente')),field('Cargar Excel',file),actions(prepare),importArea),setup,previewArea);showStaged();return root;
}

function demoActas(container){
 const a={id:'DEMO',cedula:'0000000000',student:'Estudiante de prueba',career:'Contabilidad',topic:'Caso de ejemplo',day:'2026-12-18',start:'09:30',end:'10:00',tribunal:[{name:'Docente de prueba 1'},{name:'Docente de prueba 2'},{name:'Docente de prueba 3'}]};
 const c=controls(),{say,button}=c,slots=[null,null,null],root=e('div'),editor=e('div'),preview=e('div');
 const select=e('select',{'aria-label':'Evaluador de prueba'},a.tribunal.map((t,i)=>e('option',{value:i},t.name)));
 function render(){
  const i=Number(select.value),saved=slots[i],inputs=CRITERIOS.map(([label,max],j)=>e('input',{type:'number',min:0,max,step:'0.01',required:true,value:saved?.scores[j]??null,'aria-label':label,disabled:!!saved}));
  const total=e('strong',{class:'stat-num'},saved?formatGrade(scoreTotal(saved.scores))+' / 10':'— / 10');
  const values=()=>inputs.map(n=>n.value.trim()===''?NaN:Number(n.value));
  inputs.forEach(n=>n.oninput=()=>{const s=values();total.textContent=scoresValid(s)?formatGrade(scoreTotal(s))+' / 10':'— / 10'});
  editor.replaceChildren(box('Rúbrica individual · Prueba',e('h3',{},a.student),e('p',{},a.career+' · '+a.topic+' · '+a.day+' · '+a.start+' a '+a.end),field('Evaluador',select),e('div',{class:'acta-score-fields'},CRITERIOS.map(([label,max],j)=>field(label+' ('+max+(max===1?' punto)':' puntos)'),inputs[j]))),e('div',{class:'section-head'},e('strong',{},'Calificación individual'),total),
   saved?e('p',{class:'notice ok'},'Evaluación de prueba registrada. Selecciona otro evaluador.'):actions(button('Registrar evaluación de prueba',()=>{const s=values();check(scoresValid(s),'Completa los cinco criterios con notas válidas.');slots[i]={scores:s};render();say('Evaluación de prueba registrada únicamente en esta página.','ok')}))));
  const final=finalGrade(slots);
  preview.replaceChildren(box('Acta de ejemplo',e('p',{class:'muted'},'Evaluaciones completadas: '+slots.filter(Boolean).length+' / 3 · Promedio provisional: '+(final==null?'Pendiente':formatGrade(final)+' / 10')),e('div',{class:'actas-module'},e('div',{class:'acta-preview'},actaNode(a,slots)))));
 }
 select.onchange=render;
 container.replaceChildren(c.notice,box('Demostración docente',e('p',{class:'notice'},'Solo datos ficticios. No requiere cuenta ni publica información en Firebase. Los resultados se pierden al recargar.'),actions(e('a',{class:'console-link',href:'./?area=docente'},'Volver al acceso docente'),button('Reiniciar prueba',()=>{slots.fill(null);select.value='0';render()},true))),root,editor,preview);render();
}

export function teacherActas(db,container){
 if(new URLSearchParams(location.search).get('demo')==='1'){demoActas(container);return}
 const c=controls(),{say,button}=c,root=e('div'),portal=e('div');
 container.replaceChildren(c.notice,root,box('Probar el formulario',e('p',{class:'muted'},'Simula las tres evaluaciones con un estudiante ficticio, sin guardar datos reales.'),e('a',{class:'console-link',href:'./?area=docente&demo=1'},'Abrir demostración docente')));
 loginPanel(db,root,'teacher',async(f,user,content,current)=>{
  const load=async()=>{const result=await f.getDocsFromServer(f.query(f.collection(db,EVALS),f.where('teacherEmail','==',user.email)));if(!current())return;
   const records=result.docs.map(d=>({id:d.id,...d.data()})).sort((a,b)=>(a.day+a.start).localeCompare(b.day+b.start));
   const editor=e('div'),search=e('input',{type:'search',placeholder:'Buscar estudiante o carrera'}),l=e('div');
   function render(){const term=search.value.toLowerCase().trim();const shown=records.filter(r=>[r.student,r.career,r.topic].some(x=>x.toLowerCase().includes(term)));l.replaceChildren(shown.length?rows(['Estudiante','Carrera','Fecha y hora','Estado',''],shown.map(r=>[r.student,r.career,r.day+' · '+r.start,scoresValid(r.scores)?'Evaluado':'Pendiente',button(scoresValid(r.scores)?'Ver evaluación':'Evaluar',()=>open(r),true)])):e('p',{class:'muted'},'No hay evaluaciones asignadas para este correo.'))}
   function open(r){
    const submitted=scoresValid(r.scores);
    const inputs=CRITERIOS.map(([label,max],i)=>e('input',{type:'number',min:0,max,step:'0.01',required:true,disabled:submitted,value:submitted?r.scores[i]:null,'aria-label':label}));
    const total=e('strong',{class:'stat-num'},submitted?formatGrade(scoreTotal(r.scores))+' / 10':'— / 10');
    function readScores(){return inputs.map(n=>n.value.trim()===''?NaN:Number(n.value))}
    inputs.forEach(n=>n.oninput=()=>{const values=readScores();total.textContent=scoresValid(values)?formatGrade(scoreTotal(values))+' / 10':'— / 10'});
    const submit=button('Confirmar y enviar evaluación',async()=>{const scores=readScores();check(scoresValid(scores),'Completa los cinco criterios respetando sus puntajes máximos (dos decimales).');check(f.auth.currentUser?.uid===user.uid,'La sesión ha cambiado.');if(!confirm('¿Confirmar la calificación '+formatGrade(scoreTotal(scores))+' / 10? No podrá editarse después del envío.'))return;
      await f.updateDoc(f.doc(db,EVALS,r.id),{scores,submittedAt:f.serverTimestamp(),submittedUid:user.uid});await load();say('Evaluación registrada.','ok')});
    editor.replaceChildren(box('Rúbrica individual',e('h3',{},r.student),e('p',{},r.career+' · Caso '+r.topic),e('p',{class:'muted'},r.day+' · '+r.start+' a '+r.end+' · '+r.teacherName),e('div',{class:'acta-score-fields'},CRITERIOS.map(([label,max],i)=>field(label+' ('+max+' puntos)',inputs[i]))),e('div',{class:'section-head'},e('strong',{},'Calificación individual'),total),submitted?e('p',{class:'notice ok'},'Evaluación registrada.'):actions(submit)));editor.scrollIntoView({behavior:'smooth',block:'start'});
   }
   search.oninput=render;render();content.replaceChildren(box('Mis evaluaciones asignadas',actions(button('Actualizar',load,true)),search,l),editor);
  };await load()
 },c);
}
