import {parseIcsCalendar} from './icsParser'
import {getDateKey,parseDateKey,addDaysToKey} from './avittaRules'
import type {Activity} from '../types/avitta'
import {uid} from './avittaStorage'

export function importAgenda(text:string, existing:Activity[], today=getDateKey()){
 if(!text.includes('BEGIN:VCALENDAR')) throw Error('Escolha um arquivo de agenda .ics.')
 const {events,incompatible}=parseIcsCalendar(text)
 const keys=new Set(existing.map(a=>a.importKey))
 const added:Activity[]=[]
 let repeated=0
 for(const e of events){
   const recurring=e.recurrenceType!=='once'
   const end=recurring ? addDaysToKey(today,89):e.startDate
   for(let day=e.startDate>today?e.startDate:today;day<=end && (!e.endDate||day<=e.endDate);day=addDaysToKey(day,1)){
     if(e.exdates.includes(day)||(e.recurrenceType==='weekly'&&!e.weekdays.includes(parseDateKey(day).getDay()))) continue
     const key=JSON.stringify([e.uid,day])
     if(keys.has(key)){repeated++;continue}
     keys.add(key)
     if(added.length>=3000) throw Error('Agenda muito grande. Exporte um período menor.')
     added.push({id:uid(),importKey:key,title:e.summary,purpose:e.description?.slice(0,200)||'Reservar este tempo para mim',finishCriteria:'Registrar a atividade com uma foto',durationMinutes:Math.max(1,Math.round(e.durationMinutes)),date:day,scheduledTime:e.time,status:'planejada',elapsedSeconds:0,reachedPercent:0,milestonesShown:[],emergencies:[],createdAt:new Date().toISOString()})
   }
 }
 return {added,repeated,unsupported:incompatible.length}
}
