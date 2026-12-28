import {expect,it} from 'vitest'
import {optionsFor,packages,packageStock} from '@/data/catalog'
import {createInitialState} from '@/game/engine'
import {transact} from '@/game/ledger'
import {orderState,remaining} from '@/game/orders'
import {parseSave} from '@/game/storage'

for(const {sku,provider,amount,title,listed} of packages.values()){
  it(sku+' 上架、库存、支付、恢复及退款时限',()=>{
    const s=createInitialState()
    const action={type:'pay',sku,amount,title,provider,id:'a'} as const
    const stock=packageStock.get(sku)![1]
    expect(optionsFor(provider).some(x=>x.sku===sku)).toBe(listed)
    expect(transact(s,{...action,amount:1},1000)).toBe(s)
    expect(transact(s,{...action,provider:'其他'},1000)).toBe(s)
    const paid=transact(s,action,1000)
    if(!listed||!stock){expect(paid).toBe(s);return}
    expect(paid.balance).toBe(800-amount)
    expect(transact(paid,action,1001)).toBe(paid)
    const saved=parseSave(JSON.parse(JSON.stringify(paid)))!
    expect(saved.balance).toBe(paid.balance)
    expect(remaining(sku,saved.ledger)).toBe(stock-1)
    const cancel={type:'refund',id:'a'} as const
    const cutoff=provider==='电影票'?11000:61000
    expect(orderState(saved.ledger[0]!,saved.ledger,cutoff).status).toBe(provider==='电影票'?'已出票':'已完成')
    expect(transact(saved,cancel,cutoff)).toBe(saved)
    const refund=transact(saved,cancel,cutoff-1)
    expect(refund.balance).toBe(800)
    expect(remaining(sku,refund.ledger)).toBe(stock)
    expect(transact(refund,cancel,cutoff)).toBe(refund)
    const retry={...action,id:'b'}
    expect(transact(refund,retry,cutoff+1).balance).toBe(800-amount)
    const low=transact(s,{type:'pay',amount:801-amount,title:'支出',id:'c'},10)
    expect(transact(low,action,1000)).toBe(low)
  })
}
