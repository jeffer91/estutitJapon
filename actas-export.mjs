import {CRITERIOS,scoresValid,scoreTotal,finalGrade,formatGrade,dateLabel,hourLabel} from './actas-model.mjs';
const enc=new TextEncoder(),bytes=s=>enc.encode(s);
function join(parts){let length=parts.reduce((n,p)=>n+p.length,0),out=new Uint8Array(length),pos=0;for(const p of parts){out.set(p,pos);pos+=p.length}return out}
export function pdfOfJpeg(jpeg,w,h){
 const head=bytes('%PDF-1.4\n'),objects=[bytes('<< /Type /Catalog /Pages 2 0 R >>'),bytes('<< /Type /Pages /Kids [3 0 R] /Count 1 >>'),bytes('<< /Type /Page /Parent 2 0 R /MediaBox [0 0 595.28 841.89] /Resources << /XObject << /Im0 4 0 R >> >> /Contents 5 0 R >>'),join([bytes('<< /Type /XObject /Subtype /Image /Width '+w+' /Height '+h+' /ColorSpace /DeviceRGB /BitsPerComponent 8 /Filter /DCTDecode /Length '+jpeg.length+' >>\nstream\n'),jpeg,bytes('\nendstream')])];
 const stream=bytes('q\n595.28 0 0 841.89 0 0 cm\n/Im0 Do\nQ\n');objects.push(join([bytes('<< /Length '+stream.length+' >>\nstream\n'),stream,bytes('endstream')]));
 let offset=head.length;const lookup=[0],parts=[head];
 for(let i=0;i<objects.length;i++){const obj=join([bytes((i+1)+' 0 obj\n'),objects[i],bytes('\nendobj\n')]);lookup.push(offset);parts.push(obj);offset+=obj.length}
 parts.push(bytes('xref\n0 '+lookup.length+'\n0000000000 65535 f \n'+lookup.slice(1).map(n=>String(n).padStart(10,'0')+' 00000 n \n').join('')+'trailer\n<< /Size '+lookup.length+' /Root 1 0 R >>\nstartxref\n'+offset+'\n%%EOF\n'));
 return join(parts)
}
const CRC=Uint32Array.from({length:256},(_,n)=>{for(let i=0;i<8;i++)n=n&1?0xedb88320^(n>>>1):n>>>1;return n>>>0});
function crc32(data){let crc=0xffffffff;for(const b of data)crc=(crc>>>8)^CRC[(crc^b)&255];return (crc^0xffffffff)>>>0}
function buffer(len){const data=new Uint8Array(len),view=new DataView(data.buffer);return {data,u16:(o,v)=>view.setUint16(o,v,true),u32:(o,v)=>view.setUint32(o,v,true)}}
export function zipFiles(entries){
 if(entries.length>65535)throw Error('Demasiados archivos para un ZIP.');
 const local=[],central=[];let pos=0,total=0;
 for(const {name,data} of entries){const n=bytes(name),crc=crc32(data),a=buffer(30),b=buffer(46);
  a.u32(0,0x04034b50);a.u16(4,20);a.u16(6,0x800);a.u32(14,crc);a.u32(18,data.length);a.u32(22,data.length);a.u16(26,n.length);
  b.u32(0,0x02014b50);b.u16(4,20);b.u16(6,20);b.u16(8,0x800);b.u32(16,crc);b.u32(20,data.length);b.u32(24,data.length);b.u16(28,n.length);b.u32(42,pos);
  local.push(a.data,n,data);central.push(b.data,n);pos+=a.data.length+n.length+data.length;total+=b.data.length+n.length;
  if(pos+total>0xffffffff)throw Error('El ZIP supera el límite de tamaño.');
 }
 const end=buffer(22);end.u32(0,0x06054b50);end.u16(8,entries.length);end.u16(10,entries.length);end.u32(12,total);end.u32(16,pos);return join([...local,...central,end.data])
}
async function loadLogo(){const img=new Image();img.src=new URL('./logo.svg',import.meta.url).href;await img.decode();return img}
function canvasActa(a,slots,logo){
 // 180 DPI. Same A4 composition, institutional mark and wording as the on-screen acta.
 const canvas=document.createElement('canvas');canvas.width=1488;canvas.height=2105;const c=canvas.getContext('2d');if(!c)throw Error('No se pudo preparar el PDF.');
 c.scale(canvas.width/210,canvas.height/297);c.fillStyle='#fff';c.fillRect(0,0,210,297);c.textBaseline='middle';c.lineWidth=.24;
 const rect=(x,y,w,h,fill=null)=>{if(fill){c.fillStyle=fill;c.fillRect(x,y,w,h)}c.strokeStyle='#777';c.strokeRect(x,y,w,h)};
 const line=(x,y,x2,y2,color='#777',w=.24)=>{c.strokeStyle=color;c.lineWidth=w;c.beginPath();c.moveTo(x,y);c.lineTo(x2,y2);c.stroke();c.lineWidth=.24};
 function text(value,x,y,size=3.4,bold=false,align='left',color='#222'){c.font=(bold?'bold ':'')+size+'px Arial';c.textAlign=align;c.fillStyle=color;c.fillText(String(value),x,y)}
 function wrap(value,width,size,bold=false){c.font=(bold?'bold ':'')+size+'px Arial';let lines=[],t='';for(const w of String(value).split(/\s+/)){if(t&&c.measureText(t+' '+w).width>width){lines.push(t);t=w}else t+=(t?' ':'')+w}if(t)lines.push(t);return lines}
 function paragraph(value,x,y,width,size=3.4,bold=false,align='left',maxLines=3){let list=wrap(value,width,size,bold);while(list.length>maxLines&&size>2.2){size-=.15;list=wrap(value,width,size,bold)}for(const [i,l] of list.entries())text(l,x,y+(i-(list.length-1)/2)*size*1.2,size,bold,align)}
 c.drawImage(logo,126,3,76,20.58);
 line(9,5,134,6.5,'#a9843d',1.1);line(9,8,134,9.5,'#302b34',1.5);
 c.fillStyle='#302b34';c.beginPath();c.moveTo(9,1);c.lineTo(17,6.5);c.lineTo(9,12);c.fill();
 c.save();c.translate(9,204);c.rotate(-Math.PI/2);text('EDUCACIÓN SUPERIOR MÁS QUE UNIVERSIDAD AMOR AL CONOCIMIENTO',0,0,4,true,'left','#cdcdcd');text('EDUCACIÓN SUPERIOR MÁS QUE UNIVERSIDAD AMOR AL CONOCIMIENTO',0,4,4,true,'left','#d8d8d8');c.restore();
 c.save();c.globalAlpha=.15;c.filter='grayscale(1)';c.drawImage(logo,21,6,45,53,62,78,86,99);c.restore();
 const left=32,right=183,w=right-left;
 const career=/^TECNOLOG[ÍI]A\s+SUPERIOR/i.test(a.career)?a.career.toUpperCase():'TECNOLOGÍA SUPERIOR EN '+a.career.toUpperCase();
 paragraph(career,(left+right)/2,26,w-2,4.15,true,'center',2);
 rect(left,33,w,15,'#444');text('ACTA GENERAL DE VALIDACIÓN DEL COMPONENTE',(left+right)/2,37.6,3.65,true,'center','#fff');text('PRÁCTICO DEL EXAMEN COMPLEXIVO',(left+right)/2,43.2,3.65,true,'center','#fff');
 rect(left,53,w,14);line(left+53,53,left+53,67);text('NOMBRE DE LA',left+2,57,3.3,true);text('ESTUDIANTE:',left+2,61.4,3.3,true);paragraph(a.student.toUpperCase(),left+53+(w-53)/2,60,w-57,3.6,false,'center',3);
 rect(left,72,w,10);line(left+38,72,left+38,82);text('TEMA DEL CASO:',left+2,76.9,3.4,true);paragraph(a.topic,left+40,77,w-42,3.4,false,'left',2);
 rect(left,87,w,6.5);line(left+71,87,left+71,93.5);text('FECHA: '+dateLabel(a.day),left+2,90.2,3.3);text('HORA: '+hourLabel(a.start)+' a '+hourLabel(a.end),left+73,90.2,3.3);
 let y=98;for(const [i,[label,max]] of CRITERIOS.entries()){const ls=wrap(label,112,3.25,true);text((i+1)+'.',left+5,y,3.25,true);ls.forEach((l,j)=>text(l,left+12,y+j*4.2,3.25,true));text('('+max+(max===1?' punto)':' puntos)'),left+119,y,3.25,true);y+=Math.max(1,ls.length)*4.65}
 y=Math.max(y+12,137);text('TRIBUNAL DE EVALUACIÓN:',left,y,3.5,true);y+=6;const c1=left+40,c2=left+87;text('NOTA',(c1+c2)/2,y,3.5,true,'center');text('FIRMA',(c2+right)/2,y,3.5,true,'center');y+=3;
 for(let i=0;i<3;i++){const h=i===0?13:15;rect(left,y,w,h);line(c1,y,c1,y+h);line(c2,y,c2,y+h);paragraph(a.tribunal[i].name.toUpperCase(),left+2,y+h/2,36,3.15,false,'left',3);if(slots[i]&&scoresValid(slots[i].scores))text(formatGrade(scoreTotal(slots[i].scores)),(c1+c2)/2,y+h/2,4.5,true,'center');y+=h}
 rect(left,y,w,13);rect(left,y,40,13,'#444');line(c2,y,c2,y+13);text('CALIFICACIÓN',left+2,y+4.2,3.4,false,'left','#fff');text('FINAL',left+2,y+8.7,3.4,false,'left','#fff');text(formatGrade(finalGrade(slots)),(c1+c2)/2,y+6.5,4.5,true,'center');
 c.drawImage(logo,21,6,45,53,12,264,14,17);
 const locations=[['SEDE MATRIZ QUITO','Pomasqui - Barrio Marieta de Veintimilla','022 356 368'],['CAMPUS QUITO SUR','La Magdalena, frente al colegio Paulo Sexto','022 103 555'],['SEDE SANTO DOMINGO','Calle Cuenca y Galápagos esquina','022 754 009'],['CAMPUS VÍA CHONE SANTO DOMINGO','Vía a Chone Km 2 1/2','022 754 009']];
 locations.forEach(([s,t,p],i)=>{const yy=266+i*3.8;text('● '+s,29,yy,2.35,true);c.font='bold 2.35px Arial';const xx=31+c.measureText('● '+s).width;text(t+'  '+p,xx,yy,2.35)});
 c.fillStyle='#b49246';c.beginPath();c.moveTo(203,253);c.lineTo(203,286);c.lineTo(188,286);c.lineTo(178,273.5);c.closePath();c.fill();c.fillStyle='#302b34';c.beginPath();c.moveTo(203,276);c.lineTo(203,286);c.lineTo(193,286);c.closePath();c.fill();
 return canvas
}
async function createPDF(a,slots,logo){const c=canvasActa(a,slots,logo);const blob=await new Promise(resolve=>c.toBlob(resolve,'image/jpeg',.94));if(!blob)throw Error('No se pudo generar la imagen del acta.');return pdfOfJpeg(new Uint8Array(await blob.arrayBuffer()),c.width,c.height)}
function save(data,name,type){const url=URL.createObjectURL(new Blob([data],{type})),a=document.createElement('a');a.href=url;a.download=name;document.body.append(a);a.click();a.remove();setTimeout(()=>URL.revokeObjectURL(url),30000)}
function fileName(a){return 'Acta_'+a.id+'.pdf'}
export async function downloadActa(a,slots){const logo=await loadLogo();save(await createPDF(a,slots,logo),fileName(a),'application/pdf')}
export async function downloadActasZip(items){if(!items.length)throw Error('No hay actas completas para descargar.');if(items.length>500)throw Error('Descarga un máximo de 500 actas por ZIP.');const logo=await loadLogo(),entries=[];for(const {a,slots} of items)entries.push({name:fileName(a),data:await createPDF(a,slots,logo)});save(zipFiles(entries),'Actas_complexivo.zip','application/zip')}
