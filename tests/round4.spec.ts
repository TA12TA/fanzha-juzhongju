import {it,expect} from 'vitest'
import {createInitialState,choose} from '@/game/engine'
import {transact,orderState} from '@/game/ledger'
import {parseSave} from '@/game/storage'
import {LEVELS,requireLevel} from '@/data/levels'
import {clips} from '@/data/audio'
import {readFileSync} from 'node:fs'
const initial=createInitialState()
const buy={type:'pay',provider:'淘宝',title:'鞋',amount:39,id:'x'} as const
const sale=transact(initial,buy,10)
const apply={type:'apply',id:'x',amount:15,reason:'少件'} as const
const settle={type:'settle',id:'x'} as const
function refresh(s:typeof initial){
 const restored=parseSave(JSON.parse(JSON.stringify(s)))
 expect(restored).toEqual(s)
 return restored!
}
it('部分退费跨刷新审核，重复提交及提前结算均拒绝',()=>{
 const a=refresh(transact(sale,apply,20))
 expect(orderState(a.ledger[0]!,a.ledger,21).status).toBe('退款审核中')
 expect(transact(a,apply,22)).toBe(a)
 expect(transact(a,settle,3019)).toBe(a)
 expect(transact(a,{type:'refund',id:'x'},21)).toBe(a)
 const b=refresh(transact(a,settle,3020))
 expect(b.balance).toBe(776)
 expect(transact(b,settle,3030)).toBe(b)
 expect(transact(b,apply,3040)).toBe(b)
 expect(orderState(b.ledger[0]!,b.ledger,3050).status).toBe('部分退款到账')
})
it('拒绝、补充原因后全额退款与超额申请',()=>{
 expect(transact(sale,{...apply,amount:40},20)).toBe(sale)
 const denied=refresh(transact(transact(sale,{...apply,reason:'其他'},20),settle,4000))
 expect(denied.ledger[0]?.review?.result).toBe('拒绝')
 expect(denied.balance).toBe(761)
 expect(transact(transact(denied,{...apply,amount:39},5000),settle,8000).balance).toBe(800)
})
const rail={train:'G101',departure:80000,cabin:0,seat:'1A'}
const ticket={...buy,provider:'铁路12306',rail}
const exchange={type:'exchange',id:'x'} as const
it('改签释放原座并占用次日库存，一次限制，阻止冲突和发车后改签',()=>{
 const a=transact(initial,ticket,1)
 expect(transact(a,exchange,80000)).toBe(a)
 expect(transact(a,apply,100)).toBe(a)
 const next={...ticket,id:'y',rail:{...rail,departure:rail.departure+86400000}}
 const both=transact(a,next,2)
 expect(transact(both,exchange,3)).toBe(both)
 const changed=refresh(transact(a,exchange,3))
 expect(changed.ledger[0]?.rail).toEqual(next.rail)
 expect(transact(changed,exchange,4)).toBe(changed)
 expect(transact(changed,next,5)).toBe(changed)
 expect(transact(changed,{...ticket,id:'z'},6).balance).toBe(722)
})
it.each([0,1,2])('支付和诈骗交错顺序 %i',order=>{
 let s=initial
 const run=(path:string)=>{for(const id of path.split(' ')){
  const n=choose(s,id);expect(n.ok).toBe(true);s=refresh(n.state)
 }}
 if(order!==1)s=transact(s,buy,1)
 if(order===2)s=transact(s,apply,2)
 run('start enter-group accept-task confirm-100')
 if(order===1)s=transact(s,buy,3)
 if(order===2)s=refresh(transact(s,settle,4000))
 run('continue-task accept-extra confirm-300')
 expect(s.balance).toBe(order===2?376:361)
})
it('配置新增短分支，跳过邀请节点直接核验举报，无付款节点',()=>{
 const base=requireLevel('level-01')
 const extra={...base,meta:{...base.meta,id:'level-98' as const,order:98},options:{...base.options,start:{...base.options.start,to:'group'}},nodeOptions:{...base.nodeOptions,group:['report-group']}}
 LEVELS.push(extra)
 try{
  const s=refresh(choose(createInitialState(extra.meta.id),'start').state)
  expect(s.node).toBe('group')
  expect(choose(s,'accept-task').ok).toBe(false)
  expect(refresh(choose(s,'report-group').state).node).toBe('end-clear')
 }finally{LEVELS.pop()}
})
it('剧情语音独立文件与节点挂断分支',()=>{
 const incoming=requireLevel('level-03').meta.incoming!
 const files=['l3-screen','l3-pressure'].map(node=>{
  const s=incoming.segments![node]!
  expect(requireLevel('level-03').nodeOptions[node]).toContain(s.hangup)
  return readFileSync('public/audio/'+clips[s.clip!].file).toString('base64')
 })
 expect(new Set(files).size).toBe(2)
})
