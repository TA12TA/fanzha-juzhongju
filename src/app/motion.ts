import {onMounted,onBeforeUnmount,nextTick,watch,type Ref} from 'vue'
const easing='cubic-bezier(.2,.78,.18,1)'
function reduced(){return !Element.prototype.animate || window.matchMedia?.('(prefers-reduced-motion: reduce)').matches}
export function animate(el:Element|null,frames:Keyframe[],duration=350){
  if(!el || reduced())return
  return el.animate(frames,{duration,easing})
}

// An inert, short lived copy keeps the previous frame visible without mounting Vue twice.
export function exitFrame(node:HTMLElement,frames:Keyframe[],duration=310){
  if(reduced() || !node.isConnected)return
  const {left,top,width,height}=node.classList.contains('viewport__page')
    ? node.parentElement!.getBoundingClientRect() : node.getBoundingClientRect()
  if(!width || !height)return
  const layer=document.createElement('div')
  layer.inert=true
  layer.setAttribute('aria-hidden','true')
  layer.style.cssText='position:fixed;pointer-events:none;overflow:hidden;z-index:10000;'+
    'left:'+left+'px;top:'+top+'px;width:'+width+'px;height:'+height+'px'
  const shadow=layer.attachShadow({mode:'closed'})
  const style=document.createElement('style')
  style.textContent=Array.from(document.styleSheets,sheet=>{
    try{return Array.from(sheet.cssRules,r=>r.cssText).join('')}catch{return ''}
  }).join('')+' *{animation:none!important;transition:none!important}'
  const copy=node.cloneNode(true) as HTMLElement
  copy.querySelectorAll('audio,video,iframe,source').forEach(e=>e.remove())
  copy.style.cssText+=';position:absolute;inset:0;width:100%;height:100%;margin:0;transform:none'
  shadow.append(style,copy)
  document.body.append(layer)
  const targets=copy.querySelectorAll('*')
  node.querySelectorAll('*').forEach((el,i)=>{if(el.scrollTop && targets[i])targets[i]!.scrollTop=el.scrollTop})
  const a=animate(layer,frames,duration)
  if(a)a.onfinish=a.oncancel=()=>layer.remove()
  else layer.remove()
}
export function useMotion(frame:Ref<HTMLElement|undefined>,view:Ref<string>,shade:Ref<boolean>,back:()=>void){
  let origin:DOMRect|undefined
  const locations=new Map<string,{box:DOMRect;page:number;scroll:number}>()
  const homePage= {page:0,scroll:0}
  let source='',lastBack=false
  const page=()=>frame.value?.querySelector<HTMLElement>('.viewport__page')
  function clicked(e:Event){
    const b=(e.target as Element).closest('button')
    if(!b)return
    lastBack=b.matches('.appbar__back,.nav__btn,[aria-label^=返回],.detail__back')
    if(view.value==='home'){
      const icon=b.querySelector('.app__glyph,.shortcut,.service,.dir-icon')??b.closest('.folder-btn')?.querySelector('span')
      const surface=page()
      if(surface && icon){
        const base=surface.parentElement!.getBoundingClientRect()
        const live=surface.getBoundingClientRect(), box=icon.getBoundingClientRect()
        const sx=base.width/live.width,sy=base.height/live.height
        origin=new DOMRect(base.left+(box.left-live.left)*sx,base.top+(box.top-live.top)*sy,box.width*sx,box.height*sy)
      }else origin=undefined
      const pane=frame.value?.querySelector('.home__scroll')
      homePage.scroll=pane?.scrollTop??0
      homePage.page=pane?.getAttribute('data-page')==='1'?1:0
    }
    if(reduced())return
    const container=page()
    const before=container?.querySelector('.session,.shop__grid,.detail,.account,.threads,.bubbles,.viewer,.folder,.booking h2,.chat__body,.settings__body h2')
    const old=view.value
    requestAnimationFrame(()=>{
      if(before&&!before.isConnected && old===view.value && old!=='home' && container?.isConnected){
        animate(container,[{transform:'translateX('+(lastBack?'-26':'32')+'%)',opacity:.62},{transform:'none',opacity:1}],300)
      }
    })
  }
  function folded(box:DOMRect,rect:DOMRect){
    const x=box.left+box.width/2-rect.left-rect.width/2
    const y=box.top+box.height/2-rect.top-rect.height/2
    return {transform:'translate('+x+'px,'+y+'px) scale('+(box.width/rect.width)+','+(box.height/rect.height)+')',borderRadius:'24%',opacity:.32}
  }
  watch(view,(next,prev)=>{
    const old=page()
    if(!old||reduced())return
    const rect=old.parentElement!.getBoundingClientRect()
    if(prev==='home'){
      source=next
      if(origin)locations.set(next,{box:origin,...homePage})
      origin=undefined
    }
    const entry=locations.get(source)
    const backHome=next==='home' && prev!=='intro'
    if(backHome && entry)exitFrame(old,[{transform:getComputedStyle(old).transform,borderRadius:'0',opacity:1},folded(entry.box,rect)],360)
    else if(prev==='intro')exitFrame(old,[{transform:'none'},{transform:'translateY(-100%)',opacity:0}],380)
    void nextTick(()=>{
      const el=page()
      if(!el || view.value!==next || prev==='intro')return
      el.style.animation='none'
      if(backHome){
        animate(el,[{transform:'scale(1.05)',opacity:.78},{transform:'none',opacity:1}],370)
      }else if(prev==='home'&&entry){
        animate(el,[folded(entry.box,rect),{transform:'none',borderRadius:0,opacity:1}],350)
      }else animate(el,[{transform:'translateX('+(lastBack?'-32':'65')+'%)',opacity:.55},{transform:'none',opacity:1}],300)
    })
  })
  let startX=0,startY=0,dx=0,dy=0,mode='',dragged:HTMLElement|null=null
  function start(e:TouchEvent){
    const t=e.touches[0]
    if(!t||e.touches.length!==1||reduced())return
    startX=t.clientX;startY=t.clientY;dx=dy=0
    const target=e.target as Element
    mode=shade.value&&target.closest('.center__head')?'up':
      !shade.value&&target.closest('.statusbar')?'down':
      !frame.value?.querySelector('[data-front]') && startX<26 && !['home','intro'].includes(view.value)?'edge':''
  }
  function move(e:TouchEvent){
    const t=e.touches[0]
    if(!mode||!t)return
    dx=t.clientX-startX;dy=t.clientY-startY
    if(!dragged && Math.max(Math.abs(dx),Math.abs(dy))<8)return
    if(!dragged && (mode==='edge'?dx<Math.abs(dy):Math.abs(dx)>Math.abs(dy))){mode='';return}
    if(e.cancelable)e.preventDefault()
    if(mode==='down'&&!shade.value && dy>0)shade.value=true
    dragged=mode==='edge'?page()??null:frame.value?.querySelector<HTMLElement>('.center')??null
    if(!dragged)return
    dragged.style.animation='none'
    dragged.style.transform=mode==='edge'?'translateX('+Math.max(0,dx)+'px)': 'translateY('+Math.min(0,dy-(mode==='down'?dragged.offsetHeight:0))+'px)'
  }
  function end(e:TouchEvent){
    const node=dragged,kind=mode
    mode='';dragged=null
    if(!node)return
    if(e.cancelable)e.preventDefault()
    const cancel=e.type==='touchcancel'
    const current=node.style.transform
    if(kind==='edge'&&!cancel&&dx>Math.min(105,node.offsetWidth*.27)){
      lastBack=true
      back()
    }else if((kind==='up'&&!cancel&&dy< -60)||(kind==='down'&&(cancel||dy<55))){
      shade.value=false
    }
    node.style.transform=''
    animate(node,[{transform:current},{transform:'none'}],270)
  }
  watch(shade,(on)=>{
    const pane=frame.value?.querySelector<HTMLElement>('.center')
    if(!on&&pane)exitFrame(pane,[{transform:pane.style.transform||'none'},{transform:'translateY(-100%)'}])
  })
  onMounted(()=>{
    const root=frame.value!
    root.addEventListener('click',clicked,true)
    root.addEventListener('touchstart',start,true)
    root.addEventListener('touchmove',move,{passive:false,capture:true})
    root.addEventListener('touchend',end,{capture:true,passive:false})
    root.addEventListener('touchcancel',end,true)
  })
  onBeforeUnmount(()=>{
    const root=frame.value
    root?.removeEventListener('click',clicked,true)
    root?.removeEventListener('touchstart',start,true)
    root?.removeEventListener('touchmove',move,true)
    root?.removeEventListener('touchend',end,true)
    root?.removeEventListener('touchcancel',end,true)
  })
  return homePage
}
