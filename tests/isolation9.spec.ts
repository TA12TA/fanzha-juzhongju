import {expect,it} from 'vitest'
import {mount} from '@vue/test-utils'
import {createInitialState} from '@/game/engine'
import Booking from '@/scenes/BookingScene.vue'
const providers=['美团','铁路12306','滴滴出行'] as const
for(const app of providers)it(app+' 共享同一账本时只展示自己的订单并打开自己的票据',async()=>{
 const ledger=providers.map((provider,i)=>({provider,title:provider+'专属记录',id:'test-'+i,amount:10,time:Date.now()}))
 const state={...createInitialState(),ledger,balance:770}
 const w=mount(Booking,{props:{state,app}})
 try{
  await w.findAll('button').find(x=>x.text()==='我的订单')!.trigger('click')
  expect(w.findAll('[data-order]')).toHaveLength(1)
  expect(w.get('[data-order]').text()).toContain(app+'专属记录')
  await w.get('[data-order]').trigger('click')
  expect(w.get('[data-ticket]').attributes('data-ticket')).toBe('test-'+providers.indexOf(app))
  expect(state.balance).toBe(770)
 }finally{w.unmount()}
})
