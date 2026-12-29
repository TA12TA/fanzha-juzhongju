// Capture only the handle; scrollable content keeps native inertia.
export function useSheetMotion(dismiss:()=>void,persistent=()=>false,dialog=()=>false){
let dragStart=0,offset=0
function grab(e:PointerEvent){
 if(dialog()||(e.target as Element).closest('button'))return
 const grip=e.currentTarget as HTMLElement
 grip.setPointerCapture(e.pointerId)
 dragStart=e.clientY;offset=0
 grip.parentElement!.style.animation='none'
 grip.parentElement!.style.transition='none'
}
function slide(e:PointerEvent){
 const grip=e.currentTarget as HTMLElement
 if(!grip.hasPointerCapture(e.pointerId))return
 const y=e.clientY-dragStart
 offset=y<0 ? -Math.sqrt(-y)*3 : persistent()?Math.sqrt(y)*3:y
 grip.parentElement!.style.transform='translateY('+offset+'px)'
}
function release(e:PointerEvent){
 const grip=e.currentTarget as HTMLElement
 if(!grip.hasPointerCapture(e.pointerId))return
 grip.releasePointerCapture(e.pointerId)
 const panel=grip.parentElement!
 const close=e.type==='pointerup'&&!persistent()&&offset>Math.min(96,panel.offsetHeight*.28)
 panel.style.transition='transform 260ms var(--spring)'
 panel.style.transform=close?'translateY(110%)':''
 if(close){
  panel.inert=true
  setTimeout(()=>{if(panel.isConnected)dismiss()},260)
 }
}
  return {grab,slide,release}
}
