import * as K from '../encuesta/catalogo.mjs?v=23';
import * as C from '../encuesta/cripto.mjs';
import {h,campo,selector,tabla} from '../encuesta/ui.mjs';
import {latest,distribution,rating,recommendation,graduated,dateKey,timestamp} from './model.mjs?v=1';
const app=document.getElementById('app');
const fmt=n=>n==null?'—':n.toLocaleString('es-EC');
const pct=(n,d)=>d?Math.round(n/d*1000)/10:0;
const pairs=o=>Object.entries(o);
const yesno=v=>v===true?'Sí':v===false?'No':null;
const section=(title,...items)=>h('section',{class:'section'},h('h2',{},title),h('div',{class:'grid'},items));
const card=(title,...body)=>h('article',{class:'card'},h('h3',{},title),body);
const bars=(d,labels={})=>d.n?[
 h('p',{class:'note'},'Base: '+fmt(d.n)+' respuestas aplicables'),
 ...d.items.map(([k,n])=>h('div',{class:'barrow'},h('div',{class:'barlabel'},h('span',{},labels[k]??String(k)),h('span',{},fmt(n)+' · '+fmt(pct(n,d.n))+' %')),h('div',{class:'track','aria-hidden':'true'},h('div',{class:'fill',style:'width:'+pct(n,d.n)+'%'}))))
]:h('p',{class:'note'},'Sin respuestas aplicables.');
const chart=(rows,title,get,labels)=>card(title,bars(distribution(rows,get),labels));
const kpi=(name,value,note)=>h('div',{class:'card kpi'},h('span',{},name),h('b',{},value),h('small',{},note));
let session=null,rows=[],last=null,timer=0,epoch=0,busy=false,filters={};
function reset(){clearTimeout(timer);epoch++;session=null;rows=[];last=null;busy=false;filters={};login();}
function idle(){if(session){clearTimeout(timer);timer=setTimeout(reset,20*60000);}}
for(const e of ['pointerdown','keydown'])addEventListener(e,idle);
function login(){
 const input=h('input',{type:'password',required:true,autocomplete:'current-password'}),msg=h('p',{role:'alert',class:'error'}),btn=h('button',{},'Consultar estadísticas');
 const form=h('form',{class:'card login',onsubmit:async e=>{e.preventDefault();const turn=++epoch;btn.disabled=true;msg.className='status';msg.textContent='Comprobando clave y leyendo respuestas…';
 try{
  if(!C.claveConFormato(input.value))throw Error('Escribe la clave administrativa válida.');
  const {db,fs}=await import('../encuesta/firebase.mjs');const ruta=await C.rutaDeClave(input.value);
  const conf=await fs.getDoc(fs.doc(db,'estutit_encuesta_config',ruta));
  if(!conf.exists())throw Error('El módulo aún no está activado.');
  const keys=await C.abrirConClave(input.value,conf.data().privadas);
  if(turn!==epoch)return;session={db,fs,ruta,keys};input.value='';idle();await refresh(turn);
 }catch(e){if(turn===epoch){session=null;clearTimeout(timer);msg.className='error';msg.textContent=e.code==='permission-denied'?'Clave incorrecta o acceso denegado.':e.message||'No se pudieron cargar las respuestas.';}}finally{btn.disabled=false;}
 }},h('h1',{},'Estadísticas de encuestas'),h('p',{class:'lead'},'Acceso independiente · Solo datos declarados por estudiantes.'),campo('Clave administrativa',input),btn,msg);
 app.replaceChildren(form);
}
async function readData(s){
 const {db,fs,ruta,keys}=s,base='estutit_encuesta_config';
 // Primero se consulta el buzón cifrado; después el expediente. No se modifica ni se recoge ningún envío.
 const incoming=new Map();let after=null;
 for(;;){
  const constraints=[fs.orderBy(fs.documentId()),...(after?[fs.startAfter(after)]:[]),fs.limit(100)];
  const page=await fs.getDocs(fs.query(fs.collection(db,'estutit_encuestas'),...constraints));
  for(const doc of page.docs){const raw=doc.data(),fecha=timestamp(raw.fecha);if(!fecha)continue;
   for(const key of keys){try{const x=await C.abrirSobre(key,raw);const day=new Date(fecha).toLocaleDateString('sv-SE',{timeZone:'America/Guayaquil'});
    const r=K.validarRespuesta(x,x.versionEncuesta===23?day:'2100-01-01').respuesta;if(r)incoming.set(doc.id,{...r,fecha});break;}catch{/* sobre inválido o de otra llave */}}
  }if(page.size<100)break;after=page.docs.at(-1);
 }
 const [pf,rs]=await Promise.all(['estutit_encuesta_perfiles','estutit_encuestas'].map(col=>fs.getDocs(fs.collection(db,base,ruta,col))));
 const profiles=new Map(pf.docs.filter(x=>!x.data().eliminado).map(x=>{const d=x.data();return [x.id,{carrera:K.carreraLegible(d.carrera)||'Sin carrera',periodo:d.periodo||'Sin período',sede:d.sede||'Sin sede'}];}));
 for(const doc of rs.docs)incoming.set(doc.id,doc.data());
 return latest(incoming,profiles);
}
async function refresh(turn=epoch){
 if(busy||!session)return;busy=true;const s=session;
 try{const result=await readData(s);if(turn!==epoch||s!==session)return;rows=result;last=new Date();render();}
 finally{if(turn===epoch)busy=false;}
}
function render(){
 const values=key=>[...new Set(rows.map(r=>r[key]).filter(Boolean))].sort((a,b)=>a.localeCompare(b,'es'));
 const controls=['carrera','periodo','sede'].map((key,i)=>{const el=selector({},values(key).map(v=>[v,v]),'Todos',filters[key]||'');el.addEventListener('change',()=>{filters[key]=el.value;render();});return campo(['Carrera','Período académico','Sede'][i],el);});
 const version=selector({},[['23','Versión actual (23)'],['old','Versiones anteriores']],'Todas',filters.version||'');version.onchange=()=>{filters.version=version.value;render();};
 const from=h('input',{type:'date',value:filters.from||''}),to=h('input',{type:'date',value:filters.to||''});
 for(const [key,el] of [['from',from],['to',to]])el.onchange=()=>{filters[key]=el.value;render();};
 const visible=rows.filter(r=>['carrera','periodo','sede'].every(k=>!filters[k]||r[k]===filters[k])&&(!filters.version||(filters.version==='23'?r.versionEncuesta===23:r.versionEncuesta!==23))&&(!filters.from||dateKey(r)>=filters.from)&&(!filters.to||dateKey(r)<=filters.to));
 const g=visible.filter(r=>graduated(r)===true),ng=visible.filter(r=>graduated(r)===false),current=visible.filter(r=>r.versionEncuesta===23);
 const nps=recommendation(visible),notice=h('p',{role:'status',class:'status muted'},last?'Actualizado: '+last.toLocaleString('es-EC',{timeZone:'America/Guayaquil'}):'');
 const refreshBtn=h('button',{class:'secondary',onclick:async()=>{refreshBtn.disabled=true;notice.className='status muted';notice.textContent='Consultando Firebase…';try{await refresh();}catch(e){notice.className='status error';notice.textContent='No se pudo actualizar. Se conservan las cifras anteriores.';}finally{refreshBtn.disabled=false;}}},'Actualizar');
 const reqRows=pairs(K.EXPEDIENTE_TODOS).map(([k,q])=>{const d=distribution(visible,r=>r.requisitos?.[k]);const counts=new Map(d.items);return [q.nombre,fmt(d.n),...Object.keys(K.ESTADOS_REQUISITO).map(v=>fmt(counts.get(v)||0))];});
 const aspects=Object.entries({...K.ASPECTOS,...K.ASPECTOS_ACTUALES}).map(([k,label])=>{const r=rating(visible,k);return [label,fmt(r.n),r.avg==null?'—':r.avg.toFixed(2)+' / 5',...r.items.map(x=>fmt(x[1]))];});
 const days=distribution(visible,dateKey);days.items.sort((a,b)=>a[0].localeCompare(b[0]));
 const waits=visible.map(r=>r.esperaDesde&&dateKey(r)?Math.round((Date.parse(dateKey(r))-Date.parse(r.esperaDesde))/86400000):null).filter(v=>Number.isFinite(v)&&v>=0);
 app.replaceChildren(h('div',{class:'actions'},h('div',{style:'flex:1'},h('h1',{},'Estadísticas de encuestas'),h('p',{class:'lead'},'Resultados declarados · Una respuesta por estudiante, la más reciente.')),refreshBtn,h('button',{class:'secondary',onclick:reset},'Salir')),notice,
 h('div',{class:'card filters'},controls,campo('Versión',version),campo('Desde',from),campo('Hasta',to),h('button',{class:'secondary',onclick:()=>{filters={};render();}},'Limpiar filtros')),
 h('p',{class:'note'},fmt(visible.length)+' de '+fmt(rows.length)+' estudiantes con encuesta válida. Se incluye el buzón cifrado pendiente de procesar; no se cambian datos.'),
 ...(filters.from&&filters.to&&filters.from>filters.to?[h('p',{class:'error'},'El rango de fechas está invertido.')]:[]),
 h('div',{class:'grid kpis'},kpi('Encuestas respondidas',fmt(visible.length),'Estudiantes únicos'),kpi('Graduados',fmt(g.length),fmt(pct(g.length,visible.length))+' % de encuestados'),kpi('No graduados',fmt(ng.length),fmt(pct(ng.length,visible.length))+' % de encuestados'),kpi('Versión vigente',fmt(current.length),'Encuestas v23'),kpi('Estado sin determinar',fmt(visible.length-g.length-ng.length),'Respuestas históricas sin clasificación'),kpi('NPS',fmt(nps.nps),'Base: '+fmt(nps.n)+' respuestas (−100 a 100)')),
 section('Perfil de las respuestas',chart(visible,'Carreras',r=>r.carrera),chart(visible,'Períodos',r=>r.periodo),chart(visible,'Sedes',r=>r.sede),chart(visible,'Modalidad de titulación',r=>r.modalidad),card('Respuestas vigentes por fecha',bars(days))),
 section('No graduados',chart(ng,'Impedimento declarado',r=>r.impedimento,K.IMPEDIMENTOS),chart(ng,'Intención de culminar',r=>r.intencion),chart(ng,'Necesidad de asesoramiento',r=>yesno(r.necesitaAyuda)),chart(ng,'Trámite pendiente',r=>r.tramitePendiente,K.TRAMITES),chart(ng,'Comunicación institucional recibida',r=>yesno(r.recibioComunicacion)),card('Espera declarada',h('p',{},waits.length?((waits.reduce((a,b)=>a+b,0)/waits.length).toFixed(1)+' días promedio hasta la fecha de respuesta. Base: '+waits.length):'Sin fechas aplicables.')), ...pairs(K.ETAPAS_MODALIDAD).map(([m,labels])=>chart(ng.filter(r=>r.modalidad===m),'Etapa · '+m,r=>r.etapaModalidad,labels)),card('Motivos declarados (selección múltiple)',bars(distribution(ng,r=>r.motivos?.length?r.motivos:null)),h('p',{class:'note'},'Una persona puede declarar varios motivos; los porcentajes pueden sumar más de 100 %.'))),
 h('section',{class:'section'},h('h2',{},'Requisitos declarados'),card('Distribución por requisito',h('p',{class:'note'},'La base de cada fila incluye únicamente a quienes contestaron ese requisito. No se usan matrices institucionales.'),tabla(['Requisito','Base',...Object.values(K.ESTADOS_REQUISITO)],reqRows))),
 section('Graduación y satisfacción',chart(g,'Estado de incorporación / título',r=>r.tituloEstado,K.TITULO_ESTADOS),card('Recomendación (NPS)',bars({n:nps.n,items:[['Promotores (9–10)',nps.promoters],['Pasivos (7–8)',nps.passives],['Detractores (0–6)',nps.detractors]]}),h('p',{class:'note'},'NPS = % promotores − % detractores.')),card('Comentarios recibidos',h('p',{},fmt(visible.filter(r=>r.mejora?.trim()).length)+' sugerencias de mejora'),h('p',{},fmt(visible.filter(r=>r.observaciones?.trim()).length)+' observaciones o novedades'),h('p',{class:'note'},'Solo conteos; no se muestran textos personales.'))),
 h('section',{class:'section'},h('h2',{},'Calificación por aspecto'),card('Escala de 1 a 5',h('p',{class:'note'},'Incluye las versiones aplicables; la base cambia por pregunta.'),tabla(['Aspecto','Base','Promedio','1','2','3','4','5'],aspects))),
 h('p',{class:'note section'},'Los porcentajes se calculan sobre las respuestas aplicables de cada pregunta. Las versiones anteriores tienen preguntas distintas. No se presentan datos identificativos ni indicadores administrativos.'));
}
login();
