import {it,expect,afterEach,vi} from 'vitest'
import {mount,enableAutoUnmount} from '@vue/test-utils'
import {nextTick} from 'vue'
import Booking from '@/scenes/BookingScene.vue'
import Billing from '@/components/Billing.vue'
import AfterSale from '@/components/AfterSale.vue'
import Video from '@/scenes/VideoScene.vue'
import {createInitialState} from '@/game/engine'
import {transact} from '@/game/ledger'
import {booking,type BookingId} from '@/data/market'
import {device} from '@/app/device'
import {VIDEOS} from '@/data/video'

enableAutoUnmount(afterEach)
const original={...device}
afterEach(()=>{Object.assign(device,original);vi.useRealTimers();vi.restoreAllMocks()})
for(const app of Object.keys(booking) as BookingId[]){
 it(app+' 搜索、空态、恢复与报价',async()=>{
  vi.useFakeTimers()
  const w=mount(Booking,{props:{state:createInitialState(),app}})
  if(app!=='美团')await w.get('.cta').trigger('click')
  await w.get('[type=search]').setValue('查无结果')
  expect(w.get("[role=status]").text()).toContain("正在查询")
  await vi.advanceTimersByTimeAsync(160)
  expect(w.text()).toContain('暂无匹配结果')
  await w.get('[type=search]').setValue('')
  await vi.advanceTimersByTimeAsync(160)
  await w.get('.filters button').trigger('click')
  await w.get('.filters button').trigger('click')
  await w.get('.row').trigger('click')
  await w.findAll('[type=radio]')[1]!.setValue()
  if(app==='铁路12306')await w.get('.seats button:not([disabled])').trigger('click')
  await w.get('.cta').trigger('click')
  expect(w.emitted('buy')?.[0]?.[0]).toMatchObject({provider:app,amount:booking[app].products[0]!.prices[1]})
 })
}
it('支付单断网后恢复，重选金额并统一退款',async()=>{
 const state=createInitialState()
 const w=mount(Billing,{props:{state,offer:{provider:'话费',title:'本机充值',amount:50}}})
 await w.get('select').setValue('话费-20')
 device.airplane=true
 await nextTick()
 expect(w.find('.btn--primary').exists()).toBe(false)
 expect(w.emitted('commit')).toBeUndefined()
 device.airplane=false
 await nextTick()
 await w.get('.btn--primary').trigger('click')
 expect(w.emitted('commit')?.[0]?.[0]).toMatchObject({sku:'话费-20',amount:20})
})
it('少件售后禁用超额，提交受理，恢复审核状态',async()=>{
 const paid=transact(createInitialState(),{type:'pay',provider:'淘宝',title:'商品',amount:39,id:'item'},1000)
 const row=paid.ledger[0]!
 const w=mount(AfterSale,{props:{row,rows:[row],now:2000,balance:761}})
 await w.findAll('button')[1]!.trigger('click')
 await w.get('select').setValue('少件')
 await w.get('input').setValue('40')
 expect(w.findAll('button')[2]!.attributes('disabled')).toBeDefined()
 await w.get('input').setValue('20')
 await w.findAll('button')[2]!.trigger('click')
 expect(w.emitted('service')?.[0]?.[0]).toMatchObject({amount:20,id:'item',reason:'少件'})
})
it('视频收藏评论和分享都绑定当前片段',async()=>{
 vi.spyOn(HTMLMediaElement.prototype,'play').mockResolvedValue()
 vi.spyOn(HTMLMediaElement.prototype,'pause').mockImplementation(()=>{})
 const w=mount(Video,{props:{library:{}}})
 await w.get('[aria-label="点赞"]').trigger('click')
 await w.get('[aria-label="取消点赞"]').trigger('click')
 await w.get('[aria-label="收藏视频"]').trigger('click')
 await w.get('[aria-label="评论"]').trigger('click')
 await w.get('.commentform input').setValue('警惕冒充客服')
 await w.get('.commentform').trigger('submit')
 expect(w.get('.comments').text()).toContain('警惕冒充客服')
 const data=w.emitted('library')?.slice(-1)[0]?.[0]
 expect(data).toMatchObject({saved:[VIDEOS[0]!.id],liked:[]})
 await w.get('.sheet__close').trigger('click')
 await w.get('[aria-label="分享"]').trigger('click')
 await w.get('.sharelist button').trigger('click')
 expect(w.emitted('share')?.[0]?.[1]).toContain(VIDEOS[0]!.title)
})
