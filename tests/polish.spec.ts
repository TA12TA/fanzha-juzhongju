import { it, expect, vi, afterEach } from 'vitest'
import { mount } from '@vue/test-utils'
import OverlaySheet from '@/components/OverlaySheet.vue'
import { device } from '@/app/device'
import { installDialogs } from '@/app/dialogs'
import { installFeedback, __resetSoundForTests, playSound, setSoundEnabled } from '@/app/sound'
import { output,silence } from '@/app/output'

const live=new Set<HTMLMediaElement>()
let peak=0
class Clip extends EventTarget {
  paused=true
  muted=false
  volume=1
  constructor(public src:string){super()}
  async play(){this.paused=false;live.add(this as unknown as HTMLMediaElement);peak=Math.max(peak,live.size)}
  pause(){this.paused=true;live.delete(this as unknown as HTMLMediaElement)}
}
function setup(){
  vi.stubGlobal('Audio',Clip)
  device.quiet=false
  device.volume=60
  device.bluetooth=false
  vi.useFakeTimers()
}
afterEach(()=>{
  __resetSoundForTests()
  live.clear()
  peak=0
  vi.useRealTimers()
  vi.unstubAllGlobals()
  document.body.replaceChildren()
})
it('真实 DOM 点击意图、结果优先、连续20次单轨、静音/勿扰/零音量',()=>{
  setup()
  const root=document.body
  const el=document.createElement('button')
  root.append(el)
  const dispose=installFeedback(root)
  for(const [label,sound] of Object.entries({'应用':'tap','开关':'toggle','确认':'confirm','取消':'cancel','拒绝':'failure','删除':'delete','返回':'return'})){
    el.textContent=label
    el.setAttribute('role',label==='开关'?'switch':'button')
    el.click()
    vi.advanceTimersByTime(100)
    const clip=[...live][0]!
    expect(clip.src).toContain(sound+'.wav')
    expect(clip.volume).toBe(.6)
    silence(clip)
  }
  el.onclick=()=>playSound('failure')
  for(let i=0;i<20;i++){el.click();vi.advanceTimersByTime(10)}
  expect(peak).toBe(1)
  expect([...live][0]?.src).toContain('failure.wav')
  setSoundEnabled(false)
  el.click()
  expect(live.size).toBe(0)
  setSoundEnabled(true)
  device.quiet=true
  el.click()
  expect(live.size).toBe(0)
  device.quiet=false
  device.volume=0
  el.click()
  expect(live.size).toBe(0)
  dispose()
})
it('提示时媒体降至32%，旧提示结束不提前恢复，新提示结束恢复',async()=>{
  setup()
  const [song,a,b]=['song.mp3','receive.wav','sms.wav'].map(src=>new Audio(src)) as [HTMLAudioElement,HTMLAudioElement,HTMLAudioElement]
  await output('music',song)
  await output('effect',a)
  await output('effect',b)
  expect(a.paused).toBe(true)
  a.dispatchEvent(new Event('ended'))
  expect(song.volume).toBeCloseTo(.6*.32)
  b.dispatchEvent(new Event('ended'))
  expect(song.volume).toBe(.6)
  silence(song)
})
it.each([['dialog',false,0],['sheet',true,0],['sheet',false,1]] as const)('遮罩 %s persistent=%s',async(size,persistent,n)=>{
  const w=mount(OverlaySheet,{props:{title:'测试',size,persistent}})
  await w.trigger('click')
  expect(w.emitted('close')?.length??0).toBe(n)
  await w.get('.overlay__close').trigger('click')
  expect(w.emitted('close')).toHaveLength(n+1)
  w.unmount()
})
it('最近通话不是弹窗，来电优先并在关闭后还原前层及焦点',async()=>{
  const root=document.body
  root.innerHTML='<button>打开</button><section class="recents"></section>'
  const open=root.querySelector('button')!
  open.focus()
  const stop=installDialogs(root)
  expect(open.hasAttribute('inert')).toBe(false)
  const show=async(name:string)=>{
    const el=document.createElement('div')
    el.className=name
    root.append(el)
    await Promise.resolve()
    expect(el.hasAttribute('data-front')).toBe(true)
    expect(open.hasAttribute('inert')).toBe(true)
    return el
  }
  const layer=await show('overlay')
  const call=await show('incoming')
  expect(layer.hasAttribute('inert')).toBe(true)
  call.remove()
  await Promise.resolve()
  expect(layer.hasAttribute('inert')).toBe(false)
  layer.remove()
  await Promise.resolve()
  expect(document.activeElement).toBe(open)
  stop()
})
it.each(['incoming','af','overlay','recents','center','profilesheet','sheet','viewer','detail','call','billing'])('%s 阻止脚本激活背景，移除后恢复',async name=>{
  const root=document.body
  root.innerHTML='<button>背景</button><section role="dialog"><button>前层</button></section>'
  const panel=root.querySelector('section')!
  if(name==='billing')panel.dataset.billing=''
  else panel.className=name
  const behind=root.querySelector('button')!
  const hit=vi.fn()
  behind.onclick=hit
  const stop=installDialogs(root)
  behind.click()
  expect(hit).not.toHaveBeenCalled()
  for(const type of ['submit','input','change','keydown','pointerdown','touchend'])
    expect(behind.dispatchEvent(new Event(type,{cancelable:true,bubbles:true}))).toBe(false)
  const front=vi.fn()
  panel.querySelector('button')!.onclick=front
  panel.querySelector('button')!.click()
  expect(front).toHaveBeenCalledOnce()
  panel.remove()
  await Promise.resolve()
  behind.click()
  expect(hit).toHaveBeenCalledOnce()
  stop()
})
