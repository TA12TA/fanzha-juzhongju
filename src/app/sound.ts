import { feedback } from './native'
import { output, silence } from './output'
import { device } from './device'
import { audioURL, effects, keyFile } from '@/data/audio'

export type SoundName = keyof typeof effects
let enabled = true
let fx: HTMLAudioElement | undefined
export function setSoundEnabled(on: boolean) {
  enabled = on
  if (!on) silence(fx)
}
export function isSoundEnabled() {
  return enabled
}
export function isSoundSupported() {
  return typeof Audio !== 'undefined'
}
// Prime only the small navigation cues on the first user gesture.
// All playback still goes through the effect bus, including interrupted taps.
const navigation = new Map<string, HTMLAudioElement>()
export function primeNavigation(){
  if(!isSoundSupported() || !enabled || device.quiet || !device.volume)return
  for(const file of ['unlock.wav','tap.wav','return.wav']){
    const cue=new Audio(audioURL(file))
    cue.preload='auto'
    navigation.set(file,cue)
  }
}
let lastSoft = -Infinity
function effectFile(file: string) {
  revision++
  if (!enabled || device.quiet || !device.volume || !isSoundSupported()) return
  if (/^(tap|return|type|toggle)\.wav$/.test(file)) {
    const now=performance.now()
    if(fx && !fx.paused && !fx.ended && (now-lastSoft<50 || !/(tap|return|type|toggle)\.wav$/.test(fx.src)))return
    lastSoft=now
  }
  const ready=navigation.get(file)
  if(ready){
    silence(ready)
    if(ready.currentTime)ready.currentTime=0
  }
  fx = ready ?? new Audio(audioURL(file))
  void output('effect', fx)?.catch(() => {})
}
export function dialKey(digit: string) {
  if(enabled)feedback('type')
  effectFile(keyFile(digit))
}
export function playSound(name: SoundName) {
  if(name==='tap' && intent)name=intent
  if(enabled)feedback(name)
  effectFile(effects[name] + '.wav')
}
export function __resetSoundForTests() {
  silence(fx)
  navigation.clear()
  lastSoft=-Infinity
  fx = undefined
  enabled = true
}

// A scene may already have played a more specific result (payment, dial, shutter).
// Capture the intent first and supply only missing feedback after event dispatch.
let intent: SoundName | undefined
let revision = 0
export function feedbackFor(el: Element): SoundName {
  const text=(el.getAttribute('aria-label') || el.textContent || '').trim()
  if (el.matches('.pin-digit,[aria-label=退格]')) return 'type'
  if (/删除|清空|卸载|移除/.test(text)) return 'delete'
  if (/拒绝|拒接|举报|挂断/.test(text)) return 'failure'
  if (/返回|上一层|回到桌面/.test(text)) return 'return'
  if (/关闭|取消|放弃|稍后再说/.test(text)) return 'cancel'
  if (el.matches('[aria-pressed],[role=switch],input[type=checkbox],input[type=radio],summary,select')) return 'toggle'
  if (/确认|确定|完成|提交|保存|知道了|接听/.test(text)) return 'confirm'
  return 'tap'
}
export function installFeedback(root:HTMLElement) {
  let sequence=0
  function click(e:Event) {
    if (!(e.target instanceof Element))return
    const el=e.target.closest('button,a[href],input,select,textarea,summary,[role=button],[role=switch],[tabindex="0"]')
    if (!el || el.closest('[inert],:disabled,[aria-disabled=true]'))return
    const before=revision
    const sound=feedbackFor(el)
    intent=sound
    const id=++sequence
    setTimeout(()=>{
      if(id!==sequence)return
      intent=undefined
      if(revision===before && !e.defaultPrevented)playSound(sound)
    })
  }
  function input(e:Event){
    if(e.target instanceof Element && e.target.matches('input:not([type]),input[type=text],input[type=search],input[type=tel],input[type=number],textarea') && !e.target.closest('[inert]'))
      playSound('type')
  }
  root.addEventListener('click',click,true)
  root.addEventListener('input',input)
  return ()=>{sequence++;intent=undefined;root.removeEventListener('click',click,true);root.removeEventListener('input',input)}
}
