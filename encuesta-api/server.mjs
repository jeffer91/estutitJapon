import express from 'express';
import {initializeApp, applicationDefault} from 'firebase-admin/app';
import {getFirestore} from 'firebase-admin/firestore';
import {timingSafeEqual,createHash,randomBytes} from 'node:crypto';
const projectId='japon-49890';
const secret=process.env.ENCUESTA_ADMIN_TOKEN;
if(!secret || secret.length<32) throw new Error('Configurar ENCUESTA_ADMIN_TOKEN privado de al menos 32 caracteres');
initializeApp({credential:applicationDefault(),projectId});
const db=getFirestore();
const app=express();
app.disable('x-powered-by');
app.use((req,res,next)=>{
 const origin=req.get('origin');
 if(origin==='https://jeffer91.github.io'){
 res.set('Access-Control-Allow-Origin',origin);
 res.set('Vary','Origin');
 res.set('Access-Control-Allow-Headers','Content-Type, Authorization');
 res.set('Access-Control-Allow-Methods','GET, POST, OPTIONS');
 if(req.method==='OPTIONS')return res.sendStatus(204);
 }
 next();
});
app.use(express.json({limit:'1mb'}));
app.use((req,res,next)=>{res.set('Cache-Control','no-store');next()});
function admin(req,res,next){
 const token=req.get('authorization')||'';
 const digest=s=>createHash('sha256').update(s).digest();
 if(!timingSafeEqual(digest(token),digest('Bearer '+secret))) return res.status(401).json({error:'No autorizado'});
 next();
}
app.get('/health',(_req,res)=>res.json({status:'ok'}));
app.get('/admin/conexion',admin,async(_req,res)=>{
 try{await db.collection('estutit_encuesta_perfiles').limit(1).get();res.json({firebase:'conectado'});}
 catch{res.status(503).json({error:'Firestore no disponible'});}
});
app.post('/admin/importar',admin,async(req,res)=>{
 const filas=req.body?.registros;
 if(!Array.isArray(filas)||!filas.length||filas.length>200)return res.status(400).json({error:'Enviar entre 1 y 200 registros'});
 const vistos=new Set(), registros=[];
 for(const [i,f] of filas.entries()){
  if(!f||typeof f!=='object')return res.status(400).json({error:'Registro inválido',fila:i+1});
  const campos=['cedula','nombres','apellidos','carrera','periodo','sede'];
  const x=Object.fromEntries(campos.map(k=>[k,typeof f[k]==='string'?f[k].trim():'']));
  if(!/^\d{10}$/.test(x.cedula)||vistos.has(x.cedula)||!x.nombres||!x.apellidos||!x.carrera||Object.values(x).some(v=>v.length>250))return res.status(400).json({error:'Registro inválido o duplicado',fila:i+1});
  vistos.add(x.cedula);registros.push(x);
 }
 try{
  const batch=db.batch();
  for(const x of registros)batch.set(db.collection('estutit_encuesta_perfiles').doc(x.cedula),x,{merge:true});
  await batch.commit();res.json({guardados:registros.length});
 }catch{res.status(503).json({error:'No se pudo guardar el lote'});}
});
// Identificación con código individual de alta entropía, emitido por administración.
app.post('/identificar',async(req,res)=>{
 const {cedula,codigo}=req.body||{};
 const rechazo=()=>res.status(401).json({error:'Credenciales inválidas'});
 if(typeof cedula!=='string'||!/^\d{10}$/.test(cedula)||typeof codigo!=='string'||!/^[a-f0-9]{48}$/.test(codigo))return rechazo();
 try{
 const doc=await db.collection('estutit_encuesta_perfiles').doc(cedula).get();
 const p=doc.data();
 const hash=createHash('sha256').update(codigo).digest('hex');
 if(!p||typeof p.codigoHash!=='string'||!/^[a-f0-9]{64}$/.test(p.codigoHash)||!timingSafeEqual(Buffer.from(hash,'hex'),Buffer.from(p.codigoHash,'hex')))return rechazo();
 const token=randomBytes(32).toString('hex');
 await db.collection('estutit_encuesta_sesiones').doc(createHash('sha256').update(token).digest('hex')).set({cedula,expira:Date.now()+1800000});
 res.json({nombres:p.nombres,apellidos:p.apellidos,carrera:p.carrera,token});
 }catch{res.status(503).json({error:'Servicio no disponible'});}
});
app.post('/admin/codigo',admin,async(req,res)=>{
 const cedula=req.body?.cedula;
 if(typeof cedula!=='string'||!/^\d{10}$/.test(cedula))return res.status(400).json({error:'Cédula inválida'});
 try{
 const codigo=randomBytes(24).toString('hex');
 await db.collection('estutit_encuesta_perfiles').doc(cedula).update({codigoHash:createHash('sha256').update(codigo).digest('hex')});
 res.json({codigo});
 }catch{res.status(503).json({error:'No se pudo emitir el código'});}
});
app.post('/respuestas',async(req,res)=>{
 const {token,consentimiento,graduado,satisfaccion,recomendacion,modalidad,motivos,mejoras,intencion,estado,fechaEspera}=req.body||{};
 const modalidades=['Examen complexivo','Proyecto experimental','Artículo académico','Ensayo académico','Trabajo de Integración Curricular','Sin seleccionar'];
 if(typeof token!=='string'||!/^[a-f0-9]{64}$/.test(token))return res.status(401).json({error:'Sesión inválida'});
 if(consentimiento!==true||typeof graduado!=='boolean'||!Number.isInteger(satisfaccion)||satisfaccion<1||satisfaccion>5||!Number.isInteger(recomendacion)||recomendacion<0||recomendacion>10||(!graduado&&!modalidades.includes(modalidad))||typeof mejoras!=='string'||mejoras.length>2000||(!graduado&&(!Array.isArray(motivos)||motivos.length>20||motivos.some(x=>typeof x!=='string'||x.length>200)||typeof intencion!=='boolean')))return res.status(400).json({error:'Respuestas inválidas'});
 const sesion=db.collection('estutit_encuesta_sesiones').doc(createHash('sha256').update(token).digest('hex'));
 try{
 const resultado=await db.runTransaction(async tx=>{
 const snap=await tx.get(sesion),s=snap.data();
 if(!s||s.expira<=Date.now())return false;
 const ref=db.collection('estutit_encuestas').doc(s.cedula);
 tx.set(ref,{cedula:s.cedula,consentimiento:true,graduado,satisfaccion,recomendacion,modalidad:graduado?null:modalidad,motivos:graduado?[]:motivos,mejoras,estado:typeof estado==='string'?estado.slice(0,150):null,fechaEspera:typeof fechaEspera==='string'&&/^\\d{4}-\\d{2}-\\d{2}$/.test(fechaEspera)?fechaEspera:null,intencion:graduado?null:intencion,fecha:new Date().toISOString()});
 tx.delete(sesion);
 return true;
 });
 if(!resultado)return res.status(401).json({error:'Sesión inválida o vencida'});
 res.json({guardado:true});
 }catch{res.status(503).json({error:'No se pudo guardar la encuesta'});}
});
app.get('/admin/resultados',admin,async(req,res)=>{
 try{
 const snap=await db.collection('estutit_encuestas').orderBy('fecha','desc').limit(200).get();
 res.json({resultados:snap.docs.map(d=>d.data())});
 }catch{res.status(503).json({error:'No se pudieron consultar resultados'});}
});
app.use((_req,res)=>res.status(404).json({error:'Ruta no disponible'}));
app.use((err,req,res,next)=>res.status(400).json({error:'Solicitud inválida'}));
app.listen(Number(process.env.PORT||8080),'0.0.0.0');
