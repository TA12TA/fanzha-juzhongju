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
  copy.querySelectorAll('audio,video,iframe,source').forEach(e=>e.removeAttribute('src'))
  copy.style.cssText+=';position:absolute;inset:0;width:100%;height:100%;margin:0;transform:none'
  shadow.append(style,copy)
  document.body.append(layer)
  copy.scrollTop=node.scrollTop
  const targets=copy.querySelectorAll('*')
  node.querySelectorAll('*').forEach((el,i)=>{if(el.scrollTop && targets[i])targets[i]!.scrollTop=el.scrollTop})
  const a=animate(layer,frames,duration)
  if(a)a.onfinish=a.oncancel=()=>layer.remove()
  else layer.remove()
  return layer
}
export function useMotion(frame:Ref<HTMLElement|undefined>,view:Ref<string>,shade:Ref<boolean>,back:()=>void){
  let origin:DOMRect|undefined
  const locations=new Map<string,{box:DOMRect;page:number;scroll:number}>()
  const homePage= {page:0,scroll:0}
  let source='',lastBack=false
  const page=()=>frame.value?.querySelector<HTMLElement>('.viewport__page')
  let closing:HTMLElement|undefined
  let navEpoch=0
  function clicked(e:Event){
    const b=(e.target as Element).closest('button')
    if(!b)return
    closing?.remove();closing=undefined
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
    const old=view.value,reverse=lastBack,epoch=++navEpoch
    requestAnimationFrame(()=>{
      if(epoch!==navEpoch)return
      if(before&&!before.isConnected && old===view.value && old!=='home' && !before.matches('.detail') && container?.isConnected){
        animate(container,[{transform:'translateX('+(reverse?'-26':'32')+'%)',opacity:.62},{transform:'none',opacity:1}],300)
      }
    })
  }
  function folded(box:DOMRect,rect:DOMRect){
    const x=box.left+box.width/2-rect.left-rect.width/2
    const y=box.top+box.height/2-rect.top-rect.height/2
    return {transform:'translate('+x+'px,'+y+'px) scale('+(box.width/rect.width)+','+(box.height/rect.height)+')',borderRadius:'24%',opacity:.32}
  }
  watch(view,(next,prev)=>{
    navEpoch++
    closing?.remove();closing=undefined
    const old=page()
    if(!old||reduced())return
    const rect=old.parentElement!.getBoundingClientRect()
    if(prev==='home'){
      source=next
      if(origin)locations.set(next,{box:origin,...homePage})
      else locations.delete(next)
      origin=undefined
    }
    const entry=locations.get(source)
    const backHome=next==='home' && prev!=='intro'
    if(backHome && entry)closing=exitFrame(old,[{transform:getComputedStyle(old).transform,borderRadius:getComputedStyle(old).borderRadius,opacity:getComputedStyle(old).opacity},folded(entry.box,rect)],360)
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
    mode=!shade.value&&!target.closest('.statusbar,input,textarea,[data-front]')&&
      !frame.value?.querySelector('[data-front]') && startX<26 && !['home','intro'].includes(view.value)?'edge':''
  }
  function move(e:TouchEvent){
    const t=e.touches[0]
    if(!mode||!t)return
    dx=t.clientX-startX;dy=t.clientY-startY
    if(!dragged && Math.max(Math.abs(dx),Math.abs(dy))<8)return
    if(!dragged && (mode==='edge'?dx<Math.abs(dy):Math.abs(dx)>Math.abs(dy))){mode='';return}
    if(e.cancelable)e.preventDefault()
    dragged=page()??null
    if(!dragged)return
    dragged.style.animation='none'
    dragged.style.transform='translateX('+Math.max(0,dx)+'px)'
  }
  function end(e:TouchEvent){
    const node=dragged
    mode='';dragged=null
    if(!node)return
    if(e.cancelable)e.preventDefault()
    const current=node.style.transform
    if(e.type!=='touchcancel'&&dx>Math.min(105,node.offsetWidth*.27)){
      lastBack=true
      back()
      void nextTick(()=>{
        if(!node.isConnected)return
        node.style.transform=''
        animate(node,[{transform:'translateX(-26%)',opacity:.72},{transform:'none',opacity:1}],300)
      })
    }else{
      node.style.transform=''
      animate(node,[{transform:current},{transform:'none'}],270)
    }
  }
  onMounted(()=>{
    const root=frame.value!
    root.addEventListener('click',clicked,true)
    root.addEventListener('touchstart',start,true)
    root.addEventListener('touchmove',move,{passive:false,capture:true})
    root.addEventListener('touchend',end,{capture:true,passive:false})
    root.addEventListener('touchcancel',end,true)
  })
  onBeforeUnmount(()=>{
    closing?.remove()
    const root=frame.value
    root?.removeEventListener('click',clicked,true)
    root?.removeEventListener('touchstart',start,true)
    root?.removeEventListener('touchmove',move,true)
    root?.removeEventListener('touchend',end,true)
    root?.removeEventListener('touchcancel',end,true)
  })
  return homePage
}
