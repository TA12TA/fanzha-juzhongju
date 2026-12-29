import {mount} from '@vue/test-utils'
import {it,expect,vi,afterEach,beforeEach} from 'vitest'
import Phone from '@/app/PhoneShell.vue'
import {playableLevels} from '@/data/levels'
import {device} from '@/app/device'
import {EXPLORATION_MS} from '@/app/arrivalTiming'
import {useSettings} from '@/app/settings'
import {nextTick} from 'vue'
beforeEach(()=>{
 localStorage.clear()
 vi.useFakeTimers()
 vi.spyOn(HTMLMediaElement.prototype,'play').mockResolvedValue()
 Object.assign(device,{airplane:false,wifi:true,data:true,quiet:false})
 useSettings().reset()
})
afterEach(()=>{vi.clearAllTimers();vi.useRealTimers()})
for(const level of playableLevels()){
 const create=()=>mount(Phone,{props:{level,theme:'day'},attachTo:document.body})
 it(level.meta.id+' 真实时钟参数下锁屏和前十二秒无诈骗入口，刷新后继续倒计时',async()=>{
  expect(EXPLORATION_MS).toBe(12000)
  let w=create()
  expect(w.text()).not.toContain(level.meta.startNotice!)
  await w.get('.lock__surface').trigger('click')
  await vi.advanceTimersByTimeAsync(8000)
  expect(w.find('.banner,.incoming,.app__badge,.af').exists()).toBe(false)
  w.unmount()
  w=create()
  try{
   await vi.advanceTimersByTimeAsync(3999)
   expect(w.find('.banner,.incoming,.app__badge,.af').exists()).toBe(false)
   await vi.advanceTimersByTimeAsync(level.meta.incoming?2:3002)
   expect(w.find(level.meta.incoming?'.incoming':'.banner').exists()).toBe(true)
   if(level.meta.incoming){
     await vi.advanceTimersByTimeAsync(35001)
     expect(w.find('.incoming').exists()).toBe(false)
     expect(localStorage.getItem('fj-juzhongju:save:v2:'+level.meta.id)).toContain('missed')
   }
  }finally{w.unmount()}
 })
 it(level.meta.id+' 提前进入微信，列表到达不抢走页面',async()=>{
  const w=create()
  try{
   await w.get('.lock__surface').trigger('click')
   await w.get('.dock .app__glyph--chat').trigger('click')
   const list=w.get('.sessions').element
   const n=w.findAll('.session').length
   expect(w.find('.af,.incoming,.banner').exists()).toBe(false)
   await vi.advanceTimersByTimeAsync(15100)
   await nextTick()
   expect(w.get('.sessions').element).toBe(list)
   expect(w.findAll('.session').length).toBe(n+1)
   expect(w.find('.af,.incoming').exists()).toBe(false)
   expect(w.get('.banner').text()).toContain(level.meta.startNotice!)
  }finally{w.unmount()}
 })
}
