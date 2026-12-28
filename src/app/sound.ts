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
function effectFile(file: string) {
  if (!enabled || device.quiet || !device.volume || !isSoundSupported()) return
  fx = new Audio(audioURL(file))
  void output('effect', fx)?.catch(() => {})
}
export function dialKey(digit: string) {
  effectFile(keyFile(digit))
}
export function playSound(name: SoundName) {
  effectFile(effects[name] + '.wav')
}
export function __resetSoundForTests() {
  silence(fx)
  fx = undefined
  enabled = true
}
