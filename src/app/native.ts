import { reactive, watch } from 'vue'
import { device, hardware } from './device'
import { useSettings } from './settings'

type Power = EventTarget & { level:number; charging:boolean }
type Network = EventTarget & { effectiveType?:string; type?:string }
type Extras = Navigator & { getBattery?:()=>Promise<Power>; connection?:Network }
const browser = () => navigator as Extras
const {settings}=useSettings()
export const features=reactive({torch:false, realLight:false, tilt:false, notifications:false,
  fullscreen:false, awake:false, message:'', powerPending:false})
let track:MediaStreamTrack|undefined
let generation=0
function stopTorch(){
  generation++
  track?.stop()
  track=undefined
  features.realLight=false
}
// Never re-open a camera from a persisted preference or from a visibility change.
export async function light(){
  stopTorch()
  if(!device.torch || !features.torch)return
  const id=generation
  try{
    const stream=await browser().mediaDevices.getUserMedia({video:{facingMode:{ideal:'environment'}},audio:false})
    if(id!==generation || document.hidden){stream.getTracks().forEach(t=>t.stop());return}
    track=stream.getVideoTracks()[0]
    if(!track || !(track.getCapabilities() as {torch?:boolean}).torch)throw Error()
    await track.applyConstraints({advanced:[{torch:true} as MediaTrackConstraintSet]})
    if(id!==generation)return
    track.addEventListener('ended',()=>{if(id===generation)stopTorch()},{once:true})
    features.realLight=true
    features.message='后置补光灯已打开'
  }catch{
    if(id===generation){stopTorch();features.torch=false;features.message='补光灯不可用，已切换至屏幕补光'}
  }
}
let power:Power|undefined
function readPower(){
  if(!power)return
  hardware.level=Math.round(power.level*100)
  hardware.plugged=power.charging
}
export async function togglePower(){
  if(features.powerPending)return
  if(power){
    for(const event of ['levelchange','chargingchange'])power.removeEventListener(event,readPower)
    power=undefined
    hardware.level=null
    return
  }
  features.powerPending=true
  try{
    const manager=await browser().getBattery?.()
    if(!manager || !Number.isFinite(manager.level))throw Error()
    power=manager
    for(const event of ['levelchange','chargingchange'])manager.addEventListener(event,readPower)
    readPower()
  }catch{features.message='无法读取设备电量，沿用原电量'}
  finally{features.powerPending=false}
}
function tilt(e:DeviceOrientationEvent){
  if(!features.tilt || document.hidden)return
  const bound=(n:number)=>Math.max(-7,Math.min(7,n/4))+'px'
  document.documentElement.style.setProperty('--tilt-x',bound(e.gamma??0))
  document.documentElement.style.setProperty('--tilt-y',bound((e.beta??30)-30))
}
export async function toggleTilt(){
  if(features.tilt){
    removeEventListener('deviceorientation',tilt)
    features.tilt=false
    for(const axis of ['x','y'])document.documentElement.style.removeProperty('--tilt-'+axis)
    return
  }
  try{
    const api=DeviceOrientationEvent as typeof DeviceOrientationEvent & {requestPermission?:()=>Promise<string>}
    if(api.requestPermission && await api.requestPermission()!=='granted')throw Error()
    features.tilt=true
    addEventListener('deviceorientation',tilt)
  }catch{features.message='无法使用方向传感器，壁纸保持静止'}
}
export async function fullscreen(){
  try{
    if(document.fullscreenElement)await document.exitFullscreen()
    else await document.documentElement.requestFullscreen()
    features.fullscreen=!!document.fullscreenElement
  }catch{features.message='浏览器未允许全屏，继续使用普通窗口'}
}
export async function notifications(){
  if(features.notifications){features.notifications=false;return}
  try{
    if(await Notification.requestPermission()!=='granted')throw Error()
    features.notifications=true
  }catch{features.message='系统通知未开启，消息保留在通知中心'}
}
let ringing=false
let ringTimer:number|undefined
let lastPulse=-Infinity
function buzz(pattern:number|number[]){
  if(browser().userActivation?.hasBeenActive===false)return
  try{browser().vibrate?.(pattern)}catch{/* Optional on mobile browsers. */}
}
const audible=()=>settings.value.sound && !device.quiet && device.volume>0
function pulse(){
  if(ringing && audible() && device.vibrate && !document.hidden)buzz([320,140,320])
}
function flash(){
  if(!device.flash || device.quiet || document.hidden || typeof matchMedia!=='function' || matchMedia('(prefers-reduced-motion: reduce)').matches)return
  document.querySelector('.phone__frame')?.animate?.([{boxShadow:'inset 0 0 60px 12px #fff9',filter:'brightness('+Math.min(125,device.brightness+25)+'%)'},{boxShadow:'inset 0 0 0 transparent'}],{duration:450})
}
export function ring(on:boolean){
  if(ringing===on)return
  ringing=on
  clearInterval(ringTimer)
  if(on){pulse();flash();ringTimer=window.setInterval(pulse,1800)}
  else buzz(0)
}
const patterns:Record<string,number|number[]>={confirm:[14,45,34],failure:[60,55,60],delete:24,
  alarm:[180,90,180,90,180],timer:[160,90,160],receive:35,sms:35,alert:[40,40,40],toggle:12}
export function feedback(name:string){
  if(device.quiet || ringing)return
  if(['receive','sms','alert'].includes(name)){
    flash()
    if(features.notifications && settings.value.banner){
      try{new Notification('反诈局中局',{body:'你有一条新消息',tag:'phone-update',silent:true})}
      catch{features.notifications=false;features.message='请在通知中心查看新消息'}
    }
  }
  if(!device.vibrate || !audible() || document.hidden)return
  const now=performance.now()
  if(!patterns[name] && now-lastPulse<60)return
  lastPulse=now
  buzz(patterns[name]??7)
}
const media=new Set<HTMLMediaElement>()
let lock:WakeLockSentinel|undefined
let pending=false
export async function syncLock(){
  if(!device.keepScreen || !media.size || document.hidden){
    const old=lock
    lock=undefined
    features.awake=false
    if(old)void old.release().catch(()=>{})
    return
  }
  if(lock || pending)return
  if(!browser().wakeLock){features.message="此浏览器不支持屏幕常亮";device.keepScreen=false;return}
  pending=true
  try{
    const held=await browser().wakeLock.request('screen')
    if(!device.keepScreen || !media.size || document.hidden){await held.release();return}
    lock=held
    features.awake=true
    held.addEventListener('release',()=>{if(lock===held){lock=undefined;features.awake=false}},{once:true})
  }catch{features.message='屏幕常亮受限，沿用系统休眠设置';device.keepScreen=false}
  finally{pending=false}
}
export function keepAwake(el:HTMLMediaElement,on:boolean){
  if(on)media.add(el)
  else media.delete(el)
  void syncLock()
}
export function installNative(){
  // Battery Status is read-only. Only bind after a trusted interaction, never on load.
  function initialPower(event:Event){
    if(!event.isTrusted || !browser().getBattery || power)return
    void togglePower()
  }
  document.addEventListener('click',initialPower,{once:true,capture:true})
  const network=()=>{
    hardware.offline=browser().onLine===false || browser().connection?.type==='none'
    hardware.network=hardware.offline?'离线':browser().connection?.effectiveType?.toUpperCase()??'在线'
  }
  const screen=()=>{features.fullscreen=!!document.fullscreenElement}
  const hide=()=>{stopTorch();buzz(0);void syncLock()}
  const visibility=()=>{if(document.hidden)hide();else{network();pulse();void syncLock()}}
  const stop=watch(()=>[device.vibrate,audible()],()=>{if(!device.vibrate || !audible())buzz(0);else pulse()},{flush:'sync'})
  network()
  addEventListener('online',network)
  addEventListener('offline',network)
  browser().connection?.addEventListener('change',network)
  document.addEventListener('fullscreenchange',screen)
  document.addEventListener('visibilitychange',visibility)
  addEventListener('pagehide',hide)
  return ()=>{
    document.removeEventListener('click',initialPower,true)
    stop();ring(false);stopTorch();media.clear();void syncLock()
    if(features.tilt)void toggleTilt()
    if(power)void togglePower()
    removeEventListener('online',network)
    removeEventListener('offline',network)
    browser().connection?.removeEventListener('change',network)
    document.removeEventListener('fullscreenchange',screen)
    document.removeEventListener('visibilitychange',visibility)
    removeEventListener('pagehide',hide)
  }
}
