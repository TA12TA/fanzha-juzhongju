import {computed,ref,watch,onBeforeUnmount,type InjectionKey} from 'vue'
import {device,hardware} from './device'
import {playLine,stopLine,speaker as setSpeaker} from './phoneAudio'
import {connection} from '@/game/call'
import type {CallRecord} from '@/data/phone'
import lines from '@/data/lines.json'

const directory:Record<string,string[]>=lines
export function service(number:string){return Object.prototype.hasOwnProperty.call(directory,number)?directory[number]:undefined}
export function duration(seconds:number){
  return [Math.floor(seconds/60),seconds%60].map(x=>String(x).padStart(2,'0')).join(':')
}
export type HistoryEvent={number:string;time:number;seconds?:number;direction?:CallRecord['direction']}
export const callsKey:InjectionKey<ReturnType<typeof useCalls>>=Symbol('active-call')

export function useCalls(log:(event:HistoryEvent)=>void){
  const call=ref<CallRecord|null>(null), speaker=ref(false), connected=ref(false)
  const elapsed=ref(0), answer=ref(0)
  const menu=computed(()=>service(call.value?.number??''))
  const label=computed(()=>connected.value?duration(elapsed.value):'呼叫中')
  let started=0,at=0,timer=0,turn=0
  function finish(tone=true){
    const current=call.value
    if(!current)return
    ++turn
    window.clearInterval(timer)
    log({number:current.number,time:at,seconds:started?Math.floor((Date.now()-started)/1000):0,direction:'out'})
    call.value=null
    connected.value=false
    if(tone)playLine('end')
    else stopLine()
  }
  function respond(index:number){
    const entry=menu.value
    if(!entry||!call.value||!connected.value||index<0||index>2)return
    answer.value=index
    playLine({file:'line-'+call.value.number+'-'+index+'.mp3',caption:entry[index*2+1]!},()=>{})
  }
  function start(record:CallRecord){
    if(call.value || hardware.offline || device.airplane)return
    const token=++turn
    at=Date.now()
    started=elapsed.value=answer.value=0
    speaker.value=false
    setSpeaker(false)
    call.value={...record,name:service(record.number)?.[0]??record.name}
    log({number:record.number,time:at,direction:'out'})
    playLine('dial',()=>{
      if(token!==turn)return
      playLine('back',()=>{
        if(token!==turn)return
        const clip=connection(record.number)
        if(menu.value||!['invalid','unanswered','busy'].includes(clip)){
          connected.value=true
          started=Date.now()
          timer=window.setInterval(()=>{elapsed.value=Math.floor((Date.now()-started)/1000)},500)
        }
        if(menu.value)respond(0)
        else playLine(clip,()=>{if(turn===token)finish(false)})
      })
    })
  }
  watch(()=>device.airplane||hardware.offline,off=>{if(off)finish(false)})
  onBeforeUnmount(()=>finish(false))
  return {call,speaker,connected,menu,label,answer,respond,start,finish}
}
