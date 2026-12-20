import type {Activity} from '../types/avitta'
import {getDateKey,pad2} from './avittaRules'
import {uid} from './avittaStorage'

export type GoogleEvent={id:string;uid?:string;title:string;start:number;end:number}
export function calendarPeriod(now=new Date()){
 const start=new Date(now.getFullYear(),now.getMonth(),now.getDate())
 const end=new Date(start)
 end.setDate(start.getDate()+90)
 return {first:start.toISOString(),last:end.toISOString()}
}

export function visibleFor(activities:Activity[],owner?:string){
 return activities.filter(a=>!a.googleOwner||a.googleOwner===owner)
}

export function mergeGoogleAgenda(activities:Activity[],events:GoogleEvent[],period:ReturnType<typeof calendarPeriod>,owner:string){
 const first=getDateKey(new Date(period.first)), last=getDateKey(new Date(period.last))
 const byId=new Map<string,Activity>(), imported=new Map<string,Activity>()
 if(!owner)throw Error("Conta ausente")
 for(const a of visibleFor(activities,owner)){
   if(a.status==='interrompida')continue
   if(a.googleId)byId.set(a.googleId,a)
   else if(a.importKey)imported.set(a.importKey,a)
 }
 const seen=new Set<string>(), patches=new Map<string,Activity>(),added:Activity[]=[]
 let updated=0,cancelled=0
 for(const event of events){
   if(!event.id||!(event.end>event.start)||event.start<Date.parse(period.first)||event.start>=Date.parse(period.last))throw Error('Evento inválido')
   if(seen.has(event.id))continue
   seen.add(event.id)
   const start=new Date(event.start),date=getDateKey(start)
   const importKey=JSON.stringify([event.uid||event.id,date])
   const existing=byId.get(event.id)
   if(!existing&&imported.has(importKey))continue
   if(existing&&existing.status!=='planejada')continue
   if(existing)imported.delete(importKey)
   const fields={googleOwner:owner,googleId:event.id,importKey,date,title:event.title,googleCancelled:false,
     scheduledTime:pad2(start.getHours())+':'+pad2(start.getMinutes()),
     durationMinutes:Math.max(1,Math.round((event.end-event.start)/60000))}
   if(existing){
     if(existing.title!==fields.title||existing.scheduledTime!==fields.scheduledTime||
     existing.date!==date||existing.durationMinutes!==fields.durationMinutes||existing.googleCancelled)updated++
     patches.set(existing.id,{...existing,...fields})
   }else added.push({...fields,id:uid(),purpose:'Reservar este tempo para mim',finishCriteria:'Registrar a atividade com uma foto',status:'planejada',elapsedSeconds:0,reachedPercent:0,milestonesShown:[],emergencies:[],createdAt:new Date().toISOString()})
 }
 const next=activities.map(a=>{
   if(patches.has(a.id))return patches.get(a.id)!
   if(a.googleOwner===owner&&a.googleId&&!seen.has(a.googleId)&&a.status==='planejada'&&!a.googleCancelled&&a.date>=first&&a.date<last){
      cancelled++;return {...a,googleCancelled:true}
   }
   return a
 })
 return {activities:[...added,...next],added:added.length,updated,cancelled}
}
