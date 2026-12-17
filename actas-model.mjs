export const CRITERIOS=[
 ['Demuestra dominio y conocimiento del tema',3],
 ['Sustenta científicamente la temática',2],
 ['Existe el aporte/solución a la problemática planteada',2],
 ['Contesta acertadamente la pregunta',2],
 ['La presentación fue con uso de medios tecnológicos',1]
];
export const HEADERS=['Cédula','Apellidos y nombres','Carrera','Tema del caso','Fecha','Hora inicio','Hora fin','Tribunal 1','Correo tribunal 1','Tribunal 2','Correo tribunal 2','Tribunal 3','Correo tribunal 3'];
const text=v=>String(v??'').normalize('NFC').trim().replace(/\s+/g,' ');
export function check(ok,message){if(!ok)throw Error(message)}
function required(v,max,label){v=text(v);check(v&&v.length<=max,label+' obligatorio (máximo '+max+' caracteres).');return v}
function date(v,X){if(typeof v==='number'){const d=X.SSF.parse_date_code(v);check(d,'Fecha de Excel inválida.');v=[d.y,String(d.m).padStart(2,'0'),String(d.d).padStart(2,'0')].join('-')}v=text(v);const d=new Date(v+'T00:00:00Z');check(/^\d{4}-\d{2}-\d{2}$/.test(v)&&!isNaN(d)&&d.toISOString().slice(0,10)===v,'Fecha inválida; utiliza AAAA-MM-DD.');return v}
function time(v){if(typeof v==='number'){check(v>=0&&v<1,'Hora Excel inválida.');let minutes=Math.round(v*1440);check(minutes<1440,'Hora Excel inválida.');v=String(Math.floor(minutes/60)).padStart(2,'0')+':'+String(minutes%60).padStart(2,'0')}v=text(v);check(/^([01]\d|2[0-3]):[0-5]\d$/.test(v),'Hora inválida; utiliza HH:MM.');return v}
export function readActas(X,w){
 const s=w.Sheets.Actas;check(s&&s['!ref'],'Falta la hoja Actas.');
 check(!w.Workbook?.WBProps?.date1904,'Utiliza el sistema de fechas 1900.');
 const range=X.utils.decode_range(s['!ref']);check(range.e.r<=5000&&range.e.c<=30,'Archivo demasiado grande.');
 for(const [k,v] of Object.entries(s))if(!k.startsWith('!'))check(!v.f,'No se admiten fórmulas.');
 const rows=X.utils.sheet_to_json(s,{header:1,raw:true,defval:'',blankrows:false});
 check(rows.length&&HEADERS.every((h,i)=>text(rows[0][i])===h),'Encabezados incorrectos. Descarga la plantilla.');
 const seen=new Set(),out=[];
 for(const [n,r] of rows.slice(1).entries()){
  if(!r.some(v=>text(v)))continue;
  try{
   const cedula=typeof r[0]==='number'?String(r[0]).padStart(10,'0'):text(r[0]);
   check(/^\d{10}$/.test(cedula),'Cédula debe tener 10 dígitos.');
   const student=required(r[1],180,'Nombre'),career=required(r[2],160,'Carrera'),topic=required(r[3],200,'Tema del caso'),day=date(r[4],X),start=time(r[5]),end=time(r[6]);check(start<end,'La hora fin debe ser posterior al inicio.');
   const tribunal=[0,1,2].map(i=>{const name=required(r[7+i*2],120,'Nombre del tribunal '+(i+1)),email=required(r[8+i*2],254,'Correo del tribunal '+(i+1)).toLowerCase();check(/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email),'Correo inválido: '+email);return {name,email}});
   check(new Set(tribunal.map(t=>t.email)).size===3,'Los tres correos deben ser distintos.');
   const key=cedula+'_'+day+'_'+start.replace(':','');check(!seen.has(key),'Acta duplicada para la misma fecha y hora.');seen.add(key);
   out.push({id:key,cedula,student,career,topic,day,start,end,tribunal});
  }catch(e){throw Error('Fila '+(n+2)+': '+e.message)}
 }
 check(out.length>0,'No hay actas para cargar.');return out;
}
export function scoresValid(scores){return Array.isArray(scores)&&scores.length===5&&scores.every((n,i)=>typeof n==='number'&&Number.isFinite(n)&&n>=0&&n<=CRITERIOS[i][1]&&Math.abs(n*100-Math.round(n*100))<1e-7)}
export function scoreTotal(scores){check(scoresValid(scores),'Completa los cinco criterios con notas válidas.');return Math.round(scores.reduce((a,b)=>a+b,0)*100)/100}
export function finalGrade(slots){return slots.length===3&&slots.every(s=>s&&scoresValid(s.scores))?Math.round(slots.reduce((a,s)=>a+scoreTotal(s.scores),0)/3*100)/100:null}
export function formatGrade(n){return n==null?'':n.toFixed(2).replace('.',',')}
export function dateLabel(day){return new Intl.DateTimeFormat('es-EC',{day:'numeric',month:'long',year:'numeric',timeZone:'UTC'}).format(new Date(day+'T00:00:00Z')).replace(/ de (\d{4})$/,' del $1')}
export function hourLabel(t){const [h,m]=t.split(':').map(Number);return String(h%12||12).padStart(2,'0')+':'+String(m).padStart(2,'0')+' '+(h<12?'a.m.':'p.m.')}
