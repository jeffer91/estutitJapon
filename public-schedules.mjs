export const PUBLIC_COLLECTION='estutit_cronogramas_publicos';
export const META_FIELDS=['carrera','periodo','modalidadEstudios','modalidadTitulacion','sede'];
const clean=v=>typeof v==='string'?v.trim().replace(/\s+/g,' '):'';
const canon=v=>clean(v).normalize('NFC').toLocaleLowerCase('es');
const validDate=s=>/^\d{4}-\d{2}-\d{2}$/.test(s)&&!Number.isNaN(Date.parse(s+'T00:00:00Z'))&&new Date(s+'T00:00:00Z').toISOString().slice(0,10)===s;
export function decodePublicSchedule(id,data){
 if(!data||data.publicado!==true||!Array.isArray(data.actividades)||data.actividades.length<1||data.actividades.length>250)return null;
 if(Object.keys(data).some(k=>!['publicado','actividades',...META_FIELDS].includes(k)))return null;
 const meta=META_FIELDS.map(k=>clean(data[k]));if(meta.some(v=>!v||v.length>160))return null;
 const activities=[],seen=new Set();
 for(const a of data.actividades){
  if(!a||Object.keys(a).some(k=>!['actividad','inicio','fin'].includes(k)))return null;
  const title=clean(a.actividad),start=clean(a.inicio),end=clean(a.fin),key=canon(title);
  if(!title||title.length>200||!validDate(start)||!validDate(end)||start>end||seen.has(key))return null;
  seen.add(key);activities.push([title,start,end,'']);
 }
 activities.sort((a,b)=>a[1].localeCompare(b[1])||a[0].localeCompare(b[0],'es'));
 return {id:String(id),meta,activities};
}
export function filterPublicSchedules(schedules,filters){
 return schedules.filter(s=>filters.every((value,index)=>!value||canon(value)===canon(s.meta[index])));
}
export function scheduleOptions(schedules,index){
 return [...new Map(schedules.map(s=>[canon(s.meta[index]),s.meta[index]])).values()].sort((a,b)=>a.localeCompare(b,'es'));
}
export function buildPublicSchedule(meta,activities){
 const result={publicado:true,...Object.fromEntries(META_FIELDS.map((k,i)=>[k,clean(meta[i])])),actividades:activities.map(a=>({actividad:clean(a[0]),inicio:clean(a[1]),fin:clean(a[2])}))};
 if(!decodePublicSchedule('preview',result))throw new Error('El cronograma no cumple el formato público. Revisa campos, fechas y actividades.');
 return result;
}
