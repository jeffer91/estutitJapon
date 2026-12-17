import test from 'node:test';
import assert from 'node:assert/strict';
import {HEADERS,CRITERIOS,readActas,scoresValid,scoreTotal,finalGrade,dateLabel,hourLabel} from './actas-model.mjs';
const r=['0012345678','Estudiante de prueba','Contabilidad','# 9','2025-12-18','09:30','10:00','Docente A','a@example.invalid','Docente B','b@example.invalid','Docente C','c@example.invalid'];
const fake={utils:{decode_range:()=>({e:{r:2,c:12}}),sheet_to_json:s=>s.data},SSF:{parse_date_code:()=>({y:2025,m:12,d:18})}};
const workbook=(...data)=>({Sheets:{Actas:{'!ref':'A1:M3',data:[HEADERS,...data]}}});
test('cinco criterios suman diez, conserva cero, promedio solo con tres evaluaciones',()=>{
 assert.equal(CRITERIOS.reduce((s,c)=>s+c[1],0),10);assert.equal(scoreTotal([3,2,2,2,1]),10);
 assert.equal(scoreTotal([0,0,0,0,0]),0);assert.equal(finalGrade([{scores:[3,2,2,2,1]},null,null]),null);
 assert.equal(finalGrade([{scores:[3,2,2,2,1]},{scores:[3,2,2,2,0]},{scores:[0,0,0,0,0]}]),6.33);
 assert.equal(scoresValid([3.01,2,2,2,1]),false);assert.equal(scoresValid([3,2,2,2,NaN]),false);
});
test('importa matriz, conserva identificación, prepara tribunal con correo y número de caso',()=>{
 const [a]=readActas(fake,workbook(r));assert.equal(a.cedula,'0012345678');assert.equal(a.id,'0012345678_2025-12-18_0930');assert.equal(a.tribunal.length,3);
 const numeric=[...r];numeric[0]=12345678;numeric[4]=46009;numeric[5]=9.5/24;numeric[6]=10/24;assert.equal(readActas(fake,workbook(numeric))[0].id,a.id);
 assert.match(dateLabel(a.day),/18 de diciembre del 2025/);assert.equal(hourLabel(a.start),'09:30 a.m.');
});
test('rechaza duplicados, correo repetido, fecha inválida, campos vacíos y horarios invertidos',()=>{
 assert.throws(()=>readActas(fake,workbook(r,r)),/duplicada/);
 for(const [i,v] of [[12,'a@example.invalid'],[4,'2025-02-30'],[3,''],[6,'09:00'],[0,'123']]){const bad=[...r];bad[i]=v;assert.throws(()=>readActas(fake,workbook(bad)))}
});
import {pdfOfJpeg,zipFiles} from './actas-export.mjs';
test('PDF y ZIP se serializan localmente con encabezados válidos',()=>{
 const pdf=pdfOfJpeg(Uint8Array.of(0xff,0xd8,0xff,0xd9),10,10);
 assert.match(new TextDecoder().decode(pdf),/^%PDF-1.4/);
 assert.match(new TextDecoder().decode(pdf),/\/MediaBox \[0 0 595.28 841.89\]/);
 const archive=zipFiles([{name:'Acta_prueba.pdf',data:pdf}]);const view=new DataView(archive.buffer);
 assert.equal(view.getUint32(0,true),0x04034b50);assert.equal(view.getUint32(archive.length-22,true),0x06054b50);
});
