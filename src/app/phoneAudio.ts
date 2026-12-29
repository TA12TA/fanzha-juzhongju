import { output, silence, setGain, restoreMusic } from './output'
import { ref } from 'vue'
import { audioURL, clips } from '@/data/audio'
let line: HTMLAudioElement | undefined
export const progress = ref(0)
export const caption = ref('')
export function speaker(on: boolean) {
  setGain('line', on ? 1 : 0.55)
}
export function stopLine() {
  if (line) {
    line.ontimeupdate = null
    line.onended = null
    silence(line)
    line = undefined
  }
  caption.value = ''
  progress.value = 0
  restoreMusic()
}
export function playLine(key: keyof typeof clips | {file:string;caption:string}, done?: () => void) {
  if (line) {
    line.ontimeupdate = null
    line.onended = null
    silence(line)
  }
  const clip = typeof key==='string'?clips[key]:key
  caption.value = clip.caption
  const audio = (line = new Audio(audioURL(clip.file)))
  progress.value = 0
  audio.ontimeupdate = () => {
    progress.value = audio.currentTime / (audio.duration || 8)
  }
  audio.loop = key === 'ring'

  audio.onended = () => {
    if (line === audio) (done ?? stopLine)()
  }
  output('line', audio)?.catch(() => {
    if (line !== audio) return
    if (key === 'ring') {
      window.addEventListener(
        'pointerdown',
        () => {
          if (line === audio) void output('line', audio)?.catch(() => {})
        },
        { once: true },
      )
    } else (done ?? stopLine)()
  })
}
