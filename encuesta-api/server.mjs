import express from 'express';
import {initializeApp, applicationDefault} from 'firebase-admin/app';
import {getFirestore} from 'firebase-admin/firestore';
import {timingSafeEqual,createHash} from 'node:crypto';
const projectId='japon-49890';
const secret=process.env.ENCUESTA_ADMIN_TOKEN;
if(!secret || secret.length<32) throw new Error('Configurar ENCUESTA_ADMIN_TOKEN privado de al menos 32 caracteres');
initializeApp({credential:applicationDefault(),projectId});
const db=getFirestore();
const app=express();
app.disable('x-powered-by');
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
app.use((_req,res)=>res.status(404).json({error:'Ruta no disponible'}));
app.use((err,req,res,next)=>res.status(400).json({error:'Solicitud inválida'}));
app.listen(Number(process.env.PORT||8080),'0.0.0.0');
