import {test} from 'node:test';
import assert from 'node:assert/strict';
import {importAgenda} from './agenda';
const fixture="BEGIN:VCALENDAR\r\nBEGIN:VEVENT\r\nUID:a\r\nSUMMARY:Leitura\r\nDTSTART:20261220T123000\r\nRRULE:FREQ=WEEKLY;BYDAY=SU;COUNT=3\r\nEXDATE:20261227T123000\r\nEND:VEVENT\r\nEND:VCALENDAR";
test('Importa em lote, respeita exceções e ignora a reimportação',()=>{
 const {added}=importAgenda(fixture,[],'2026-12-20');
 assert.deepEqual(added.map(a=>a.date),['2026-12-20','2027-01-03']);
 assert.equal(importAgenda(fixture,added,'2026-12-20').added.length,0)
});
test('Sinaliza frequência incompatível e rejeita arquivo inválido',()=>{
 assert.equal(importAgenda(fixture.replace('WEEKLY','MONTHLY'),[],'2026-12-20').unsupported,1)
 assert.throws(()=>importAgenda('texto',[]))
})
