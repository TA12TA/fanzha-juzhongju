// These legacy flows start at arrival. arrival.spec.ts covers the production wait.
vi.mock("@/app/arrivalTiming",()=>({EXPLORATION_MS:0,CHAT_BEAT_MS:260}))
import {it,expect,vi,afterEach} from 'vitest'
import {nextTick} from 'vue'
import {mount,flushPromises} from '@vue/test-utils'
import App from '@/App.vue'
import Desk from '@/app/LevelDesk.vue'
import Phone from '@/app/PhoneShell.vue'
import Directory from '@/scenes/DirectoryScene.vue'
import Video from '@/scenes/VideoScene.vue'
import {LEVELS,playableLevels} from '@/data/levels'
import {createInitialState} from '@/game/engine'
import {musicState,stopMusic} from '@/app/musicPlayer'
import {useSettings} from '@/app/settings'
afterEach(()=>{vi.useRealTimers();vi.restoreAllMocks();vi.unstubAllGlobals();localStorage.clear()})
const level=playableLevels()[0]!
it('入口大厅未开放关卡不能误入或覆盖进度',async()=>{
 const entries=LEVELS as typeof LEVELS[number][]
 entries.push({kind:'coming-soon',meta:{...level.meta,id:'level-99',title:'测试场景'},note:'测试中'})
 const w=mount(App)
 try{
  if(w.find('.work-intro__start').exists())await w.get('.work-intro__start').trigger('click')
  const d=w.getComponent(Desk)
  await d.findAll('.deskphone').slice(-1)[0]!.trigger('click')
  expect(d.get('.desk__lock').text()).toContain('测试中')
  expect(d.emitted('enter')).toBeUndefined()
 }finally{w.unmount();entries.pop()}
})
for(const name of ['天气','学习通','哔哩哔哩'])it(name+' 历史数据与列表详情',async()=>{
 const state=createInitialState()
 state.personal.library={'学习通.completed':['0','2'],'哔哩哔哩.历史记录':['anti-fraud-lover']}
 const w=mount(Directory,{props:{state}})
 try{
  await w.findAll('.folder button').find(b=>b.text()===name)!.trigger('click')
  if(name==='天气'){
   expect(w.findAll('.hours span')).toHaveLength(6)
   await w.get('.weather section button').trigger('click')
   expect(w.findAll('article p')).toHaveLength(8)
   expect(w.text()).toContain('21 时')
  }else if(name==='学习通'){
   expect(w.findAll<HTMLProgressElement>('progress').map(e=>e.element.value)).toEqual([2,1,1])
   await w.get('.course').trigger('click')
   expect(w.get('main .card').text()).toContain('已完成')
  }else{
   await w.findAll('nav button').find(b=>b.text()==='历史记录')!.trigger('click')
   expect(w.findAll('main section button')).toHaveLength(1)
   expect(w.text()).toContain('已观看')
  }
 }finally{w.unmount()}
})
function setupMedia(){
 vi.spyOn(HTMLMediaElement.prototype,'pause').mockImplementation(()=>{})
 vi.spyOn(HTMLMediaElement.prototype,'load').mockImplementation(()=>{})
 return vi.spyOn(HTMLMediaElement.prototype,'play').mockResolvedValue()
}
it('缓存准备前不发声，加载后可点播、收藏页切换与分享回执消失',async()=>{
 const play=setupMedia()
 let release!:(x:unknown)=>void
 const pending=new Promise(r=>release=r)
 vi.stubGlobal('caches',{open:()=>pending})
 const w=mount(Video,{props:{library:{}}})
 try{
  await w.get('video').trigger('loadedmetadata')
  expect(play).not.toHaveBeenCalled()
  release({match:async()=>{throw Error('offline cache')}})
  await flushPromises()
  play.mockClear()
  await w.get('video').trigger('loadedmetadata')
  expect(play).toHaveBeenCalled()
  await w.get('video').trigger('ended')
  play.mockClear()
  await w.get('video').trigger('loadedmetadata')
  expect(play).not.toHaveBeenCalled()
  await w.get('video').trigger('click')
  expect(play).toHaveBeenCalled()
  await w.findAll('.feedhead__tab')[2]!.trigger('click')
  expect(w.text()).toContain('还没有收藏')
  await w.findAll('.feedhead__tab')[1]!.trigger('click')
  vi.useFakeTimers()
  await w.get('[aria-label=分享]').trigger('click')
  await w.get('.sharelist button').trigger('click')
  expect(w.emitted('share')?.[0]?.[0]).toBe('妈妈')
  expect(w.get('.toast').text()).toContain('妈妈')
  await vi.advanceTimersByTimeAsync(1900)
  expect(w.find('.toast').exists()).toBe(false)
 }finally{w.unmount()}
})
it('锁屏下拉隐藏正文，点卡片解锁，再从最近任务、桌面分页进入迷你播放器',async()=>{
 setupMedia()
 useSettings().reset()
 const w=mount(Phone,{props:{level,theme:'day'},attachTo:document.body})
 try{
  await w.trigger('touchstart',{touches:[{clientY:10}]})
  await w.trigger('touchend',{changedTouches:[{clientY:105}]})
  expect(w.get('.center').text()).toContain('解锁进入桌面')
  await w.get('.center__item').trigger('click')
  expect(w.find('.home').exists()).toBe(true)
  expect(w.find('.chat').exists()).toBe(false)
  await w.get('.nav [aria-label="最近任务"]').trigger('click')
  expect(w.find('.recents').exists()).toBe(true)
  window.dispatchEvent(new PopStateEvent('popstate'))
  await nextTick()
  expect(w.find('.recents').exists()).toBe(false)
  await w.get('.nav [aria-label="回到桌面"]').trigger('click')
  expect(w.findAll('.home-pages button')).toHaveLength(2)
  await w.get('.home-pages button').trigger('click')
  musicState.playing=true
  await nextTick()
  await w.get('.mini__main').trigger('click')
  expect(w.find('.hero__play').exists()).toBe(true)
 }finally{stopMusic();w.unmount()}
})

it('首条邀请从通知中心直达微信，随后预警横幅打开通知中心，短信副本仍可进入',async()=>{
 setupMedia()
 vi.useFakeTimers()
 useSettings().reset()
 const key='fj:notifications:'+level.meta.id
 localStorage.setItem(key,JSON.stringify([{id:7,kind:'message',title:'支付宝',target:'sms',body:'支付凭证',durationMs:4000}]))
 const w=mount(Phone,{props:{level,theme:'day'},attachTo:document.body})
 try{
  await w.get('.lock__surface').trigger('click')
  await vi.advanceTimersByTimeAsync(600)
  await w.get('.statusbar__right').trigger('click')
  await w.get('.center__body').trigger('scroll')
  await w.findAll('.center__item').find(b=>b.text().includes('兼职'))!.trigger('click')
  expect(w.find('.chat').exists()).toBe(true)
  await vi.advanceTimersByTimeAsync(800)
  expect(w.get('.banner__body').text()).toContain('兼职')
  await w.get('.banner__main').trigger('click')
  expect(w.get('.center').text()).toContain('反诈')
  await w.findAll('.center__item').find(b=>b.text().includes('支付凭证'))!.trigger('click')
  expect(w.find('.sms__thread').exists()).toBe(true)
  expect(JSON.parse(localStorage.getItem(key)!).find((x:{id:number})=>x.id===7).read).toBe(true)
 }finally{w.unmount()}
})
