import { keepAwake } from './native'
import { ref, watch } from 'vue'
import { useSettings } from './settings'
import { device } from './device'
type Bus = 'line' | 'effect' | 'music' | 'video'
const playing = new Map<Bus, HTMLMediaElement>()
const { settings } = useSettings()
const gain: Record<Bus, number> = { line: 0.55, effect: 1, music: 1, video: 1 }
let held: HTMLMediaElement | undefined
let videoOpen = false
// In a service menu the far end can be silent while the call is still connected.
export const inCall = ref(false)
function sync() {
  for (const [bus, el] of playing) {
    el.muted = !settings.value.sound || device.quiet || !gain[bus]
    const fx=playing.get('effect')
    const duck = (bus==='music'||bus==='video') && fx && !/(tap|type|return|toggle|delete)\.wav$/.test(fx.src) ? 0.32 : 1
    el.volume = el.muted ? 0 : (device.volume / 100) * gain[bus] * duck * (device.bluetooth ? 0.8 : 1)
  }
}
watch(() => [settings.value.sound, device.quiet, device.volume, device.bluetooth], sync, { flush: 'sync' })
export function setGain(bus: Bus, value: number) {
  gain[bus] = Math.max(0, Math.min(1, value))
  sync()
}
function detach(bus: Bus, el: HTMLMediaElement) {
  if (playing.get(bus) !== el) return
  if(bus==='video'||bus==='line')keepAwake(el,false)
  playing.delete(bus)
  el.removeEventListener('ended', finish)
  el.removeEventListener('error', finish)
  if(bus==='effect')sync()
}
function finish(this: HTMLMediaElement) {
  for (const [key, active] of playing) if (active === this) detach(key, this)
}
export function silence(el?: HTMLMediaElement | null) {
  if (!el) return
  if (held === el) held = undefined
  finish.call(el)
  if (!el.paused) el.pause()
}
function holdMusic() {
  const music = playing.get('music')
  if (music && !music.paused) {
    detach('music', music)
    held = music
    music.pause()
  }
}
export function restoreMusic() {
  if (!held || videoOpen || inCall.value || playing.has('line')) return
  const music = held
  held = undefined
  if (music.isConnected) void output('music', music)?.catch(() => {})
}
export function videoSession(open: boolean) {
  videoOpen = open
  if (open) holdMusic()
  else {
    silence(playing.get('video'))
    restoreMusic()
    setGain('video', 1)
  }
}
export function output(bus: Bus, el: HTMLMediaElement) {
  if ((inCall.value || playing.has('line')) && bus !== 'line')
    return Promise.reject(new DOMException('通话中', 'AbortError'))
  if (bus === 'music') held = undefined
  if (bus === 'video' || bus === 'line') holdMusic()
  for (const [key, active] of playing) {
    if (active === el) continue
    if (key === bus || bus === 'line' || (key === 'video' && bus === 'music')) silence(active)
  }
  playing.set(bus, el)
  sync()
  el.addEventListener('ended', finish)
  el.addEventListener('error', finish)
  let result: Promise<void>
  try {
    result = el.play()
  } catch (error) {
    detach(bus, el)
    return Promise.reject(error)
  }
  if(bus==='video'||bus==='line'){
    const acquire=()=>{if(playing.get(bus)===el && !el.paused) keepAwake(el,true)}
    el.addEventListener('pause',()=>keepAwake(el,false),{once:true})
    void result?.then(acquire,()=>{})
  }
  return result?.catch((error) => {
    detach(bus, el)
    throw error
  })
}
