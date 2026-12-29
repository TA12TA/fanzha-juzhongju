import {mount} from '@vue/test-utils'
import {vi,it,expect,afterEach} from 'vitest'
import {defineComponent} from 'vue'
import {useCalls,type HistoryEvent} from '@/app/calls'
import {device} from '@/app/device'
import {caption} from '@/app/phoneAudio'
import directory from '@/data/lines.json'
import {existsSync} from 'node:fs'

afterEach(()=>{vi.restoreAllMocks();vi.useRealTimers()})
for(const [number,script] of Object.entries(directory)){
  it(number+' 拨号、回铃、两种应答、返回菜单和一次结算',()=>{
    vi.useFakeTimers()
    device.airplane=false
    const played:HTMLMediaElement[]=[]
    vi.spyOn(HTMLMediaElement.prototype,'play').mockImplementation(function(this:HTMLMediaElement){
      played.push(this)
      return Promise.resolve()
    })
    const records=new Map<number,HistoryEvent>()
    let session!:ReturnType<typeof useCalls>
    const shell=mount(defineComponent({setup(){
      session=useCalls(row=>records.set(row.time,row))
      return ()=>null
    }}))
    try{
      const record={id:'dial',name:number,number,time:'刚刚',direction:'out' as const}
      session.start(record)
      session.start(record)
      expect(played).toHaveLength(1)
      expect(played[0]!.src).toContain('dial.wav')
      played[0]!.dispatchEvent(new Event('ended'))
      expect(played[1]!.src).toContain('back.wav')
      played[1]!.dispatchEvent(new Event('ended'))
      expect(session.call.value?.name).toBe(script[0])
      for(const i of [0,1,2,0]){
        if(played.length>3||i)session.respond(i)
        const file='line-'+number+'-'+i+'.mp3'
        expect(played[played.length-1]!.src).toContain(file)
        expect(existsSync('public/audio/'+file)).toBe(true)
        expect(caption.value).toBe(script[2*i+1])
        played[played.length-1]!.dispatchEvent(new Event('ended'))
        expect(session.connected.value).toBe(true)
      }
      vi.advanceTimersByTime(65000)
      expect(session.label.value).toBe('01:05')
      session.finish()
      session.finish()
      expect([...records.values()]).toEqual([expect.objectContaining({number,seconds:65,direction:'out'})])
      expect(session.call.value).toBeNull()
      played[played.length-1]!.dispatchEvent(new Event('ended'))
    }finally{shell.unmount()}
  })
}
