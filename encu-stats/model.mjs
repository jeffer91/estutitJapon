// Datos de encuesta exclusivamente; los filtros operan sobre una respuesta vigente por estudiante.
export const timestamp = v => typeof v?.toMillis === 'function' ? v.toMillis() : Number(v) || 0;
export function latest(records, profiles) {
  const map = new Map();
  for (const [id,r] of records) {
    if (!r || r.eliminado || !r.cedula || !profiles.has(r.cedula)) continue;
    const t = timestamp(r.fecha), prev = map.get(r.cedula);
    if (!prev || t > timestamp(prev.fecha) || (t === timestamp(prev.fecha) && id > prev.id))
      map.set(r.cedula,{...r,id,...profiles.get(r.cedula)});
  }
  return [...map.values()];
}
export function distribution(rows,get) {
  const counts=new Map(); let n=0;
  for(const r of rows){const v=get(r);if(v===undefined||v===null||v==='')continue;
    n++; for(const x of new Set(Array.isArray(v)?v:[v])) counts.set(x,(counts.get(x)||0)+1);}
  return {n,items:[...counts].sort((a,b)=>b[1]-a[1]||String(a[0]).localeCompare(String(b[0]),'es'))};
}
export const validScore=(v,min,max)=>Number.isInteger(v)&&v>=min&&v<=max;
export function rating(rows,key){
 const a=rows.map(r=>r.satisfaccion?.[key]).filter(v=>validScore(v,1,5));
 return {n:a.length,avg:a.length?a.reduce((s,v)=>s+v,0)/a.length:null,items:[1,2,3,4,5].map(v=>[v,a.filter(x=>x===v).length])};
}
export function recommendation(rows){
 const a=rows.map(r=>r.nps).filter(v=>validScore(v,0,10)),n=a.length;
 const detractors=a.filter(x=>x<=6).length,passives=a.filter(x=>x===7||x===8).length,promoters=a.filter(x=>x>=9).length;
 return {n,detractors,passives,promoters,nps:n?Math.round(100*(promoters-detractors)/n):null};
}
export const graduated=r=>typeof r.graduadoDeclarado==='boolean'?r.graduadoDeclarado:r.estado===9?true:r.estado===8||[1,2,3,4,5,6,7,11].includes(r.estado)?false:null;
export const dateKey=r=>timestamp(r.fecha)?new Date(timestamp(r.fecha)).toLocaleDateString('sv-SE',{timeZone:'America/Guayaquil'}):'';
