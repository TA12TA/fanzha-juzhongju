import {it,expect,vi,afterEach} from 'vitest'
import {mount,flushPromises} from '@vue/test-utils'
import {nextTick} from 'vue'
import Shell from '@/app/AppShell.vue'
import Utilities from '@/components/Utilities.vue'
import VoiceNote from '@/components/VoiceNote.vue'
import Mini from '@/components/MiniPlayer.vue'
import Shop from '@/scenes/ShopScene.vue'
import {musicState,attachMusicAudio} from '@/app/musicPlayer'
import {playLine,stopLine,progress} from '@/app/phoneAudio'
import * as engine from '@/game/engine'
import {playableLevels} from '@/data/levels'
afterEach(()=>{vi.useRealTimers();vi.restoreAllMocks();vi.unstubAllGlobals()})

it('浏览器后退回手机，闲置25分钟后只回大厅且不再允许后退恢复',async()=>{
 vi.useFakeTimers()
 const w=mount(Shell,{global:{stubs:{LevelDesk:true,PhoneShell:true}}})
 try{
  w.getComponent({name:'LevelDesk'}).vm.$emit('enter','level-01')
  await nextTick()
  w.getComponent({name:'PhoneShell'}).vm.$emit('open-levels')
  await nextTick()
  window.dispatchEvent(new PopStateEvent('popstate'))
  await nextTick()
  expect(w.find('phone-shell-stub').exists()).toBe(true)
  await vi.advanceTimersByTimeAsync(1500001)
  expect(w.get('.phone__idle').text()).toContain('进度已保留')
  window.dispatchEvent(new PopStateEvent('popstate'))
  await vi.advanceTimersByTimeAsync(6100)
  expect(w.find('level-desk-stub').exists()).toBe(true)
  expect(w.find('.phone__idle').exists()).toBe(false)
 }finally{w.unmount()}
})
it('非法剧本、重放一次性动作和提前识破复盘',()=>{
 const state=engine.createInitialState()
 const l=playableLevels()[0]!
 expect(engine.entryOf(state)).toBe(l)
 expect(engine.levelOf(state)).toBe(l)
 expect(engine.canSubmit(state,'missing')).toBe(false)
 const invalid={...state,levelId:'level-999' as const}
 expect(engine.canSubmit(invalid,'restart')).toBe(false)
 expect(engine.chooseOrKeep(invalid,'restart')).toBe(invalid)
 expect(engine.outcomeOf(state)).toBeNull()
 const id=Object.keys(l.options).find(id=>l.options[id]?.effect?.once)!
 const s={...state,node:l.options[id]!.from,appliedOnce:{[id]:true as const}}
 expect(engine.canSubmit(s,id)).toBe(true)
 expect(engine.choose(s,id)).toMatchObject({ok:false,reason:'already-applied'})
 const node=Object.keys(l.endings)[0]!
 expect(engine.isEndingNode(l,node)).toBe(true)
 expect(engine.outcomeOf({...state,ending:node})).toMatchObject({balance:800,stoppedBeforePaying:true})
})

function tools(){
 const state=engine.createInitialState()
 state.personal.installed=true
 return mount(Utilities,{props:{state},global:{stubs:{teleport:true}}})
}
it('秒表计次、暂停、清空、切到计算器',async()=>{
 vi.useFakeTimers()
 const w=tools()
 try{
  await w.get('.utility').trigger('click')
  const buttons=()=>w.findAll('.stopwatch button')
  await buttons()[0]!.trigger('click')
  vi.advanceTimersByTime(2500)
  await buttons()[1]!.trigger('click')
  expect(w.get('.stopwatch p').text()).toContain('2.50')
  await buttons()[0]!.trigger('click')
  await buttons()[1]!.trigger('click')
  expect(w.findAll('.stopwatch p')).toHaveLength(0)
  await w.get('.overlay__close').trigger('click')
  await w.findAll('.utility')[5]!.trigger('click')
  await w.get('[aria-label="第一个数"]').setValue(7)
  await w.get('select').setValue('×')
  await w.get('[aria-label="第二个数"]').setValue(6)
  expect(w.get('.tools h2').text()).toContain('42')
 }finally{w.unmount()}
})
for(const late of [false,true])it('相机授权返回，关闭先于授权='+late,async()=>{
 const stop=vi.fn()
 let accept!:(s:unknown)=>void
 const pending=new Promise(r=>accept=r)
 vi.stubGlobal('navigator',Object.assign(Object.create(navigator),{mediaDevices:{getUserMedia:()=>pending}}))
 vi.spyOn(HTMLMediaElement.prototype,'play').mockResolvedValue()
 vi.spyOn(HTMLCanvasElement.prototype,'toDataURL').mockReturnValue('data:image/jpeg;base64,AAAA')
 const drawImage=vi.fn()
 vi.spyOn(HTMLCanvasElement.prototype,'getContext').mockReturnValue({drawImage} as unknown as CanvasRenderingContext2D)
 const w=tools()
 try{
  await w.findAll('.utility').find(b=>b.text().includes('相机'))!.trigger('click')
  await w.get('.tools button').trigger('click')
  if(late)await w.get('.overlay__close').trigger('click')
  accept({getTracks:()=>[{stop}]})
  await flushPromises()
  if(!late){
   expect(w.text()).toContain('实时取景')
   const video=w.get('video').element
   Object.defineProperties(video,{videoWidth:{value:1280},videoHeight:{value:720}})
   await w.get('.shutter').trigger('click')
   expect(drawImage).toHaveBeenCalledWith(video,0,0,640,360)
   expect(w.emitted('update')?.[0]?.[0]).toMatchObject({photos:[{src:'data:image/jpeg;base64,AAAA'}]})
   expect(w.emitted('album')).toHaveLength(1)
  }
 }finally{w.unmount()}
 expect(stop).toHaveBeenCalledOnce()
})
it('淘宝清空、移除心愿、退出详情与售后规则',async()=>{
 const w=mount(Shop,{props:{library:{wishes:['casual-shoes']}}})
 try{
  await w.get('input').setValue('找不到')
  await w.get('.shop__clear').trigger('click')
  expect(w.findAll('.product').length).toBeGreaterThan(1)
  await w.get('.product').trigger('click')
  await w.findAll('button').find(b=>b.text().includes('已加入心愿单'))!.trigger('click')
  expect(w.emitted('library')?.slice(-1)[0]?.[0]).toMatchObject({wishes:[]})
  window.dispatchEvent(new KeyboardEvent('keydown',{key:'Escape'}))
  await nextTick()
  expect(w.find('.detail__back').exists()).toBe(false)
  const tabs=w.findAll('.shop__tabs button')
  await tabs[1]!.trigger('click')
  await w.get('.order__policybtn').trigger('click')
  expect(w.get('.order__policy').text().length).toBeGreaterThan(10)
  expect(w.vm.handleBack()).toBe(true)
  await nextTick()
  expect(w.find('.order__policy').exists()).toBe(false)
  await w.get('.btn--primary').trigger('click')
  expect(w.emitted('orders')).toHaveLength(1)
  await tabs[0]!.trigger('click')
  expect(w.find('.product').exists()).toBe(true)
 }finally{w.unmount()}
})
it('语音进度、转写、听筒切换、暂停及来电自动播放被拒重试',async()=>{
 vi.spyOn(HTMLMediaElement.prototype,'pause').mockImplementation(()=>{})
 const play=vi.spyOn(HTMLMediaElement.prototype,'play').mockResolvedValue()
 const w=mount(VoiceNote)
 try{
  const buttons=w.findAll('button')
  await buttons[1]!.trigger('click')
  expect(w.get('p').text().length).toBeGreaterThan(3)
  await buttons[2]!.trigger('click')
  expect(buttons[2]!.text()).toBe('扬声器')
  await buttons[0]!.trigger('click')
  const audio=play.mock.instances[play.mock.instances.length-1] as unknown as HTMLAudioElement
  audio.currentTime=4
  audio.dispatchEvent(new Event('timeupdate'))
  expect(progress.value).toBe(.5)
  await buttons[0]!.trigger('click')
  expect(buttons[0]!.attributes('aria-label')).toBe('播放语音')
  play.mockRejectedValueOnce(new Error('blocked'))
  playLine('ring')
  await flushPromises()
  const before=play.mock.calls.length
  window.dispatchEvent(new Event('pointerdown'))
  expect(play.mock.calls.length).toBe(before+1)
 }finally{stopLine();w.unmount()}
})
it('迷你播放器进入、播放、关闭',async()=>{
 vi.spyOn(HTMLMediaElement.prototype,'pause').mockImplementation(()=>{})
 vi.spyOn(HTMLMediaElement.prototype,'load').mockImplementation(()=>{})
 const play=vi.spyOn(HTMLMediaElement.prototype,'play').mockResolvedValue()
 attachMusicAudio(new Audio())
 const w=mount(Mini)
 try{
  const b=w.findAll('button')
  await b[0]!.trigger('click')
  expect(w.emitted('open')).toHaveLength(1)
  await b[1]!.trigger('click')
  expect(play).toHaveBeenCalled()
  await b[2]!.trigger('click')
  expect(musicState.playing).toBe(false)
  expect(musicState.position).toBe(0)
 }finally{w.unmount()}
})

import Chat from '@/scenes/ChatScene.vue'
import {useGame} from '@/app/useGame'
import {isKnownLevel,ensureMigrated,safeStorage,parseSave} from '@/game/storage'
import {riskLabelsOf} from '@/game/debrief'
import {useBeijingClock} from '@/app/clock'
it('未知选项不扣钱，损坏存档回退，未注册结局不加载',()=>{
 const game=useGame('level-01')
 game.restart()
 expect(game.dispatch('missing')).toBe(false)
 expect(game.lastRejection.value).toBe('unknown-option')
 expect(game.balance.value).toBe(800)
 game.state.value.balance=-10
 game.assertConsistent()
 expect(game.balance.value).toBe(800)
 expect(isKnownLevel('level-987')).toBe(false)
 expect(parseSave({...engine.createInitialState(),ending:'not-found'})).toBeNull()
 const level=playableLevels()[0]!
 const tag=Object.keys(level.riskTagLabels)[0]!
 expect(riskLabelsOf({...engine.createInitialState(),riskTags:[tag]})).toEqual([level.riskTagLabels[tag]])
 vi.spyOn(Storage.prototype,'setItem').mockImplementation(()=>{throw Error('quota')})
 expect(safeStorage()).toBeNull()
 vi.spyOn(Storage.prototype,'getItem').mockReturnValue('{broken')
 const remove=vi.spyOn(Storage.prototype,'removeItem')
 expect(ensureMigrated(localStorage)).toBe(false)
 expect(remove).toHaveBeenCalled()
})
it('从后台返回按北京时间校正显示',async()=>{
 vi.useFakeTimers()
 vi.setSystemTime(new Date('2026-02-14T01:00:00Z'))
 const w=mount({setup:useBeijingClock,template:'<time>{{time}}</time>'})
 try{
  expect(w.text()).toBe('09:00')
  vi.setSystemTime(new Date('2026-02-14T02:50:00Z'))
  document.dispatchEvent(new Event('visibilitychange'))
  await nextTick()
  expect(w.text()).toBe('10:50')
 }finally{w.unmount()}
})
it('从微信列表搜索到私聊，钱包、红包、转账、消息与备忘录附件',async()=>{
 const level=playableLevels()[0]!
 const state=engine.createInitialState()
 state.personal.notes=['采购单']
 const w=mount(Chat,{props:{level,state,session:null,profileOpen:false,codeGate:null,codeAttempts:0,codeSms:''}})
 try{
  expect(w.find('.cash').exists()).toBe(false)
  await w.get('.wx-tabs button:last-child').trigger('click')
  await w.get('.cash button').trigger('click')
  await w.get('.wx-tabs button').trigger('click')
  await w.setProps({session:'mom'})
  await w.get('.family-gift').trigger('click')
  await w.get('[aria-label=附件]').trigger('click')
  for(const b of w.findAll('.attachments button').slice(0,2))await b.trigger('click')
  await w.get('[aria-label=附件]').trigger('click')
  await w.setProps({session:null})
  expect(w.emitted('gift')).toHaveLength(1)
  expect(w.emitted('orders')).toHaveLength(1)
  expect(w.emitted('buy')).toMatchObject([[{amount:20}],[{amount:8}]])
  await w.get('.local-search').setValue('没有此联系人')
  expect(w.text()).toContain('没有相关聊天')
  await w.get('.local-search').setValue('')
  await w.get('.sessions button').trigger('click')
  const session=w.emitted('open-session')![0]![0] as string
  await w.setProps({session})
  await w.get('.composer input').setValue('  到家  ')
  await w.get('.composer').trigger('submit')
  await w.get('.composer').trigger('submit')
  expect(w.emitted('message')).toEqual([[session,'到家',expect.any(Number)]])
  await w.get('[aria-label=附件]').trigger('click')
  await w.findAll('.attachments button').find(b=>b.text().includes('笔记 1'))!.trigger('click')
  expect(w.emitted('message')?.[1]?.[1]).toBe('采购单')
 }finally{w.unmount()}
})

import Booking from '@/scenes/BookingScene.vue'
import Sms from '@/scenes/SmsScene.vue'
import {sceneForNode,resetOptionOf} from '@/app/navigation'
import {transact} from '@/game/ledger'
it('行程从订单列表进入票据，返回仍展示此单',async()=>{
 const state=transact(engine.createInitialState(),{type:'pay',id:'myride',title:'机场快车',amount:16,provider:'滴滴出行',route:['学校南门','火车站'],vehicle:'express-0'})
 const w=mount(Booking,{props:{app:'滴滴出行',state}})
 try{
  await w.findAll('footer button').find(b=>b.text()==='我的订单')!.trigger('click')
  await w.get('[data-order=myride]').trigger('click')
  const ticket=w.get('[data-ticket=myride]')
  expect(ticket.text()).toContain('司机接单')
  expect(ticket.text()).toContain('火车站')
  expect(w.vm.handleBack()).toBe(true)
  await nextTick()
  expect(w.get('[data-order=myride]').text()).toContain('机场快车')
 }finally{w.unmount()}
})
it('短信按正文定位和按发送人搜索',async()=>{
 const w=mount(Sms,{props:{messages:[],ledger:[]}})
 try{
  await w.get('.local-search').setValue('传播学概论')
  expect(w.get('.threads').text()).toContain('传播学概论')
  await w.get('.local-search').setValue('校园通知')
  expect(w.get('.threads').text()).toContain('校园通知')
 }finally{w.unmount()}
})
it('扩展关卡中无指定应用的中间节点回桌面，复盘按配置重开',()=>{
 for(const l of playableLevels()){
  expect(sceneForNode(l,'local-interlude')).toBe('home')
  const id=resetOptionOf(l)!
  expect(l.options[id]?.effect?.reset).toBe(true)
 }
})
it('已有日程和笔记可删除，闹钟可取消',async()=>{
 const state=engine.createInitialState()
 Object.assign(state.personal,{alarm:Date.now()+360000,events:[{date:'2026-01-01',text:'排练'}],notes:['果汁']})
 const w=mount(Utilities,{props:{state},global:{stubs:{teleport:true}}})
 try{
  for(const [tool,key]of [['时钟','alarm'],['日历','events'],['备忘录','notes']] as const){
   await w.findAll('.utility').find(b=>b.text().includes(tool))!.trigger('click')
   await w.findAll('.tools button').find(b=>['删除','取消提醒'].includes(b.text()))!.trigger('click')
   if(key!=='alarm'){
    const before=w.emitted('update')?.length
    await w.get('.delete-check button').trigger('click')
    expect(w.emitted('update')?.length).toBe(before)
    await w.findAll('.tools button').find(b=>b.text()==='删除')!.trigger('click')
    await w.get('.delete-check button:last-child').trigger('click')
   }
   expect(w.emitted('update')?.slice(-1)[0]?.[0]).toMatchObject({[key]:key==='alarm'?0:[]})
   await w.get('.overlay__close').trigger('click')
  }
 }finally{w.unmount()}
})
