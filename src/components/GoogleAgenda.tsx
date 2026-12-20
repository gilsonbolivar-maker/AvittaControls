import {useEffect,useRef,useState} from 'react'
import {calendarPeriod,mergeGoogleAgenda,type GoogleEvent} from '../utils/googleAgenda'
import type {AppData} from '../types/avitta'
import {saveAvittaData} from '../utils/avittaStorage'

const base=(import.meta.env.VITE_CALENDAR_API||'').replace(/\/$/,'')
const key='avitta-google-session'
const scope='openid https://www.googleapis.com/auth/calendar.events.readonly'
type Account={owner:string;session:string;last?:number}
type Popup={requestCode:()=>void}
type OAuth={initCodeClient:(options:Record<string,unknown>)=>Popup}
const oauth=()=> (window as Window & {google?:{accounts?:{oauth2?:OAuth}}}).google?.accounts?.oauth2
let loading:Promise<void>|null=null
function loadGoogle(){
 if(oauth())return Promise.resolve()
 if(!loading)loading=new Promise<void>((resolve,reject)=>{
  const s=document.createElement('script')
  s.src='https://accounts.google.com/gsi/client';s.async=true
  s.onload=()=>resolve();s.onerror=()=>{loading=null;reject(Error())}
  document.head.append(s)
 })
 return loading
}
async function api(path:string,body:object={},session?:string){
 const controller=new AbortController(),timer=setTimeout(()=>controller.abort(),45000)
 try{
  const response=await fetch(base+'/'+path,{method:'POST',cache:'no-store',credentials:'omit',signal:controller.signal,
    headers:{'Content-Type':'application/json','X-AVITTA':'calendar',...(session?{Authorization:'Bearer '+session}:{})},body:JSON.stringify(body)})
  if(!response.ok)throw Error(String(response.status))
  return await response.json()
 }finally{clearTimeout(timer)}
}
function stored():Account|null{
 try{return JSON.parse(localStorage.getItem(key)||'null')}catch{return null}
}

export function activeOwner(){return stored()?.owner}
export function GoogleAgenda({onOwner,data,save,active,online,settings,hidden}:{onOwner:(owner?:string)=>void;data:AppData;save:(a:AppData)=>void;active:boolean;online:boolean;settings:boolean;hidden:boolean}){
 const [account,setAccount]=useState(stored),[busy,setBusy]=useState(false),[message,notify]=useState('')
 const [show,setShow]=useState(false),[ready,setReady]=useState(false)
 const popup=useRef<Popup|null>(null),lock=useRef(false)
 const latest=useRef({data,active,save,online})
 latest.current={data,active,save,online}
 function remember(a:Account|null){
   if(a)localStorage.setItem(key,JSON.stringify(a));else localStorage.removeItem(key)
   setAccount(a);onOwner(a?.owner)
 }
 async function sync(a:Account,manual=false){
   if(lock.current||!latest.current.active||!latest.current.online||document.hidden)return
   if(!manual&&a.last&&Date.now()-a.last<15*60000)return
   lock.current=true;setBusy(true)
   try{
    const period=calendarPeriod()
    const result:{owner:string;items:GoogleEvent[],ignored:number}=await api('events',period,a.session)
    if(!latest.current.active||!latest.current.online||stored()?.session!==a.session)return
    if(!Array.isArray(result.items))throw Error()
    const current=latest.current.data
    if(result.owner!==a.owner)throw Error()
    const merged=mergeGoogleAgenda(current.activities,result.items,period,a.owner)
    const next={...current,activities:merged.activities}
    if(!saveAvittaData(next)){notify('Espaço insuficiente. A agenda anterior foi mantida.');return}
    latest.current.save(next)
    remember({...a,last:Date.now()})
    notify(merged.added+' novos · '+merged.updated+' atualizados · '+merged.cancelled+' retirados da lista'+(result.ignored?' · '+result.ignored+' sem horário':''))
   }catch(e){
    if((e as Error).message==='401'){remember(null);notify('Autorização expirada. Conecte novamente.')}
    else notify('Não foi possível atualizar agora. Sua agenda continua disponível.')
   }finally{lock.current=false;setBusy(false)}
 }
 async function connect(code:string){
   if(lock.current)return
   lock.current=true;setBusy(true)
   try{
     const {session,owner}=await api('connect',{code})
     if(!session||!owner)throw Error()
     remember({session,owner});setShow(false);notify('Agenda conectada.')
   }catch{notify('Não foi possível conectar. Confira a permissão de leitura no Google.')}
   finally{lock.current=false;setBusy(false)}
 }
 useEffect(()=>{
   if(!show||!base||account||!online)return
   let current=true
   setReady(false)
   Promise.all([api('config'),loadGoogle()]).then(([config])=>{
     if(!current)return
     popup.current=oauth()!.initCodeClient({client_id:config.clientId,scope,ux_mode:'popup',select_account:true,include_granted_scopes:false,
       callback:(r:{code?:string})=>{if(current&&r.code)void connect(r.code);else if(current)notify('Acesso não autorizado.')},
       error_callback:()=>notify('A janela foi fechada ou bloqueada. Toque novamente para conectar.')})
     setReady(true)
   }).catch(()=>{if(current)notify('O Google não carregou. Feche e tente de novo.')})
   return ()=>{current=false;popup.current=null}
 },[show,online,account])
 useEffect(()=>{
   if(!base||!account||!active||!online)return
   const run=()=>void sync(account)
   run()
   const timer=window.setInterval(run,60000)
   document.addEventListener('visibilitychange',run)
   return ()=>{clearInterval(timer);document.removeEventListener('visibilitychange',run)}
 },[account,active,online])
 useEffect(()=>{
   const changed=(e:StorageEvent)=>{if((e.key===key||e.key===null)&&stored()?.session!==account?.session)window.location.reload()}
   window.addEventListener('storage',changed)
   return ()=>window.removeEventListener('storage',changed)
 },[account])
 async function disconnect(){
   if(!account||lock.current||!window.confirm('Desconectar a agenda? Os compromissos do Google ficam ocultos neste navegador até você reconectar a mesma conta. As atividades locais continuam visíveis.'))return
   lock.current=true;setBusy(true)
   try{
     const {revoked}=await api('disconnect',{},account.session)
     remember(null);notify(revoked?'Agenda desconectada.':'Desconectado. Confira também as permissões na sua conta Google.')
   }catch(e){if((e as Error).message==='401')remember(null);notify('Confira a conexão e as permissões na sua conta Google.')}
   finally{lock.current=false;setBusy(false)}
 }
 if(hidden||!base)return null
 return <section className="card-3d rounded-2xl p-4 mb-5 space-y-2 text-sm">
 {account?<><p className="font-bold">Google Agenda · {online?'Conectada':'Sem conexão'}</p>
 <p>{busy?'Atualizando…':account.last?'Última atualização em '+new Date(account.last).toLocaleString('pt-BR'):'Aguardando primeira atualização'}</p>
 <button disabled={busy||!online} className="underline py-2" onClick={()=>sync(account,true)}>Atualizar agora</button>
 {settings&&<button disabled={busy||!online} className="ml-4 underline py-2" onClick={disconnect}>Desconectar</button>}</>:
 !show?<button disabled={!online} className="action w-full" onClick={()=>{notify('');setShow(true)}}>{online?'Conectar Google Agenda':'Conecte-se à internet para vincular a agenda'}</button>:
 <><p>Importar compromissos com horário da agenda principal pelos próximos 90 dias? O AVITTA terá acesso de leitura. Títulos e horários passam pelo serviço da Pixel Nexo e ficam neste navegador. A autorização fica protegida no servidor. Fotos não são enviadas.</p>
 <p>Atualização a cada 15 minutos com o app aberto, fora do Foco. Você pode desconectar nos Ajustes.</p>
 <button disabled={!ready||busy||!online} className="action" onClick={()=>popup.current?.requestCode()}>Escolher conta Google</button>
 <button className="p-3" disabled={busy} onClick={()=>setShow(false)}>Fechar</button></>}
 {message&&<p role="status">{message}</p>}
 </section>
}
