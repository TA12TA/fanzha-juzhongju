import {it,expect} from 'vitest'
import {createInitialState,choose} from '@/game/engine'
import {transact,orderState,net,validLedger} from '@/game/ledger'
import {serviceTime,cancellationFee} from '@/game/rail'
import {parseSave} from '@/game/storage'
import {LEVELS,playableLevels,requireLevel} from '@/data/levels'
import {device} from '@/app/device'
import {output,silence,restoreMusic} from '@/app/output'
import {useSettings} from '@/app/settings'
import {stages} from '@/data/market'
const buy={type:'pay',provider:'淘宝',title:'测试',amount:39,id:'x'} as const
const initial=createInitialState()
function restore(s:typeof initial){
 const result=parseSave(JSON.parse(JSON.stringify(s)))
 if(!result||JSON.stringify(result.ledger)!==JSON.stringify(s.ledger)||result.node!==s.node||result.balance!==800-s.paidTotal-net(s.ledger)) throw Error('恢复或对账失败 '+s.node)
 return result
}
for(const level of playableLevels())it(level.meta.id+' 全分支与消费退款插入矩阵',()=>{
 const root=createInitialState(level.meta.id), paths:string[][]=[],nodes=new Set<string>(),edges=new Set<string>()
 function visit(s:typeof initial,path:string[]){
  nodes.add(s.node)
  for(const opt of level.nodeOptions[s.node]??[]){
   if(path.includes(opt))continue
   const next=choose(s,opt)
   expect(next.ok,opt).toBe(true)
   edges.add(s.node+'/'+opt)
   if(level.options[opt]?.effect?.reset)paths.push([...path,opt])
   else visit(next.state,[...path,opt])
  }
 }
 visit(root,[])
 expect(nodes.size).toBe(Object.keys(level.nodeOptions).length)
 expect(edges.size).toBe(Object.values(level.nodeOptions).flat().length)
 let cases=0,denied=0,charges=0
 for(const path of paths){
  let current=root
  for(const option of path){
   const next=choose(current,option).state
   expect(transact(current,{...buy,amount:current.balance+1},10)).toBe(current)
   if(next.paidTotal>current.paidTotal){
    const poor=restore(transact(current,{...buy,amount:current.balance},10))
    const fail=choose(poor,option)
    expect(fail).toMatchObject({ok:false,reason:'insufficient',state:poor})
    expect(choose(next,option).ok).toBe(false)
    expect(choose(restore(transact(poor,{type:'refund',id:'x'},20)),option).ok).toBe(true)
    charges++
   }
   current=next
  }
  expect(current).toEqual(root)
  for(let i=0;i<path.length;i++)for(let j=i;j<=path.length;j++){
   let s=root
   for(const [k,opt] of path.entries()){
    if(k===i){
     const paid=transact(s,buy,10)
     if((paid===s)!==(s.balance<39)||transact(paid,buy,11)!==paid)throw Error('扣款或幂等')
     s=restore(paid)
    }
    if(k===j&&s.ledger.length){
     const credit=transact(s,{type:'refund',id:'x'},20)
     if(credit.balance!==s.balance+39||transact(credit,{type:'refund',id:'x'},21)!==credit)throw Error('退款')
     s=restore(credit)
    }
    let next=choose(s,opt)
    if(!next.ok){
     if(next.reason!=='insufficient'||next.state!==s)throw Error(opt)
     denied++
     next=choose(restore(transact(s,{type:'refund',id:'x'},22)),opt)
     j===path.length||expect(k).toBeLessThan(j)
     if(!next.ok)throw Error('退款恢复失败')
     s=restore(next.state)
     for(const tail of path.slice(k+1))s=restore(choose(s,tail).state)
     break
    }
    s=restore(next.state)
   }
   if(s.balance!==800||s.node!==root.node||s.ledger.length)throw Error('重开')
   cases++
  }
 }
 console.log('matrix',level.meta.id,nodes.size,edges.size,paths.length,cases,denied,charges)
},30000)
it('配置增加双路汇合节点',()=>{
 const base=requireLevel('level-01')
 const extra={...base,meta:{...base.meta,id:'level-97' as const},nodes:{...base.nodes,check:{...base.nodes.invite,id:'check'}},options:{...base.options,start:{...base.options.start,to:'check'},verify:{...base.options.start,id:'verify',to:'group'},defer:{...base.options.start,id:'defer',to:'invite'}},nodeOptions:{...base.nodeOptions,check:['verify','defer']}}
 LEVELS.push(extra)
 try{for(const branch of [['verify'],['defer','enter-group']]){
  let s=createInitialState(extra.meta.id)
  for(const id of ['start',...branch,'report-group','review','restart']){
    const choice=choose(s,id);expect(choice.ok).toBe(true);s=restore(choice.state)
  }
  expect(s).toEqual(createInitialState(extra.meta.id))
 }}finally{LEVELS.pop()}
})
const time=serviceTime('2031-05-05','G101'), hour=3600000
function ticket(train='G101',amount=55,id='x'){
 return {...buy,id,provider:'铁路12306',amount,route:['北京南','天津'] as [string,string],rail:{train,departure:serviceTime('2031-05-05',train),seat:'1A',cabin:0}}
}
const sale=transact(initial,ticket(),time-200*hour)
it("拒绝未通过改签清算却伪造到账的存档",()=>{
 const pending={...sale.ledger[0]!,exchangeReview:{train:"G189",time:time-hour}}
 expect(validLedger([pending])).toBe(true)
 const invalid=JSON.parse(JSON.stringify(pending))
 invalid.exchangeReview.result="到账"
 expect(validLedger([invalid])).toBe(false)
})
it.each([[192,0],[191,3],[48,3],[47,6],[24,6],[23,11]])('退票边界 %ih',(hours,fee)=>{
 expect(cancellationFee(sale.ledger[0]!,time-hours*hour)).toBe(fee)
})
it('跨车次补差、退差、手续费、冲突及余额限制',()=>{
 const exchange={type:'exchange',train:'G189',id:'x'} as const
 const now=time-hour
 const pending=restore(transact(sale,exchange,now))
 expect(pending.balance).toBe(sale.balance)
 expect(transact(pending,exchange,now)).toBe(pending)
 const settle={type:'settle',id:'x'} as const
 expect(transact(pending,settle,now+2999)).toBe(pending)
 const more=restore(transact(pending,settle,now+3000))
 expect(transact(more,settle,now+4000)).toBe(more)
 const conflict=transact(pending,ticket('G189',62,'y'),now)
 expect(transact(conflict,settle,now+3000).ledger[0]?.exchangeReview?.result).toBe('拒绝')
 expect(transact(pending,settle,time).ledger[0]?.exchangeReview?.result).toBe('超时')
 expect(more.balance).toBe(738)
 expect(transact(more,exchange,now)).toBe(more)
 expect(restore(transact(more,{type:'refund',id:'x'},now)).balance).toBe(788)
 const other=transact(initial,ticket('G189',62,'y'),now)
 const cheaper=restore(transact(other,{...exchange,id:'y',train:'G101'},now))
 expect(cheaper.balance).toBe(738)
 expect(restore(transact(cheaper,{type:'settle',id:'y'},now+3000)).balance).toBe(745)
 for(const s of [transact(sale,ticket('G189',62,'y'),now),transact(sale,{...buy,id:'z',amount:745},now)])expect(transact(s,exchange,now)).toBe(s)
 expect(transact(sale,exchange,time)).toBe(sale)
 expect(transact(sale,{type:'refund',id:'x'},time)).toBe(sale)
})
for(const provider of ['美团','淘宝','滴滴出行','电影票'])it(provider+' 履约、退费与超时',()=>{
 const s=transact(initial,{...buy,provider},10)
 for(const [seconds,status] of stages[provider]!)expect(orderState(s.ledger[0]!,s.ledger,10+seconds*1000).status).toBe(status)
 const apply={type:'apply',id:'x',reason:'少件',amount:15} as const
 const pending=restore(transact(s,apply,11))
 for(const [delta,phase] of [[0,'已申请'],[500,'审核中'],[1800,'已通过，等待到账']] as const)expect(orderState(pending.ledger[0]!,pending.ledger,11+delta).phase).toBe(phase)
 expect(transact(pending,apply,13)).toBe(pending)
 const settle={type:'settle',id:'x'} as const
 for(const [source,delay,result] of [[pending,3000,'到账'],[pending,86400000,'超时'],[transact(s,{...apply,reason:'其他'},11),3000,'拒绝']] as const){
  const end=restore(transact(source,settle,11+delay))
  expect(end.ledger[0]?.review?.result).toBe(result)
  expect(end.balance).toBe(result==='到账'?776:761)
  expect(transact(end,settle,12+delay)).toBe(end)
 }
})
it('六类音源有序切换 × 声音 × 勿扰 × 音量',async()=>{
 const buses=['line','line','line','music','video','effect'] as const
 const {settings,setSound}=useSettings()
 const prior=[settings.value.sound,device.quiet,device.volume] as const
 function audio(){return Object.assign(new EventTarget(),{paused:true,isConnected:true,play(){this.paused=false;return Promise.resolve()},pause(){this.paused=true}}) as unknown as HTMLMediaElement}
 let cases=0
 try{
 for(const sound of [true,false])for(const quiet of [true,false])for(const volume of [0,37,100])for(const a of buses)for(const b of buses){
   setSound(sound);device.quiet=quiet;device.volume=volume
   const first=audio(),second=audio()
   await output(a,first)
   const blocked=a==='line'&&b!=='line'
   if(blocked)await expect(output(b,second)).rejects.toMatchObject({name:'AbortError'})
   else await output(b,second)
   expect(second.paused).toBe(blocked)
   expect(first.paused).toBe(a===b||b==='line'||(a==='music'&&b==='video')||(a==='video'&&b==='music'))
   const active=blocked?first:second
   expect(active.volume).toBeCloseTo(sound&&!quiet?volume/100*((blocked?a:b)==='line'?0.55:a==='effect'&&(b==='music'||b==='video')?0.32:1):0)
   silence(second);restoreMusic()
   if(a==='music'&&b==='line')expect(first.paused).toBe(false)
   silence(first);cases++
 }
 expect(cases).toBe(432)
 }finally{setSound(prior[0]);device.quiet=prior[1];device.volume=prior[2]}
})
