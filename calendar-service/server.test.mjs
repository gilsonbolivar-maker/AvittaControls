import test from 'node:test'
import assert from 'node:assert/strict'
import {randomBytes} from 'node:crypto'
import {createApp,vault} from './server.mjs'
test('agenda principal por sessão, paginação e revogação',async t=>{
 const origin='https://example.org'
 const first=new Date().toISOString(), last=new Date(Date.now()+86400000).toISOString()
 const makeClient=()=>({
  getToken:({code})=>({tokens:{id_token:code,refresh_token:code,scope:'openid https://www.googleapis.com/auth/calendar.events.readonly'}}),
  verifyIdToken:({idToken})=>({getPayload:()=>({sub:idToken})}),
  setCredentials(c){this.name=c.refresh_token},
  revokeToken(){},
  request({params}){return {data:params.pageToken?{items:[{id:'same',summary:this.name,start:{dateTime:first},end:{dateTime:last}}]}:{items:[{start:{date:'2026-01-01'}}],nextPageToken:'next'}}}
 })
 const server=createApp({origin,clientId:'test',sessions:vault(':memory:',randomBytes(32)),makeClient}).listen(0,'127.0.0.1')
 t.after(()=>server.close())
 await new Promise(resolve=>server.once('listening',resolve))
 const post=(path,body,session='',site=origin)=>fetch('http://127.0.0.1:'+server.address().port+'/'+path,{method:'POST',headers:{Origin:site,'Content-Type':'application/json','X-AVITTA':'calendar',Authorization:'Bearer '+session},body:JSON.stringify(body)})
 const login=async code=>(await post('connect',{code})).json()
 const a=await login('A'),b=await login('B')
 assert.notEqual(a.owner,b.owner)
 for(const account of [a,b]){
  const result=await (await post('events',{first,last,owner:b.owner},account.session)).json()
  assert.equal(result.owner,account.owner)
  assert.equal(result.ignored,1)
  assert.equal(result.items[0].title,account===a?'A':'B')
 }
 assert.equal((await post('events',{first,last},a.session,'https://other.example')).status,403)
 assert.equal((await post('disconnect',{},a.session)).status,200)
 assert.equal((await post('events',{first,last},a.session)).status,401)
 assert.equal((await post('events',{first,last},b.session)).status,200)
 assert.equal((await login('A')).owner,a.owner)
})
