import {useEffect,useState} from 'react'
import {readPhoto} from '../utils/proof'

export type Payment=''|'pix'|'cartao'|'boleto'
export type Profile={name:string;phone:string;email:string;started:number;payment?:Payment}
export const PAYMENT_LABEL:Record<Payment,string>={'':'Não escolhido',pix:'Pix',cartao:'Cartão de crédito',boleto:'Boleto'}
// Edição dos dados em Ajustes. Tudo fica só neste navegador (localStorage).
// O meio de pagamento é só uma preferência: não há cobrança ligada ainda.
export function ProfileEditor({profile,onSave}:{profile:Profile;onSave:(profile:Profile)=>void}){
 const [editing,setEditing]=useState(false),[error,setError]=useState(''),[saved,setSaved]=useState(false)
 if(!editing)return <div className="space-y-1">
  <h2 className="text-lg font-bold">Seus dados</h2>
  <p className="text-sm break-words">{profile.name} · {profile.phone}</p>
  <p className="text-sm break-words">{profile.email||'Sem e-mail'}</p>
  <p className="text-sm">Pagamento preferido: {PAYMENT_LABEL[profile.payment||'']}</p>
  {saved&&<p role="status" className="text-sm text-accent">Dados salvos.</p>}
  <button type="button" className="action mt-2" onClick={()=>{setEditing(true);setSaved(false)}}>Editar dados</button>
 </div>
 return <form className="space-y-3" onSubmit={e=>{
   e.preventDefault();const d=new FormData(e.currentTarget)
   const next:Profile={...profile,name:String(d.get('name')).trim(),phone:String(d.get('tel')).trim(),email:String(d.get('email')).trim(),payment:String(d.get('payment')) as Payment}
   if(!next.name)return setError('Preencha o nome.')
   if(next.phone.replace(/\D/g,'').length<8)return setError('Confira o telefone com DDD.')
   try{localStorage.setItem('avitta-profile',JSON.stringify(next))}catch{return setError('Não foi possível salvar neste navegador.')}
   onSave(next);setError('');setEditing(false);setSaved(true)
  }}>
  <h2 className="text-lg font-bold">Editar seus dados</h2>
  <label className="block text-sm">Nome<input name="name" required autoComplete="name" defaultValue={profile.name} className="entry"/></label>
  <label className="block text-sm">Telefone com DDD<input name="tel" required type="tel" autoComplete="tel" defaultValue={profile.phone} className="entry"/></label>
  <label className="block text-sm">E-mail<input name="email" required type="email" autoComplete="email" defaultValue={profile.email} className="entry"/></label>
  <label className="block text-sm">Meio de pagamento preferido<select name="payment" defaultValue={profile.payment||''} className="entry">
   {(Object.keys(PAYMENT_LABEL) as Payment[]).map(k=><option key={k} value={k}>{PAYMENT_LABEL[k]}</option>)}
  </select></label>
  <p className="text-sm text-ink-muted">⚠️ O pagamento ainda não está ligado. Aqui você só guarda sua preferência; nenhuma cobrança é feita. Seus dados ficam só neste aparelho.</p>
  {error&&<p role="alert" className="text-sm text-accent">{error}</p>}
  <div className="flex gap-3"><button className="action">Salvar</button><button type="button" className="px-4 text-ink-muted" onClick={()=>{setEditing(false);setError('')}}>Cancelar</button></div>
 </form>
}
export function Registration({onSave}:{onSave:(profile:Profile)=>void}){
 const [error,fail]=useState(false)
 return <main className="min-h-[100dvh] mx-auto max-w-md px-6 py-10 space-y-6">
  <header><img alt="" width="60" height="60" src={import.meta.env.BASE_URL+'icon.svg'}/><h1 className="text-accent text-3xl font-display font-extrabold mt-3">AVITTA</h1><span className="inline-block rounded-full bg-accent-surface px-3 py-1 my-2 text-sm font-semibold text-accent">Versão {__APP_VERSION__}</span><p>Sua decisão. Sua ação.</p><small>Uma criação de Ana Viana</small></header>
  <form className="card-3d rounded-3xl p-5 space-y-4" onSubmit={e=>{
    e.preventDefault();const d=new FormData(e.currentTarget)
    const profile={name:String(d.get('name')).trim(),phone:String(d.get('tel')).trim(),email:String(d.get('email')).trim(),started:Date.now()}
    if(!profile.name||profile.phone.replace(/\D/g,'').length<8){fail(true);return}
    try{localStorage.setItem('avitta-profile',JSON.stringify(profile));onSave(profile)}catch{fail(true)}
  }}>
  <h2 className="text-xl font-bold">Como podemos chamar você?</h2>
  <label className="block">Nome<input name="name" required autoComplete="name" className="entry"/></label>
  <label className="block">Telefone com DDD<input name="tel" required type="tel" autoComplete="tel" className="entry"/></label>
  <label className="block">E-mail<input name="email" required type="email" autoComplete="email" className="entry"/></label>
  <p className="text-sm text-ink-muted">Perfil e fotos ficam neste navegador. Limpar os dados do site apaga seus registros.</p>
  {error&&<p role="alert">Confira o nome, o telefone e a permissão de armazenamento.</p>}
  <button className="action w-full">Começar 2 dias grátis</button>
  <p className="text-xs">Versão de teste, sem cobrança automática.</p>
  </form>
 </main>
}
export function Proof({id}:{id:string}){
 const [url,setUrl]=useState(''),[failed,fail]=useState(false)
 useEffect(()=>()=>{if(url)URL.revokeObjectURL(url)},[url])
 return <div><button className="py-3 text-accent" onClick={async()=>{
   if(url)return setUrl('')
   try{setUrl(URL.createObjectURL(await readPhoto(id)))}catch{fail(true)}
 }}>{url?'Fechar foto':'Ver comprovante'}</button>{failed&&<p>Foto indisponível neste navegador.</p>}{url&&<img alt="Comprovante da atividade" src={url} className="rounded-xl max-h-80"/>}</div>
}
