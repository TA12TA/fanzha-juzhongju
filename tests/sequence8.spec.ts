import {it,expect} from 'vitest'
import {playableLevels} from '@/data/levels'
import {createInitialState,choose} from '@/game/engine'
import {transact,net} from '@/game/ledger'
import {parseSave} from '@/game/storage'
import {device,online,toggle} from '@/app/device'
import {useNotifications} from '@/app/notifications'
import {effectScope} from 'vue'

for(const level of playableLevels())it(level.meta.id+' 随机操作含断网、重复、刷新、退单及结局返回',()=>{
 const original={...device}
 const scope=effectScope()
 const queue=scope.run(()=>useNotifications())!
 try{
  for(let seed=20261228;seed<20261260;seed++){
   let x=seed
   const pick=(n:number)=>Math.floor(((x=(Math.imul(x,1664525)+1013904223)>>>0)/4294967296)*n)
   let state=createInitialState(level.meta.id)
   Object.assign(device,original)
   for(let step=0;step<64;step++){
    const at=1000+step*1000, action=pick(9)
    const context=seed+' step '+step
    if(action<2)toggle((['wifi','data','airplane'] as const)[pick(3)]!)
    else if(action===2){
     const item={title:'订单',body:context,target:'sms' as const,kind:'message' as const}
     queue.push(item);queue.push(item)
     expect(queue.history.value.filter(n=>n.body===context),context).toHaveLength(1)
    }else if(action===3){
     const row=state.ledger.find(r=>r.amount>0&&!state.ledger.some(q=>q.refundOf===r.id))
     if(row&&online.value){
      const cmd={type:'refund' as const,id:row.id}
      const next=transact(state,cmd,at)
      expect(next.balance,context).toBe(state.balance+row.amount)
      expect(transact(next,cmd,at),context).toBe(next)
      state=next
     }
    }else if(action===4||action===5){
     const cmd={type:'pay' as const,amount:[1,99,200,800][pick(4)]!,title:'餐费',provider:'美团',id:'seq'+step}
     if(online.value){
      const next=transact(state,cmd,at)
      expect(next.balance,context).toBe(state.balance-(state.balance>=cmd.amount?cmd.amount:0))
      expect(transact(next,cmd,at),context).toBe(next)
      state=next
     }
    }else if(action===6){
     const copy=parseSave(JSON.parse(JSON.stringify(state)))
     expect(copy?.balance,context).toBe(state.balance)
     state=copy!
    }else{
     const options=level.nodeOptions[state.node]!
     const exits=options.map(id=>choose(state,id)).filter(r=>r.ok)
     expect(exits.length,context).toBeGreaterThan(0)
     state=exits[pick(exits.length)]!.state
    }
    expect(state.balance,context).toBe(800-state.paidTotal-net(state.ledger))
    expect(state.balance,context).toBeGreaterThanOrEqual(0)
   }
  }
 }finally{Object.assign(device,original);scope.stop()}
},30000)
