import {useEffect,useState} from 'react'
import {readPhoto} from '../utils/proof'

export type Profile={name:string;phone:string;email:string;started:number}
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
