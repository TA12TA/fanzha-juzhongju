import { it, expect } from 'vitest'
import { nextTick, ref } from 'vue'
import { useNoticeViewport } from '@/app/noticeViewport'
import type { PhoneNotification } from '@/app/notifications'
import { playableLevels } from '@/data/levels'
import { validateLevel, levelTitle, hasOption } from '@/game/level'
import { transact } from '@/game/ledger'
import { createInitialState } from '@/game/engine'
import { parseSave } from '@/game/storage'
import { availableCars } from '@/game/orders'

it('同车型最后一辆车跨刷新锁定，拒绝改价，行程结束或退款释放', () => {
  const buy = {type:'pay' as const, provider:'滴滴出行', title:'专车', amount:49, vehicle:'premium-1',
    route:['学校南门','火车站'] as [string,string], id:'ride'}
  const initial=createInitialState()
  expect(transact(initial,{...buy,amount:1},100)).toBe(initial)
  const paid=parseSave(JSON.parse(JSON.stringify(transact(initial,buy,100))))!
  expect(paid.balance).toBe(751)
  expect(transact(paid,{...buy,id:'race'},101)).toBe(paid)
  expect(availableCars(buy.vehicle,paid.ledger,1800099)).toBe(0)
  expect(availableCars(buy.vehicle,paid.ledger,1800100)).toBe(1)
  const pending=transact(paid,{type:'apply',id:'ride',reason:'取消',amount:49},200)
  expect(availableCars(buy.vehicle,pending.ledger,201)).toBe(0)
  const refunded=transact(pending,{type:'settle',id:'ride'},4200)
  expect(refunded.balance).toBe(800)
  expect(availableCars(buy.vehicle,refunded.ledger,4201)).toBe(1)
})

it('通知淘汰后阅读锚点仍留在同一像素，删除及回到顶部清理缓存',async()=>{
  const cards=(...ids:number[])=>ids.map(id=>({id} as PhoneNotification))
  const history=ref(cards(3,2,1)), box=document.createElement('div')
  document.body.append(box)
  try {
    const entry=document.createElement('div')
    entry.className='entry'
    box.append(entry)
    box.scrollTop=60
    let top=20
    entry.getBoundingClientRect=()=>({top:top+=30,bottom:top+80} as DOMRect)
    const view=useNoticeViewport(history,ref(true),ref(box))
    history.value=cards(5,4,3)
    await nextTick()
    await nextTick()
    expect(box.scrollTop).toBe(90)
    expect(view.cards.value.map(c=>c.id)).toEqual([5,4,3,2,1])
    view.forget(1)
    expect(view.cards.value).toHaveLength(4)
    box.scrollTop=0
    view.onScroll()
    expect(view.cards.value).toEqual(history.value)
  } finally {box.remove()}
})

const level=playableLevels()[0]!
function invalid(change:(draft:any)=>void, ...diagnostics:string[]){
  const draft=JSON.parse(JSON.stringify(level))
  change(draft)
  const errors=validateLevel(draft).join('\n')
  for(const text of diagnostics)expect(errors).toContain(text)
}
it('剧本拒绝死路、孤儿选项和无效复盘',()=>{
  expect(levelTitle(level)).toBe(level.meta.title)
  expect(hasOption(level,'toString')).toBe(false)
  invalid(l=>{
    l.options.dead={id:'dead',from:l.startNode,to:l.debriefNode}
    l.nodeOptions[l.debriefNode]=[]
    l.endings.unknown='lost'
    delete l.endings[Object.keys(l.endings)[0]!]
    l.validBalances=[]
  },'永远不可','缺少带 reset','不是节点','没有初始余额','没有任何可用选项')
  invalid(l=>{ l.nodeOptions[l.startNode]=[] },'复盘节点不可达')
})
it('拒绝伪造扣款、重复扣款、取消扣钱和原地循环',()=>{
  invalid(l=>{
    const node=Object.keys(l.pendingRequests)[0]!
    const r=l.pendingRequests[node]
    l.options[r.confirm].effect={balanceDelta:-999}
    l.options[r.cancel].effect={balanceDelta:1}
    l.options[r.cancel].to=node
    l.options[r.cancel].from=l.debriefNode
  },'破坏了','实际扣','一次性','paidDelta','不应改变余额','不能留在原节点','的 from')
  invalid(l=>{
    const r=l.pendingRequests[Object.keys(l.pendingRequests)[0]!]
    r.confirm=l.nodeOptions[l.startNode][0]
  },'不在该节点可选项里','必须声明负数')
})
it('拦截不完整弹窗及无法退出的验证码',()=>{
  invalid(l=>{
    const n=l.startNode
    l.popupReminders=['ghost',n]
    l.deferredPopupNodes=['ghost',l.debriefNode]
    l.popupCountdowns={ghost:2,[n]:12,[l.debriefNode]:1}
    const gate={smsTemplate:'',sender:'银行',retryLine:'',onCorrect:'missing'}
    l.codeGate={ghost:gate,[n]:gate}
  },'popupReminders','deferredPopupNodes','popupCountdowns','1–10','codeGate','{code}','发送方','缺少输错','onCorrect')
})

it('会话与详情入口必须指向已注册操作，资料按钮不能重复渲染',()=>{
  invalid(l=>{
    l.chat.newsSession='missing'
    l.chat.optionSession[l.debriefNode]='missing'
    l.nodeOptions[l.debriefNode]=[]
    l.chat.profile=[{option:'ghost'}]
    l.chat.detailSheet={nodes:[l.startNode],option:'ghost'}
  },'newsSession','没有任何可选项','资料入口','detailSheet 引用','同时列进 hiddenOptions')
  invalid(l=>{
    const n=l.startNode
    const id=l.nodeOptions[n][0]
    l.nodeOptions[n]=[id]
    const g={onCorrect:id,smsTemplate:'银行{code}',sender:'银行',retryLine:'请重试'}
    l.codeGate={[n]:g,[l.debriefNode]:g}
    l.options[id].to=n
  },'不能留在原节点','只剩一个选项','不在该节点')
})
