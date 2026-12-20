import express from 'express'
import {rateLimit} from 'express-rate-limit'
import {OAuth2Client} from 'google-auth-library'
import {DatabaseSync} from 'node:sqlite'
import {createHash, randomBytes,createCipheriv,createDecipheriv} from 'node:crypto'
import {pathToFileURL} from 'node:url'

const scope='https://www.googleapis.com/auth/calendar.events.readonly'
const hash=s=>createHash('sha256').update(s).digest('hex')
const lifetime=90*86400000

export function vault(file,key){
  if(key.length!==32) throw Error('Chave de proteção indisponível')
  const db=new DatabaseSync(file)
  db.exec('CREATE TABLE IF NOT EXISTS sessions (id TEXT PRIMARY KEY, sealed BLOB, expires INTEGER)')
  const remove=id=>db.prepare('DELETE FROM sessions WHERE id=?').run(hash(id))
  const purge=()=>db.prepare('DELETE FROM sessions WHERE expires<=?').run(Date.now())
  purge()
  return {
    save(token){
      purge()
      const sid=randomBytes(32).toString('hex'),iv=randomBytes(12)
      const c=createCipheriv('aes-256-gcm',key,iv)
      c.setAAD(Buffer.from(hash(sid)))
      const data=Buffer.concat([iv,c.update(token,'utf8'),c.final(),c.getAuthTag()])
      db.prepare('INSERT INTO sessions VALUES(?,?,?)').run(hash(sid),data,Date.now()+lifetime)
      return sid
    },
    read(id){
      const row=db.prepare('SELECT sealed FROM sessions WHERE id=? AND expires>?').get(hash(id),Date.now())
      if(!row) return null
      const b=Buffer.from(row.sealed)
      const d=createDecipheriv('aes-256-gcm',key,b.subarray(0,12))
      d.setAAD(Buffer.from(hash(id)))
      d.setAuthTag(b.subarray(-16))
      return Buffer.concat([d.update(b.subarray(12,-16)),d.final()]).toString()
    },remove,purge
  }
}

export async function listEvents(client,first,last){
  const items=[]
  let pageToken,ignored=0
  const seen=new Set()
  do{
    const params={timeMin:first,timeMax:last,singleEvents:true,showDeleted:false,
      maxResults:1000,fields:'nextPageToken,items(id,iCalUID,summary,status,start,end)',pageToken}
    const {data}=await client.request({url:'https://www.googleapis.com/calendar/v3/calendars/primary/events',params,timeout:20000})
    if(!Array.isArray(data.items))throw Error('Resposta incompleta')
    for(const event of data.items){
      if(event.status==='cancelled')continue
      const start=Date.parse(event.start?.dateTime),end=Date.parse(event.end?.dateTime)
      if(!event.id||!Number.isFinite(start)||!(end>start)){ignored++;continue}
      if(start<Date.parse(first)||start>=Date.parse(last))continue
      items.push({id:event.id,uid:event.iCalUID,title:(event.summary||'Compromisso').slice(0,200),start,end})
    }
    pageToken=data.nextPageToken
    if(items.length>3000||seen.size>=20||seen.has(pageToken))throw Error('Agenda muito grande')
    seen.add(pageToken)
  }while(pageToken)
  return {items,ignored}
}

export function createApp({origin,clientId,sessions,makeClient}){
  const app=express()
  app.disable('x-powered-by')
  app.use((req,res,next)=>{
    res.set('Cache-Control','no-store')
    if(req.get('Origin')!==origin)return res.sendStatus(403)
    res.set({'Access-Control-Allow-Origin':origin,'Access-Control-Allow-Headers':'Content-Type, Authorization, X-AVITTA','Access-Control-Allow-Methods':'POST, OPTIONS','Vary':'Origin'})
    if(req.method==='OPTIONS')return res.sendStatus(204)
    if(req.get('X-AVITTA')!=='calendar'||!req.is('application/json'))return res.sendStatus(403)
    next()
  })
  app.use(rateLimit({windowMs:60000,limit:180}),express.json({limit:'8kb'}))
  app.post('/config',(_,res)=>res.json({clientId}))
  app.post('/connect',async(req,res)=>{
    if(typeof req.body.code!=='string'||!req.body.code)return res.sendStatus(400)
    const client=makeClient()
    const {tokens}=await client.getToken({code:req.body.code,redirect_uri:origin})
    if(!tokens.refresh_token || !tokens.scope?.split(' ').includes(scope))return res.status(403).json({error:'consent'})
    if(!tokens.id_token)return res.sendStatus(403)
    const ticket=await client.verifyIdToken({idToken:tokens.id_token,audience:clientId})
    const sub=ticket.getPayload()?.sub
    if(!sub)return res.sendStatus(403)
    const owner=hash('avitta-google:'+sub)
    res.json({owner,session:sessions.save(JSON.stringify({owner,refresh:tokens.refresh_token}))})
  })
  app.post(['/events','/disconnect'],async(req,res)=>{
    const id=/^Bearer ([a-f0-9]{64})$/.exec(req.get('Authorization')||'')?.[1]
    const raw=id&&sessions.read(id)
    if(!raw)return res.sendStatus(401)
    const {refresh,owner}=JSON.parse(raw)
    const client=makeClient()
    client.setCredentials({refresh_token:refresh})
    if(req.path==='/disconnect'){
      sessions.remove(id)
      let revoked=true
      try{await client.revokeToken(refresh)}catch{revoked=false}
      return res.json({revoked})
    }
    const {first,last}=req.body
    const start=Date.parse(first),end=Date.parse(last)
    if(!(Math.abs(start-Date.now())<2*86400000 && end>start && end-start<=91*86400000))return res.sendStatus(400)
    try{res.json({...await listEvents(client,first,last),owner})}
    catch(e){
      if(e.response?.data?.error==='invalid_grant'||e.response?.status===401){sessions.remove(id);return res.sendStatus(401)}
      throw e
    }
  })
  app.use((_err,_req,res,_next)=>res.status(502).json({error:'unavailable'}))
  return app
}
if(process.argv[1]&&import.meta.url===pathToFileURL(process.argv[1]).href){
  process.umask(0o077)
  const {AVITTA_ORIGIN:origin,GOOGLE_CLIENT_ID:clientId,GOOGLE_CLIENT_SECRET:secret,AVITTA_KEY:key,AVITTA_DB:file}=process.env
  if(!origin||!clientId||!secret||!key||!file||new URL(origin).origin!==origin||!origin.startsWith('https://'))throw Error('Configuração incompleta')
  const sessions=vault(file,Buffer.from(key,'base64'))
  setInterval(sessions.purge,3600000).unref()
  createApp({origin,clientId,sessions,makeClient:()=>new OAuth2Client(clientId,secret,origin)}).listen(18943,'127.0.0.1')
}
