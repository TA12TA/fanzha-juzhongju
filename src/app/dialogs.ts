// One owner for system-level input. Existing app-local back stacks stay in PhoneShell.
const layers = ['.pocket','.incoming','.af','[data-billing]','.overlay:has(.overlay__panel--dialog)','.recents[role=dialog]','.center:not([data-departing])','.overlay','.profilesheet','.sheet[role=dialog]','.viewer[role=dialog]','.detail[role=dialog]','.call[role=dialog]']
export function installDialogs(root: HTMLElement) {
  let active: HTMLElement | null = null
  let returnTo: HTMLElement | null = null
  const blocked = new Set<HTMLElement>()
  const focusables = 'button:not(:disabled),input:not(:disabled),textarea,select,[tabindex="0"]'
  function sync() {
    const top = layers.map(s=>root.querySelector<HTMLElement>(s)).find(Boolean) ?? null
    const changed=active!==top
    if(!changed && !top)return
    if(changed){
    for (const el of blocked) el.removeAttribute('inert')
    blocked.clear()
    }
    if (changed && active) active.removeAttribute('data-front')
    active = top
    if (!top) {
      if (returnTo?.isConnected) returnTo.focus({preventScroll:true})
      returnTo=null
      return
    }
    if (!returnTo && document.activeElement instanceof HTMLElement && !top.contains(document.activeElement))
      returnTo=document.activeElement
    top.dataset.front=''
    for(let node:HTMLElement|null=top;node && node!==root;node=node.parentElement) {
      for (const el of Array.from(node.parentElement?.children ?? [])) {
        if (el===node || !(el instanceof HTMLElement) || el.hasAttribute('inert')) continue
        // Utility sheets deliberately leave the system bars accessible.
        if(top.matches('.sheet') && el.matches('.sheet__mask'))continue
        if(top.closest('.phone__viewport') && el.matches('.nav,.statusbar')) continue
        blocked.add(el)
        el.setAttribute('inert','')
      }
    }
    if (changed && !top.contains(document.activeElement)) {
      top.tabIndex=-1
      top.focus({preventScroll:true})
    }
  }
  const observer=new MutationObserver(sync)
  observer.observe(root,{childList:true,subtree:true,attributeFilter:['data-departing']})
  sync()
  function escape(e:KeyboardEvent) {
    if(active && e.key==='Tab') {
      const list=Array.from(active.querySelectorAll<HTMLElement>(focusables))
        .filter(el=>!el.closest('[inert]') && el.getClientRects().length)
      const first=list[0], last=list[list.length-1]
      if(!first || !last){e.preventDefault();return}
      if(document.activeElement===active || document.activeElement===(e.shiftKey?first:last)){
        e.preventDefault()
        ;(e.shiftKey?last:first).focus()
      }
    }
    if(!active || e.key!=='Escape' || active.matches('.af,.incoming'))return
    const close=active.querySelector<HTMLElement>('.overlay__close,.center__back,.profilesheet__close,.recents__clear,.sheet__close,.viewer__close,.detail__back')
    if(close){e.preventDefault();close.click()}
  }
  // inert blocks native input but not synthetic activation or events outside the phone frame.
  function guard(e:Event) {
    if(!active || !(e.target instanceof Element) || active.contains(e.target))return
    if(active.closest('.phone__viewport') && e.target.closest('.nav,.statusbar'))return
    if(active.matches('.sheet') && e.target.closest('.sheet__mask'))return
    e.preventDefault()
    e.stopImmediatePropagation()
  }
  const events=['click','dblclick','submit','input','change','keydown','pointerdown','touchstart','touchend']
  for(const type of events)root.addEventListener(type,guard,{capture:true,passive:false})
  document.addEventListener('keydown',escape)
  return ()=>{for(const type of events)root.removeEventListener(type,guard,true);observer.disconnect();document.removeEventListener('keydown',escape);for(const el of blocked)el.removeAttribute('inert')}
}
