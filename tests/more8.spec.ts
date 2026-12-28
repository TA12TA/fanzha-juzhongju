import {it,expect,vi,afterEach} from 'vitest'
import {mount,flushPromises} from '@vue/test-utils'
import Directory from '@/scenes/DirectoryScene.vue'
import Intro from '@/scenes/IntroScene.vue'
import {playableLevels} from '@/data/levels'
import {createInitialState} from '@/game/engine'
import {transact,validLedger} from '@/game/ledger'
import {useSettings,loadSettings} from '@/app/settings'
import {setSoundEnabled,isSoundEnabled} from '@/app/sound'
import {hasSeenWorkIntro} from '@/app/workIntro'
import {readLastActive} from '@/app/idleReset'
import {resetChatReveal,revealedKeyCount,markRevealed} from '@/app/chatReveal'
import {playLine,stopLine} from '@/app/phoneAudio'
import {validateLevel} from '@/game/level'
afterEach(()=>{vi.restoreAllMocks();vi.useRealTimers()})

for(const name of ['哔哩哔哩','小红书','知乎','QQ'])it(name+' 详情发言、空消息拦截及返回后恢复',async()=>{
 const state=createInitialState()
 const w=mount(Directory,{props:{state}})
 try{
  await w.findAll('.folder button').find(b=>b.text()===name)!.trigger('click')
  const entry=name==='QQ'||name==='知乎'?'.card':'main section button'
  await w.get(entry).trigger('click')
  if(name==='知乎'){
   await w.findAll('button').find(b=>b.text()==='写回答')!.trigger('click')
   expect(w.get('.primary').attributes('disabled')).toBeDefined()
   await w.get('textarea').setValue('  测试评论  ')
   await w.get('.primary').trigger('click')
  }else{
  await w.get('form input').setValue('  测试评论  ')
  await w.get('form').trigger('submit')
  await w.get('form').trigger('submit')
  }
  const actions=w.emitted('message')!
  expect(actions).toHaveLength(1)
  const [session,text]=actions[0]! as [string,string]
  expect(session.startsWith(name+':')).toBe(true)
  expect(text).toBe('测试评论')
  await w.setProps({state:{...state,messages:[{session,text,after:0}]}})
  expect(w.text()).toContain(text)
  expect(w.vm.handleBack()).toBe(true)
  await flushPromises()
  await w.get(entry).trigger('click')
  expect(w.text()).toContain(text)
 }finally{w.unmount()}
})
it('文件按名称排序，票据金额和日程与来源一致',async()=>{
 const state=transact(createInitialState(),{type:'pay',title:'通勤卡',amount:36,id:'bus',provider:'公交卡'})
 state.personal.notes=['A备忘','B备忘']
 state.personal.events=[{date:'2026-12-28',text:'复习'}]
 const w=mount(Directory,{props:{state}})
 try{
  await w.findAll('.folder button').find(b=>b.text()==='文件')!.trigger('click')
  expect(w.text()).toContain('2026-12-28.ics')
  await w.get('main .card').trigger('click')
  expect(w.text()).toContain('支出36')
  await w.get('header button').trigger('click')
  await w.get('.filegrid button').trigger('click')
  const before=w.findAll('.card').map(b=>b.text())
  expect(before.length).toBe(3)
  await w.get('main button').trigger('click')
  expect(w.findAll('.card').map(b=>b.text())).toEqual(before.reverse())
 }finally{w.unmount()}
})
it('锁屏滑动取消回弹，点卡片只走直达',async()=>{
 const w=mount(Intro,{props:{level:playableLevels()[0]!}})
 try{
  w.get('.lock__surface').element.dispatchEvent(new MouseEvent('pointerdown',{clientY:480}))
  w.get('.lock__surface').element.dispatchEvent(new MouseEvent('pointermove',{clientY:380}))
  await w.get('.lock__surface').trigger('pointercancel')
  expect(w.get('.lock__hint').text()).toContain('上滑解锁')
  await w.get('.lockcard').trigger('click')
  expect(w.emitted('start')).toBeUndefined()
  expect(w.emitted('direct')).toHaveLength(1)
 }finally{w.unmount()}
})
it('声音与设置复位，存储拒绝访问时不误判上次会话',()=>{
 const s=useSettings()
 s.setSound(false);s.setTheme('night');s.reset()
 expect(loadSettings()).toMatchObject({sound:true,theme:'auto',banner:true})
 setSoundEnabled(false);expect(isSoundEnabled()).toBe(false)
 setSoundEnabled(true);expect(isSoundEnabled()).toBe(true)
 resetChatReveal()
 markRevealed('level-01:mom',2)
 markRevealed('level-02:mom',4)
 resetChatReveal('level-01')
 expect(revealedKeyCount()).toBe(1)
 vi.spyOn(Storage.prototype,'getItem').mockImplementation(()=>{throw Error('denied')})
 expect(hasSeenWorkIntro()).toBe(false)
 expect(readLastActive()).toBeNull()
})
it('通话自然结束、拒播均只回调一次',async()=>{
 vi.spyOn(HTMLMediaElement.prototype,'pause').mockImplementation(()=>{})
 const play=vi.spyOn(HTMLMediaElement.prototype,'play').mockResolvedValue()
 const done=vi.fn()
 try{
  playLine('mom',done)
  const audio=play.mock.instances[0] as unknown as HTMLAudioElement
  audio.dispatchEvent(new Event('ended'))
  expect(done).toHaveBeenCalledTimes(1)
  play.mockRejectedValueOnce(new Error('blocked'))
  playLine('campus',done)
  await flushPromises()
  expect(done).toHaveBeenCalledTimes(2)
 }finally{stopLine()}
})
it('拒绝伪造退款、负支出、非数字倒计时',()=>{
 const row={time:1,id:'a',amount:10,title:'饭'}
 expect(validLedger([row,{...row,id:'refund:a',amount:-11,refundOf:'a'}])).toBe(false)
 expect(validLedger([{...row,amount:-1}])).toBe(false)
 const level=playableLevels()[0]!
 expect(validateLevel({...level,popupCountdowns:{[level.startNode]:'三' as unknown as number}}).join()).toContain('必须是数字')
})
