import test from 'node:test'
import assert from 'node:assert/strict'
import {calendarPeriod,mergeGoogleAgenda,visibleFor} from './googleAgenda'
test('troca de conta, repetição, alteração, cancelamento e comprovante',()=>{
 const p=calendarPeriod(),start=Date.parse(p.first)+3600000
 const a={id:'1',title:'A',start,end:start+60000},b={...a,title:'B'}
 const one=mergeGoogleAgenda([], [a,a],p,'a')
 assert.equal(one.added,1)
 const two=mergeGoogleAgenda(one.activities,[b],p,'b')
 assert.equal(visibleFor(two.activities).length,0)
 assert.deepEqual(visibleFor(two.activities,'a'),one.activities)
 assert.equal(visibleFor(two.activities,'b')[0].title,'B')
 const changed=mergeGoogleAgenda(two.activities,[{...a,title:'novo'}],p,'a')
 assert.equal(changed.updated,1)
 const cancelled=mergeGoogleAgenda(changed.activities,[],p,'b')
 assert.equal(cancelled.cancelled,1)
 assert.equal(visibleFor(cancelled.activities,'a')[0].googleCancelled,false)
 const done={...one.activities[0],status:'cumprida' as const,proofId:'foto'}
 assert.deepEqual(mergeGoogleAgenda([done],[],p,'a').activities,[done])
 const local={...done,googleOwner:undefined,googleId:undefined}
 assert.equal(mergeGoogleAgenda([local],[a],p,'a').added,0)
})
