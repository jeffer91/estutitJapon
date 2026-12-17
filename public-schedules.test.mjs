import {test} from 'node:test';
import assert from 'node:assert/strict';
import {buildPublicSchedule,decodePublicSchedule,filterPublicSchedules,scheduleOptions} from './public-schedules.mjs';
const meta=['Carrera de prueba','2026-2','En línea','Ensayo','Sede de prueba'];
const data=buildPublicSchedule(meta,[['Defensa', '2026-12-25','2026-12-25','Observación privada omitida'],['Revisión','2026-12-20','2026-12-22','']]);
test('Exportación pública excluye observaciones y ordena actividades',()=>{assert.equal(data.actividades[0].observaciones,undefined);assert.equal(decodePublicSchedule('1',data).activities[0][0],'Revisión');});
test('No se muestran borradores, campos ajenos, fechas inválidas ni duplicados',()=>{assert.equal(decodePublicSchedule('1',{...data,publicado:false}),null);assert.equal(decodePublicSchedule('1',{...data,cedula:'test'}),null);assert.equal(decodePublicSchedule('1',{...data,actividades:[{actividad:'A',inicio:'2026-02-30',fin:'2026-03-01'}]}),null);assert.equal(decodePublicSchedule('1',{...data,actividades:[data.actividades[0],data.actividades[0]]}),null);});
test('Filtro por carrera, periodo, modalidades y sede',()=>{const a=decodePublicSchedule('1',data),b=decodePublicSchedule('2',{...data,sede:'Otra sede'});assert.deepEqual(filterPublicSchedules([a,b],[meta[0],meta[1],meta[2],meta[3],meta[4]]).map(x=>x.id),['1']);assert.equal(filterPublicSchedules([a,b],['','','','','']).length,2);assert.equal(scheduleOptions([a,b],4).length,2);});
