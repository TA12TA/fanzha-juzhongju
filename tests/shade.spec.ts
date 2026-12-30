import {it,expect,vi} from 'vitest'
import {expandedAfterPull} from '@/app/shadeMotion'
import {useNotifications,FIRST_NOTICE_DELAY_MS,LEAVE_MS} from '@/app/notifications'
import {feedbackFor} from '@/app/sound'

it.each([
  [false,55,0,false],[false,200,0,true],[false,70,.9,true],[false,190,-1,false],
  [true,-38,0,true],[true,-220,0,false],[true,-70,-1,false],[true,-260,1,true]
] as const)('通知栏松手 open=%s dy=%s v=%s',(open,dy,v,expected)=>{
  expect(expandedAfterPull(open,dy,844,v)).toBe(expected)
})
it('弹窗期间保留队首，恢复时逐条展示且历史不丢失',()=>{
  vi.useFakeTimers()
  const n=useNotifications()
  try{
    n.suspend(true)
    for(const title of ['短信','电话'])n.push({title,kind:'message',body:title,durationMs:1500})
    vi.advanceTimersByTime(FIRST_NOTICE_DELAY_MS+8000)
    expect(n.current.value?.title).toBe('短信')
    n.suspend(false)
    vi.advanceTimersByTime(1500+LEAVE_MS)
    expect(n.current.value?.title).toBe('电话')
    expect(n.history.value).toHaveLength(2)
  }finally{n.dispose();vi.useRealTimers()}
})
it('付款键盘数字与退格使用按键反馈',()=>{
  const el=document.createElement('button')
  el.className='pin-digit'
  expect(feedbackFor(el)).toBe('type')
  el.className='';el.setAttribute('aria-label','退格')
  expect(feedbackFor(el)).toBe('type')
})

it('退场中的通知中心释放背景，未退场时脚本点击无效',async()=>{
  const {installDialogs}=await import('@/app/dialogs')
  const root=document.createElement('div')
  root.innerHTML='<main><button>相册</button></main><section class="center"></section>'
  document.body.append(root)
  const stop=installDialogs(root)
  try{
    const open=vi.fn(),btn=root.querySelector('button')!
    btn.onclick=open
    btn.click()
    expect(open).not.toHaveBeenCalled()
    root.querySelector('section')!.dataset.departing=''
    await Promise.resolve()
    btn.click()
    expect(open).toHaveBeenCalledOnce()
  }finally{stop();root.remove()}
})
