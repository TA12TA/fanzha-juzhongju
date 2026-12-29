import {ref,onBeforeUnmount,watch} from 'vue'
import {safeStorage} from '@/game/storage'
import {online} from './device'
import {EXPLORATION_MS} from './arrivalTiming'

export function useArrival(id:string,locked:boolean,deliver:()=>void){
  const key='fj:arrival:'+id
  const storage=safeStorage()
  const waiting=ref(false)
  let timer:ReturnType<typeof setTimeout>|undefined
  let due=0
  function reset(){
    clearTimeout(timer)
    waiting.value=false
    due=0
    try{storage?.removeItem(key)}catch{/* private mode */}
  }
  function tick(){
    clearTimeout(timer)
    if(!waiting.value || !online.value)return
    const left=due-Date.now()
    if(left>0){timer=setTimeout(tick,left);return}
    reset()
    deliver()
  }
  function start(){
    due=Date.now()+EXPLORATION_MS
    try{storage?.setItem(key,String(due))}catch{/* in-memory timer */}
    waiting.value=true
    tick()
  }
  if(locked)reset()
  else {
    try{due=Number(storage?.getItem(key))}catch{/* unavailable */}
    if(Number.isFinite(due) && due>0){
      due=Math.min(due,Date.now()+EXPLORATION_MS)
      waiting.value=true
      timer=setTimeout(tick,Math.max(0,due-Date.now()))
    }
  }
  watch(online,tick)
  onBeforeUnmount(()=>clearTimeout(timer))
  return {waiting,start,reset}
}
