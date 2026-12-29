// These legacy flows start at arrival. arrival.spec.ts covers the production wait.
vi.mock("@/app/arrivalTiming",()=>({EXPLORATION_MS:0,CHAT_BEAT_MS:260}))
import {it,expect,vi,afterEach} from 'vitest'
import {mount,flushPromises} from '@vue/test-utils'
import {nextTick} from 'vue'
import {playableLevels,levelTitleOf} from '@/data/levels'
import {allReminders} from '@/data/antifraud'
import {createInitialState,choose} from '@/game/engine'
import {transact} from '@/game/ledger'
import Desk from '@/app/LevelDesk.vue'
import Header from '@/components/AppHeader.vue'
import Warning from '@/components/AntiFraudDialog.vue'
import End from '@/scenes/EndingScene.vue'
import Review from '@/scenes/ReviewScene.vue'
import Wallet from '@/scenes/WalletScene.vue'
import Billing from '@/components/Billing.vue'
import Chat from '@/scenes/ChatScene.vue'
import Video from '@/scenes/VideoScene.vue'
import {output,silence} from '@/app/output'
import * as music from '@/app/musicPlayer'
afterEach(()=>{vi.useRealTimers();vi.restoreAllMocks();vi.unstubAllGlobals()})

for(const level of playableLevels())it(level.meta.title+' 聊天与账单、结局、复盘返回事件',async()=>{
 const states=[createInitialState(level.meta.id)]
 for(const state of states){
  for(const id of level.nodeOptions[state.node]??[]){
   const s=choose(state,id)
   if(s.ok&&!states.some(previous=>previous.node===s.state.node))states.push(s.state)
  }
 }
 expect(levelTitleOf(level.meta.id)).toBe(level.meta.title)
 const reminders=allReminders(level.meta.id)
 expect(reminders.length).toBeGreaterThan(0)
 expect(reminders.every(r=>r.levelId===level.meta.id)).toBe(true)
 const state=states.find(s=>level.pendingRequests[s.node])!
 const session=level.chat.optionSession[state.node]??level.chat.preferredSession[state.node]!
 const chat=mount(Chat,{props:{state,level,session,profileOpen:false,codeGate:null,codeAttempts:0,codeSms:''}})
 try{
  await chat.findAll('button').find(b=>b.text().includes('去支付宝处理'))!.trigger('click')
  expect(chat.emitted('open-wallet')).toHaveLength(1)
  expect(chat.find('.appbar__back').exists()).toBe(true)
  await chat.get('.appbar__back').trigger('click')
  expect(chat.emitted('back')).toHaveLength(1)
  await chat.setProps({session:null})
  expect(chat.find('.appbar__back').exists()).toBe(false)
  expect(chat.findAll('.wx-tabs button')).toHaveLength(4)
 }finally{chat.unmount()}
 const loss=states.filter(s=>s.ending).sort((a,b)=>b.paidTotal-a.paidTotal)[0]!
 expect(loss.balance).toBe(800-loss.paidTotal)
 const win=mount(Wallet,{props:{level,state:loss,submitting:false}})
 try{
  expect(win.get('.records').text()).toContain('300')
  expect(level.walletRecords(loss).reduce((a,r)=>a+r.amount,0)).toBe(loss.balance)
 }finally{win.unmount()}
 const ending=mount(End,{props:{level,state:loss}})
 try{
  await ending.get('.appbar__back').trigger('click')
  expect(ending.emitted('back')).toHaveLength(1)
 }finally{ending.unmount()}
 const review=mount(Review,{props:{level,state:choose(loss,'review').state}})
 try{
  await review.get('.appbar__back').trigger('click')
  expect(review.emitted('back')).toHaveLength(1)
 }finally{review.unmount()}
})

it('应用操作和预警键盘退出',async()=>{
 const h=mount(Header,{props:{title:'相册',actionLabel:'选择'}})
 await h.get('.appbar__action').trigger('click')
 expect(h.emitted('action')).toHaveLength(1)
 h.unmount()
 const w=mount(Warning,{props:{body:'不要转账',headline:'风险提示',title:'反诈中心'}})
 await nextTick()
 const key=new KeyboardEvent('keydown',{key:'Escape',cancelable:true})
 window.dispatchEvent(key)
 expect(key.defaultPrevented).toBe(true)
 expect(w.emitted('close')).toHaveLength(1)
 w.unmount()
 const d=mount(Desk,{props:{currentLevelId:'level-01',theme:'day',slots:{},showReturn:true}})
 try{
  if(d.find('.work-intro__start').exists())await d.get('.work-intro__start').trigger('click')
  window.dispatchEvent(new KeyboardEvent('keydown',{key:'Escape'}))
  expect(d.emitted('close')).toHaveLength(1)
 }finally{d.unmount()}
})

it('日常账单收支筛选与支付宝订单一致',async()=>{
 const level=playableLevels()[0]!
 const state=transact(transact(createInitialState(),{type:'gift'},100),{type:'pay',id:'card',title:'校园卡',amount:20},101)
 const w=mount(Billing,{props:{state,offer:null}})
 try{
  const tabs=w.findAll('.local-tab')
  await tabs[1]!.trigger('click')
  expect(w.get('article').text()).toContain('校园卡')
  await tabs[2]!.trigger('click')
  expect(w.get('article').text()).toContain('家庭红包')
  expect(w.findAll('article')).toHaveLength(1)
 }finally{w.unmount()}
 const a=mount(Wallet,{props:{level,state,submitting:false}})
 expect(a.get('.records').text()).toContain('校园卡')
 expect(a.text()).toContain('788')
 a.unmount()
})

it('播放器同步拒播不占用通话通道，队列自然切歌',async()=>{
 vi.spyOn(HTMLMediaElement.prototype,'load').mockImplementation(()=>{})
 vi.spyOn(HTMLMediaElement.prototype,'pause').mockImplementation(()=>{})
 const play=vi.spyOn(HTMLMediaElement.prototype,'play').mockResolvedValue()
 play.mockImplementationOnce(()=>{throw Error('codec')})
 await expect(output('line',new Audio())).rejects.toThrow('codec')
 const a=new Audio()
 music.attachMusicAudio(a)
 music.musicState.repeat='all'
 music.playMusic()
 const id=music.musicState.currentId
 a.dispatchEvent(new Event('ended'))
 expect(music.musicState.currentId).not.toBe(id)
 expect(play).toHaveBeenCalledTimes(3)
 silence(a)
})

it('弱网缓存返回前离开视频页，迟到资源不得生成对象 URL',async()=>{
 const create=vi.fn()
 let finish!:(v:Response)=>void
 const late=new Promise<Response>(r=>finish=r)
 const match=vi.fn(()=>late)
 vi.stubGlobal('caches',{open:async()=>({match})})
 vi.stubGlobal('URL',class extends URL{static override createObjectURL=create})
 vi.spyOn(HTMLMediaElement.prototype,'pause').mockImplementation(()=>{})
 const w=mount(Video,{props:{library:{}}})
 await flushPromises()
 await w.get('.video__loadingback').trigger('click')
 expect(w.emitted('back')).toHaveLength(1)
 w.unmount()
 finish(new Response('data'))
 await flushPromises()
 expect(match).toHaveBeenCalledTimes(1)
 expect(create).not.toHaveBeenCalled()
})

import Phone from '@/app/PhoneShell.vue'
import {loadSave,saveGame} from '@/game/storage'
import {useSettings} from '@/app/settings'
function openPhone(n:number){
 vi.spyOn(HTMLMediaElement.prototype,'play').mockResolvedValue()
 vi.spyOn(HTMLMediaElement.prototype,'pause').mockImplementation(()=>{})
 return mount(Phone,{props:{level:playableLevels()[n]!,theme:'day'},attachTo:document.body})
}
it('刷新恢复验证码，过期后提交原码只重发不扣款',async()=>{
 localStorage.clear()
 vi.useFakeTimers()
 const state=['start','l2-cooperate','l2-confirm-200'].reduce((s,id)=>choose(s,id).state,createInitialState('level-02'))
 const expires=Date.now()+2000
 saveGame({...state,verification:{node:state.node,expires,code:'456789'}})
 const w=openPhone(1)
 try{
  await w.get('.home .app__glyph--chat').trigger('click')
  expect(w.text()).toContain('456789')
  vi.setSystemTime(expires+5)
  w.getComponent(Chat).vm.$emit('submit-code','456789')
  await nextTick()
  const after=loadSave(localStorage,'level-02')!
  expect(after.balance).toBe(600)
  expect(after.node).toBe(state.node)
  expect(after.verification!.expires).toBeGreaterThan(expires)
 }finally{w.unmount();localStorage.clear()}
})
for(const answer of [false,true])it('公检法来电拒接或接听后挂断，接听='+answer,async()=>{
 localStorage.clear()
 const w=openPhone(2)
 try{
  await w.get('.lock__surface').trigger('click')
  await vi.waitFor(()=>expect(w.find('.incoming').exists()).toBe(true))
  await w.findAll('.incoming button')[answer?1:0]!.trigger('click')
  if(answer){
    expect(w.text()).not.toContain('直接拒绝并退出')
    await w.get('.story-line div').trigger('click')
    expect(w.get('.story-audio').text()).toBe('挂断')
    expect(loadSave(localStorage,'level-03')?.balance).toBe(800)
    await w.get('.story-audio').trigger('click')
  }
  expect(loadSave(localStorage,'level-03')).toMatchObject({node:'l3-end-clear',balance:800,paidTotal:0})
 }finally{w.unmount();localStorage.clear()}
})
it('关横幅后通知留在通知中心',async()=>{
 localStorage.clear()
 const settings=useSettings()
 settings.setBanner(false)
 const w=openPhone(0)
 try{
  await w.get('.lock__surface').trigger('click')
  await vi.waitFor(()=>expect(w.find('.home').exists()).toBe(true))
  expect(w.find('.banner').exists()).toBe(false)
  await w.get('.statusbar__right').trigger('click')
  expect(w.get('.center').text()).toContain('兼职')
 }finally{w.unmount();settings.reset();localStorage.clear()}
})
it('同步播放异常清理通道后允许下一次播放',async()=>{
 vi.spyOn(HTMLMediaElement.prototype,'pause').mockImplementation(()=>{})
 const play=vi.spyOn(HTMLMediaElement.prototype,'play').mockResolvedValue()
 play.mockImplementationOnce(()=>{throw new DOMException('blocked','NotAllowedError')})
 const el=new Audio()
 music.attachMusicAudio(el)
 music.playMusic()
 await flushPromises()
 expect(music.musicState.error).toContain('自动播放')
 music.playMusic()
 expect(music.musicState.error).toBe('')
 expect(music.musicState.playing).toBe(true)
 music.stopMusic()
})
