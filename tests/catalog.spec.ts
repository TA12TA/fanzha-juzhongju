import { expect, it } from 'vitest'
import { inventory } from '@/data/catalog'
import { SHOP_PRODUCTS } from '@/data/shop'
import { booking } from '@/data/market'
import { createInitialState } from '@/game/engine'
import { remaining } from '@/game/orders'
import { transact } from '@/game/ledger'
import { parseSave } from '@/game/storage'

for (const [sku, [amount, stock]] of inventory) {
  it(sku+' 目录价格、库存、恢复与撤销', () => {
    const food = sku.startsWith('meal-')
    const [, i, j] = sku.split('-')
    expect(food ? booking.美团.products[Number(i)]!.prices[Number(j)] :
      SHOP_PRODUCTS.find(p => p.id === sku)?.price).toBe(amount)
    const s = createInitialState()
    const pay = {type:'pay', id:'sku1', sku, amount, title:sku, provider:food?'美团':'淘宝'} as const
    expect(transact(s,{...pay,amount:1},1000)).toBe(s)
    expect(transact(s,{...pay,units:stock+1,amount:amount*(stock+1)},1000)).toBe(s)
    const paid = parseSave(JSON.parse(JSON.stringify(transact(s,pay,1000))))!
    expect(paid.balance).toBe(800-amount)
    expect(remaining(sku,paid.ledger)).toBe(stock-1)
    const back = transact(paid,{type:'refund',id:pay.id},2000)
    expect(back.balance).toBe(800)
    expect(remaining(sku,back.ledger)).toBe(stock)
  })
}

it('少件补偿不会把整批商品放回可售库存', () => {
  const sku = 'meal-0-0'
  const paid = transact(createInitialState(), {
    type:'pay', id:'meal', title:'双份餐', provider:'美团', amount:36, units:2, sku,
  },1000)
  const review = transact(paid,{type:'apply',id:'meal',reason:'少件',amount:9},1100)
  const settled = transact(review,{type:'settle',id:'meal'},6000)
  expect(settled.balance).toBe(773)
  expect(remaining(sku,settled.ledger)).toBe(6)
})
