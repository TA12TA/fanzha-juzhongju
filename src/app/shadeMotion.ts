import { onBeforeUnmount, onMounted, watch, type Ref } from 'vue'

export function expandedAfterPull(open:boolean, travel:number, height:number, velocity:number) {
  const sign = open ? -1 : 1
  if (Math.abs(velocity) >= .55) return velocity > 0
  return sign * travel >= Math.min(132, height * .22) ? !open : open
}

export function useShadeMotion(frame:Ref<HTMLElement|undefined>, shade:Ref<boolean>, opened:()=>void) {
  let tracking=false, dragging=false, wasOpen=false, height=1, base=0
  let x=0,y=0,lastY=0,lastTime=0,velocity=0,offset=0
  let settling:Animation|undefined
  let pane:HTMLElement|null=null
  let raf=0
  const reduced=()=>!Element.prototype.animate || window.matchMedia?.('(prefers-reduced-motion: reduce)').matches
  const translate=(n:number)=>'translate3d(0,'+n+'px,0)'
  function paint(){
    raf=0
    if(pane) pane.style.transform=translate(offset)
  }
  function stop(){
    cancelAnimationFrame(raf);raf=0
    settling?.cancel();settling=undefined
  }
  function settle(open:boolean){
    stop()
    const el=pane
    if(!el)return
    const end=open?0:-height
    el.style.transform=translate(end)
    const finish=()=>{
      if(el!==pane)return
      settling=undefined
      el.style.willChange=''
      if(!open)shade.value=false
      else {el.style.transform='';opened()}
    }
    if(reduced()||Math.abs(end-offset)<1){finish();return}
    el.style.willChange='transform'
    const duration=Math.max(205,Math.min(365,205+Math.abs(end-offset)/height*160-Math.abs(velocity)*22))
    settling=el.animate([{transform:translate(offset)},{transform:translate(end)}],{duration,easing:'cubic-bezier(.2,.72,.16,1)'})
    settling.onfinish=finish
  }
  watch(shade,on=>{
    stop()
    if(!on){tracking=dragging=false;pane=null;return}
    pane=frame.value?.querySelector<HTMLElement>('.center')??null
    if(!pane)return
    pane.style.willChange='transform'
    if(dragging)paint()
    else {height=pane.offsetHeight;offset=-height;velocity=0;settle(true)}
  },{flush:'post'})
  function leave(node:Element,done:()=>void){
    const el=node as HTMLElement
    if(reduced()||el.style.transform===translate(-height)||el.getBoundingClientRect().bottom<=frame.value!.getBoundingClientRect().top+1){done();return}
    // An exiting surface is visual only. Release the input guard immediately.
    el.dataset.departing=''
    el.inert=true
    el.style.pointerEvents='none'
    const from=getComputedStyle(el).transform
    const a=el.animate([{transform:from},{transform:'translateY(-100%)'}],{duration:290,easing:'cubic-bezier(.35,0,.2,1)'})
    a.oncancel=a.onfinish=done
  }
  function start(e:TouchEvent){
    const root=frame.value, t=e.touches[0],target=e.target as Element
    if(!root||!t||e.touches.length!==1||target.closest('[inert]'))return
    const rect=root.getBoundingClientRect()
    wasOpen=shade.value
    if(wasOpen ? !target.closest('.center__head,.center__grip') && !(settling&&target.closest('.center')) :
      (!target.closest('.statusbar') && t.clientY-rect.top>44) || !!root.querySelector('[data-front], [data-billing], .incoming, .af'))return
    height=rect.height||780
    base=wasOpen?0:-height
    tracking=true;dragging=false
    x=t.clientX??0;y=lastY=t.clientY;lastTime=e.timeStamp;velocity=0
  }
  function move(e:TouchEvent){
    const t=e.touches[0]
    if(!tracking||!t)return
    const dy=t.clientY-y
    if(!dragging){
      if(Math.abs(dy)<5)return
      if(Math.abs(t.clientX-x)>Math.abs(dy)||(!wasOpen&&dy<0)){tracking=false;return}
      if(wasOpen&&pane&&settling){
        base=pane.getBoundingClientRect().top-frame.value!.getBoundingClientRect().top
        stop()
      }
      dragging=true
      if(!wasOpen)shade.value=true
    }
    if(e.cancelable)e.preventDefault()
    const dt=e.timeStamp-lastTime
    if(dt>0)velocity=(t.clientY-lastY)/dt
    lastTime=e.timeStamp;lastY=t.clientY
    offset=Math.min(0,Math.max(-height,base+dy))
    if(!raf)raf=requestAnimationFrame(paint)
  }
  function end(e:TouchEvent){
    if(!tracking)return
    tracking=false
    const travel=(e.changedTouches[0]?.clientY??lastY)-y
    if(!dragging){
      if(e.type==='touchend'&&!wasOpen&&travel>55)shade.value=true
      return
    }
    dragging=false
    if(e.cancelable)e.preventDefault()
    if(e.timeStamp-lastTime>90)velocity=0
    const open=e.type==='touchcancel'?wasOpen:expandedAfterPull(wasOpen,travel,height,velocity)
    if(pane)settle(open)
    else shade.value=open
  }
  // The starting status bar becomes inert as soon as the panel mounts.
  // Finish the original touch before the modal input guard consumes its end.
  onMounted(()=>{
    frame.value!.addEventListener('touchstart',start,true)
    document.addEventListener('touchmove',move,{capture:true,passive:false})
    document.addEventListener('touchend',end,{capture:true,passive:false})
    document.addEventListener('touchcancel',end,true)
  })
  onBeforeUnmount(()=>{
    stop()
    frame.value?.removeEventListener('touchstart',start,true)
    document.removeEventListener('touchmove',move,true)
    document.removeEventListener('touchend',end,true)
    document.removeEventListener('touchcancel',end,true)
  })
  return leave
}
