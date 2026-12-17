import {readFile} from 'node:fs/promises';
import {createHash} from 'node:crypto';
import {execFileSync} from 'node:child_process';
import {decodePublicSchedule,PUBLIC_COLLECTION} from './public-schedules.mjs';
const input=process.argv[2];
if(!input)throw new Error('Uso: node publicar-cronograma.mjs cronograma_publico.json [--confirmar-publicacion]');
const data=JSON.parse(await readFile(input,'utf8'));
const decoded=decodePublicSchedule('preview',data);
if(!decoded)throw new Error('JSON inválido para publicación general.');
const id=createHash('sha256').update(JSON.stringify(decoded.meta.map(v=>v.normalize('NFC').toLocaleLowerCase('es')))).digest('hex').slice(0,32);
console.log('Cronograma validado: '+decoded.meta.join(' · ')+'; '+decoded.activities.length+' actividades; ID '+id);
if(process.argv[3]!=='--confirmar-publicacion'){console.log('Solo validación. No se ha escrito en Firebase. Revisa ausencia de datos personales antes de confirmar.');process.exit(0)}
const token=execFileSync('gcloud',['auth','print-access-token'],{encoding:'utf8',stdio:['ignore','pipe','inherit']}).trim();
function value(v){if(typeof v==='string')return {stringValue:v};if(typeof v==='boolean')return {booleanValue:v};if(Array.isArray(v))return {arrayValue:{values:v.map(value)}};if(v&&typeof v==='object')return {mapValue:{fields:Object.fromEntries(Object.entries(v).map(([k,x])=>[k,value(x)]))}};throw Error('Tipo no válido');}
const fields=Object.fromEntries(Object.entries(data).map(([k,v])=>[k,value(v)]));
const url='https://firestore.googleapis.com/v1/projects/japon-49890/databases/(default)/documents/'+PUBLIC_COLLECTION+'/'+id;
const r=await fetch(url,{method:'PATCH',headers:{Authorization:'Bearer '+token,'Content-Type':'application/json'},body:JSON.stringify({fields})});
if(!r.ok)throw new Error('Firebase rechazó la publicación (HTTP '+r.status+'). Comprueba IAM y proyecto.');
console.log('Cronograma general publicado en Firebase: '+id);
