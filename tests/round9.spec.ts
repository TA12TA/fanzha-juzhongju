// These legacy flows start at arrival. arrival.spec.ts covers the production wait.
vi.mock("@/app/arrivalTiming",()=>({EXPLORATION_MS:0,CHAT_BEAT_MS:260}))
import {it,expect,vi,afterEach} from 'vitest'
import {mount} from '@vue/test-utils'
import {device} from '@/app/device'
import {createInitialState} from '@/game/engine'
import Booking from '@/scenes/BookingScene.vue'
import Phone from '@/app/PhoneShell.vue'
import {playableLevels} from '@/data/levels'
import {useSettings} from '@/app/settings'
afterEach(()=>{vi.useRealTimers();localStorage.clear();device.airplane=false})
for(const app of ['美团','铁路12306','滴滴出行'] as const)it(app+' 查询中断、重试、空结果和订单隔离',async()=>{
 vi.useFakeTimers()
 const state=createInitialState()
 const w=mount(Booking,{props:{app,state}})
 try{
  if(app!=='美团')await w.get('.cta').trigger('click')
  const input=w.get('input[type=search]')
  const original=w.get('.row strong').text()
  await input.setValue('不存在的商户')
  expect(w.get('[role=status]').text()).toContain('正在查询')
  device.airplane=true
  await vi.advanceTimersByTimeAsync(200)
  expect(w.get('[role=alert]').text()).toContain('网络已断开')
  device.airplane=false
  await w.get('[role=alert] button').trigger('click')
  await vi.advanceTimersByTimeAsync(200)
  expect(w.text()).toContain('暂无匹配结果')
  await input.setValue(original)
  await vi.advanceTimersByTimeAsync(200)
  expect(w.get('.row strong').text()).toBe(original)
  await w.findAll('button').find(e=>e.text()==='我的订单')!.trigger('click')
  expect(w.text()).toContain('暂无订单')
  expect(state.balance).toBe(800)
 }finally{w.unmount()}
})
it('微信红包入账后从同一钱包核对，转账取消不扣款',async()=>{
 vi.useFakeTimers();useSettings().reset()
 const w=mount(Phone,{props:{level:playableLevels()[0]!,theme:'day'},attachTo:document.body})
 try{
  await w.get('.lock__surface').trigger('click')
  await w.get('.home .app__glyph--chat').trigger('click')
  if(!w.find('.wx-tabs').exists())await w.get('.chat .appbar__back').trigger('click')
  await w.get('.session[aria-label*=妈妈]').trigger('click')
  await w.get('.family-gift').trigger('click')
  expect(w.find('.family-gift').exists()).toBe(false)
  expect(w.get('[data-billing]').text()).toContain('家庭红包')
  await w.get('[data-billing] [aria-label="关闭"]').trigger('click')
  await w.get('.chat .appbar__back').trigger('click')
  await w.get('.wx-tabs button:last-child').trigger('click')
  expect(w.get('.cash').text()).toContain('808')
  await w.get('.cash button').trigger('click')
  expect(w.get('[data-billing]').text()).toContain('家庭红包')
  await w.get('[data-billing] [aria-label="关闭"]').trigger('click')
  await w.get('.wx-tabs button').trigger('click')
  await w.get('.session[aria-label*=妈妈]').trigger('click')
  await w.get('[aria-label=附件]').trigger('click')
  await w.get('.attachments button').trigger('click')
  expect(w.get('[data-billing]').text()).toContain('转账给妈妈')
  await w.get('[data-billing] [aria-label="关闭"]').trigger('click')
  await w.get('[aria-label=附件]').trigger('click')
  await w.get('.chat .appbar__back').trigger('click')
  await w.get('.wx-tabs button:last-child').trigger('click')
  expect(w.get('.cash').text()).toContain('808')
 }finally{w.unmount()}
})
