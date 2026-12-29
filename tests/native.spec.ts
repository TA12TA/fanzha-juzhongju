import {it,expect,vi,afterEach} from 'vitest'
import {mount,flushPromises} from '@vue/test-utils'
import {device,hardware,online,battery,charging} from '@/app/device'
import {useSettings} from '@/app/settings'
import {features,ring,feedback,light,notifications,togglePower,toggleTilt,fullscreen,installNative,keepAwake} from '@/app/native'
import TransferText from '@/components/TransferText.vue'
import {clips} from '@/data/audio'

const original={...device}
const {setSound}=useSettings()
function browser(overrides:object){
 vi.stubGlobal('navigator',{onLine:true,...overrides})
}
afterEach(()=>{
 ring(false)
 vi.useRealTimers()
 vi.unstubAllGlobals()
 Object.assign(device,original)
 setSound(true)
 hardware.offline=false
 features.notifications=features.torch=false
 features.message=''
})
it('unsupported browser retains phone controls',async()=>{
 browser({})
 vi.stubGlobal('Notification',undefined)
 vi.stubGlobal('DeviceOrientationEvent',undefined)
 await fullscreen()
 expect(features.message).toContain('普通窗口')
 await notifications()
 expect(features.notifications).toBe(false)
 await togglePower()
 expect(battery.value).toBe(device.battery)
 await toggleTilt()
 expect(features.tilt).toBe(false)
 device.torch=features.torch=true
 await light()
 expect(features.realLight).toBe(false)
 expect(device.torch).toBe(true)
 feedback('toggle')
 const share=mount(TransferText)
 await share.find('button').trigger('click')
 expect(share.get('input').element.value).toBe(location.origin+location.pathname)
 share.unmount()
})
it('denied requests keep UI usable and do not retry silently',async()=>{
 const denied=vi.fn().mockRejectedValue(new DOMException('no','NotAllowedError'))
 browser({mediaDevices:{getUserMedia:denied},getBattery:denied,clipboard:{writeText:denied},wakeLock:{request:denied}})
 vi.stubGlobal('Notification',{requestPermission:async()=>'denied'})
 vi.stubGlobal('DeviceOrientationEvent',{requestPermission:denied})
 const stop=installNative()
 expect(denied).not.toHaveBeenCalled()
 features.torch=device.torch=true
 await light()
 expect(features.message).toContain('屏幕补光')
 await notifications()
 expect(features.notifications).toBe(false)
 await toggleTilt()
 expect(features.tilt).toBe(false)
 await togglePower()
 expect(features.powerPending).toBe(false)
 const video=document.createElement('video')
 device.keepScreen=true
 keepAwake(video,true)
 await flushPromises()
 expect(features.awake).toBe(false)
 const copy=mount(TransferText,{props:{code:'123456'}})
 await copy.get('button').trigger('click')
 await flushPromises()
 expect(copy.get('input').element.value).toBe('123456')
 expect(denied).toHaveBeenCalledTimes(5)
 copy.unmount()
 stop()
})
it('host offline layers over saved radio choices, real battery detaches',async()=>{
 const connection=Object.assign(new EventTarget(),{effectiveType:'4g',type:'wifi'})
 const power=Object.assign(new EventTarget(),{level:.72,charging:true})
 browser({connection,getBattery:async()=>power})
 const stop=installNative()
 expect(hardware.network).toBe('4G')
 connection.type='none';connection.dispatchEvent(new Event('change'))
 expect(online.value).toBe(false)
 connection.type='wifi';window.dispatchEvent(new Event('online'))
 expect(online.value).toBe(true)
 await togglePower()
 expect([battery.value,charging.value]).toEqual([72,true])
 power.level=.6;power.dispatchEvent(new Event('levelchange'))
 expect(battery.value).toBe(60)
 await togglePower()
 expect(battery.value).toBe(device.battery)
 stop()
})
it('ring pulses repeat, mute, DND and vibration preference suppress them',()=>{
 vi.useFakeTimers()
 const vibrate=vi.fn()
 browser({vibrate})
 const stop=installNative()
 ring(true);vi.advanceTimersByTime(3700)
 expect(vibrate).toHaveBeenCalledTimes(3)
 ring(false)
 const sequence=()=>{feedback('confirm');feedback('failure');feedback('alarm')}
 sequence()
 expect(vibrate.mock.calls.slice(-3).map(c=>c[0])).toEqual([[14,45,34],[60,55,60],[180,90,180,90,180]])
 for(const key of ['quiet','vibrate','volume','sound']){
  device.quiet=key==='quiet';device.vibrate=key!=='vibrate';device.volume=key==='volume'?0:80;setSound(key!=='sound')
  vibrate.mockClear();sequence();expect(vibrate).not.toHaveBeenCalled()
 }
 stop()
})
it('torch stops after switch off even on delayed permission; wake lock releases',async()=>{
 const track={stop:vi.fn(),getCapabilities:()=>({torch:true}),applyConstraints:vi.fn(),addEventListener:vi.fn()}
 const stream={getTracks:()=>[track],getVideoTracks:()=>[track]}
 const lock=Object.assign(new EventTarget(),{release:vi.fn().mockResolvedValue(undefined)})
 browser({mediaDevices:{getUserMedia:async()=>stream},wakeLock:{request:async()=>lock}})
 features.torch=device.torch=true
 const a=light()
 device.torch=false;await light();await a
 expect(track.stop).toHaveBeenCalledOnce()
 device.torch=true;await light()
 expect(features.realLight).toBe(true)
 device.torch=false;await light()
 expect(track.stop).toHaveBeenCalledTimes(2)
 device.keepScreen=true
 const video=document.createElement('video')
 keepAwake(video,true);await flushPromises()
 expect(features.awake).toBe(true)
 keepAwake(video,false)
 expect(lock.release).toHaveBeenCalledOnce()
})
it('captions open with dialogue directly',()=>{
 for(const clip of Object.values(clips))expect(clip.caption).not.toMatch(/模拟|演练|安全教育|以下为骗子话术|虚构|游戏/)
})
it('share contains only page path; code copy requires a click',async()=>{
 const share=vi.fn().mockResolvedValue(undefined)
 const writeText=vi.fn().mockResolvedValue(undefined)
 browser({share,clipboard:{writeText}})
 const wrapper=mount(TransferText)
 expect(share).not.toHaveBeenCalled()
 await wrapper.get('button').trigger('click')
 expect(share).toHaveBeenCalledWith({title:'反诈局中局',url:location.origin+location.pathname})
 await wrapper.setProps({code:'007746'})
 expect(writeText).not.toHaveBeenCalled()
 await wrapper.get('button').trigger('click')
 expect(writeText).toHaveBeenCalledWith('007746')
 wrapper.unmount()
})
it('system notices require opt in and never contain SMS text',async()=>{
 const delivered=vi.fn()
 vi.stubGlobal('Notification',class {
  static async requestPermission(){return 'granted'}
  constructor(title:string,options:NotificationOptions){delivered(title,options)}
 })
 feedback('sms')
 expect(delivered).not.toHaveBeenCalled()
 await notifications()
 feedback('sms')
 expect(delivered).toHaveBeenCalledWith('反诈局中局',{body:'你有一条新消息',tag:'phone-update',silent:true})
 device.quiet=true;feedback('receive')
 expect(delivered).toHaveBeenCalledOnce()
})
