import {it,expect,vi,afterEach} from 'vitest'
import {mount,flushPromises} from '@vue/test-utils'
import Video from '@/scenes/VideoScene.vue'
import {MUSIC_TRACKS} from '@/data/music'
import * as player from '@/app/musicPlayer'
afterEach(()=>{vi.restoreAllMocks();vi.unstubAllGlobals()})
function media(){
  vi.spyOn(HTMLMediaElement.prototype,'pause').mockImplementation(()=>{})
  vi.spyOn(HTMLMediaElement.prototype,'load').mockImplementation(()=>{})
  return vi.spyOn(HTMLMediaElement.prototype,'play').mockResolvedValue()
}
it('音乐播放结束去重，单曲循环，顺序停止，随机播放及故障恢复提示',async()=>{
  media()
  const a=new Audio(),s=player.musicState
  player.playMusic()
  expect(s.error).toContain('不支持')
  player.attachMusicAudio(a)
  const ids=MUSIC_TRACKS.slice(0,2).map(t=>t.id)
  player.selectPlaylist(ids)
  s.repeat='one'
  a.currentTime=5
  a.dispatchEvent(new Event('ended'))
  expect(a.currentTime).toBe(0)
  player.nextTrack(true)
  expect(s.currentId).toBe(ids[0])
  s.repeat='off'
  player.nextTrack()
  expect(s.currentId).toBe(ids[1])
  player.nextTrack(true)
  expect(s.position).toBe(s.duration)
  expect(s.playing).toBe(false)
  player.previousTrack()
  expect(s.position).toBe(0)
  player.toggleShuffle()
  player.nextTrack()
  expect(s.currentId).toBe(ids[0])
  a.dispatchEvent(new Event('error'))
  expect(s.error).toContain('重新点')
  expect(s.loading).toBe(false)
  player.stopMusic()
})

it('视频缓存未命中写入，随后命中复用，拖动与结束同步并释放对象 URL',async()=>{
  media()
  const revoke=vi.fn()
  let index=0
  class LocalURL extends URL {
    static override createObjectURL(){return 'blob:video-'+ ++index}
    static override revokeObjectURL=revoke
  }
  vi.stubGlobal('URL',LocalURL)
  const response=()=>new Response(new Uint8Array([1,2,3]),{headers:{'Content-Length':'3','Content-Type':'video/mp4'}})
  const put=vi.fn(),fetch=vi.fn(async()=>response())
  vi.stubGlobal('fetch',fetch)
  const match=vi.fn<() => Promise<Response|undefined>>(async()=>response()).mockResolvedValueOnce(undefined)
  vi.stubGlobal('caches',{open:async()=>({match,put})})
  const w=mount(Video,{props:{library:{}}})
  try{
    await vi.waitFor(()=>expect(w.get('video').attributes('src')).toBe('blob:video-1'))
    await flushPromises()
    expect(fetch).toHaveBeenCalledTimes(1)
    expect(put).toHaveBeenCalledTimes(1)
    expect(index).toBeGreaterThan(1)
    const video=w.get('video')
    Object.defineProperty(video.element,'duration',{value:100})
    video.element.currentTime=24
    await video.trigger('timeupdate')
    const seek=w.get<HTMLInputElement>('.clip__seek')
    expect(seek.element.value).toBe('24')
    await seek.setValue('65')
    expect(video.element.currentTime).toBe(65)
    await video.trigger('ended')
    expect(seek.element.value).toBe('100')
  }finally{w.unmount()}
  expect(revoke).toHaveBeenCalledTimes(index)
})

import Album from '@/scenes/PlainAppScene.vue'
it('相册键盘逐张浏览，左边界及退出后不翻页',async()=>{
 const w=mount(Album,{props:{library:{},photos:[]}})
 async function key(key:string){window.dispatchEvent(new KeyboardEvent('keydown',{key}));await flushPromises()}
 try{
  await w.get('.thumb').trigger('click')
  const title=w.get('.viewer__title').text()
  await key('ArrowLeft')
  expect(w.get('.viewer__title').text()).toBe(title)
  await key('ArrowRight')
  expect(w.get('.viewer__title').text()).not.toBe(title)
  await key('Escape')
  await key('ArrowRight')
  expect(w.find('.viewer').exists()).toBe(false)
 }finally{w.unmount()}
})
it('视频图集暂停后续播、收藏和取关、空态回推荐',async()=>{
 media()
 vi.useFakeTimers()
 const w=mount(Video,{props:{first:'last-metro',library:{}}})
 try{
  await vi.advanceTimersByTimeAsync(2000)
  const seek=w.get<HTMLInputElement>('.clip__seek')
  const pos=Number(seek.element.value)
  expect(pos).toBeGreaterThan(0)
  await w.get('.clip').trigger('click')
  await vi.advanceTimersByTimeAsync(3000)
  expect(Number(seek.element.value)).toBe(pos)
  await w.get('.clip').trigger('click')
  await vi.advanceTimersByTimeAsync(170000)
  expect(Number(seek.element.value)).toBeLessThan(8)
  for(const sel of ['.rail__avatar','[aria-label="收藏视频"]']){
   const b=w.get(sel)
   await b.trigger('click');await b.trigger('click')
  }
  expect(w.emitted('library')?.slice(-1)[0]?.[0]).toMatchObject({followed:[],saved:[]})
  await w.get('.feedhead__tab').trigger('click')
  expect(w.get('.video__empty').text()).toContain('还没有关注')
  await w.get('.video__emptybtn').trigger('click')
  expect(w.find('.clip').exists()).toBe(true)
 }finally{w.unmount();vi.useRealTimers()}
})
