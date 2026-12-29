import { it, expect, describe } from 'vitest'
import { LEVELS, requireLevel, playableLevels } from '@/data/levels'
import { choose, createInitialState } from '@/game/engine'
import { transact, orderState } from '@/game/ledger'
import { bookedOrders, unavailable } from '@/game/orders'
import { parseSave } from '@/game/storage'
import { sceneForNode, startOptionOf } from '@/app/navigation'
import { mount } from '@vue/test-utils'
import IntroScene from '@/scenes/IntroScene.vue'

const start = createInitialState()
const t = Date.UTC(2026, 0, 1)
const ride = {
  type: 'pay',
  title: '内容可改名',
  amount: 20,
  id: 'a',
  provider: '滴滴出行',
} as const
const ticket = {
  ...ride,
  provider: '铁路12306',
  rail: { train: 'G101', departure: t + 80000, cabin: 0, seat: '1A' },
}
const refund = { type: 'refund', id: ride.id } as const
describe('订单约束', () => {
  it.each([
    ['美团', 600],
    ['滴滴出行', 360],
    ['淘宝', 3600],
    ['电影票', 10],
  ] as const)('%s 精确截止且不可重复退款', (provider, seconds) => {
    const state = transact(start, { ...ride, provider }, t)
    const last = t + 1000 * seconds
    expect(transact(state, refund, last)).toBe(state)
    const returned = transact(state, refund, last - 1)
    expect(returned.balance).toBe(800)
    expect(transact(returned, refund, last - 1)).toBe(returned)
    expect(parseSave(JSON.parse(JSON.stringify(returned)))).toEqual(returned)
  })
  it('不解析显示标题或给普通转账退款', () => {
    const s = transact(start, { ...ride, provider: '微信', title: '淘宝 · 伪装的订单' }, t)
    expect(transact(s, refund, t + 1)).toBe(s)
  })
  it('购票占座、跨刷新冲突、其他席别独立、退票释放', () => {
    const s = parseSave(JSON.parse(JSON.stringify(transact(start, ticket, t))))!
    expect(s.balance).toBe(780)
    expect(transact(s, { ...ticket, id: 'b' }, t + 1)).toBe(s)
    expect(
      transact(s, { ...ticket, id: 'b', rail: { ...ticket.rail, cabin: 1 } }, t + 1).balance,
    ).toBe(760)
    expect(unavailable(ticket, s.ledger, t + 1)).toContain('已售')
    expect(unavailable(ticket, transact(s, refund, t + 2).ledger, t + 3)).toBe('')
  })
  it('发车时停止购买及退票，已发车票据可查', () => {
    const d = ticket.rail.departure
    const s = transact(start, ticket, t)
    expect(transact(start, ticket, d)).toBe(start)
    expect(transact(s, refund, d)).toBe(s)
    expect(orderState(s.ledger[0]!, s.ledger, d).status).toBe('已发车')
  })
  it('拒绝不存在的座位、不足金额和重复订单', () => {
    expect(transact(start, { ...ticket, rail: { ...ticket.rail, seat: '9Z' } }, t)).toBe(start)
    expect(transact(start, { ...ticket, amount: 801 }, t)).toBe(start)
    const s = transact(start, ride, t)
    expect(transact(s, ride, t + 1)).toBe(s)
  })
  it('按时间计算派单、出发、途中和抵达', () => {
    const s = transact(start, ride, t)
    const at = (n: number) => orderState(s.ledger[0]!, s.ledger, t + n * 1000)
    expect([0, 60, 360, 1800].map((n) => at(n).status)).toEqual([
      '正在叫车',
      '司机已接单',
      '行程中',
      '已到达',
    ])
    expect(at(1080).progress).toBe(0.5)
  })
})
it('新增同结构关卡数据可使用原锁屏、路由、引擎和存档', () => {
  const base = requireLevel('level-01')
  const extra = {
    ...base,
    meta: { ...base.meta, id: 'level-99' as const, title: '数据扩展演练', order: 99 },
  }
  LEVELS.push(extra)
  try {
    expect(playableLevels()).toContain(extra)
    const s = createInitialState(extra.meta.id)
    const vm = mount(IntroScene, { props: { level: extra } })
    expect(vm.text()).not.toContain(extra.meta.title)
    expect(vm.get('.lock').attributes('data-slot')).toBe(extra.meta.ordinal)
    vm.unmount()
    const next = choose(s, startOptionOf(extra)!)
    expect(next.ok).toBe(true)
    expect(sceneForNode(extra, next.state.node)).toBe('chat')
    expect(parseSave(JSON.parse(JSON.stringify(next.state)))?.levelId).toBe(extra.meta.id)
  } finally {
    LEVELS.pop()
  }
})

it.each([ride,ticket,{...ride,provider:'美团'}])('退款不应出现在独立订单列表 $provider',offer=>{
 const order=transact(start,offer,t)
 const restored=transact(order,refund,t+1)
 const list=bookedOrders(restored.ledger,offer.provider)
 expect(list).toEqual(order.ledger)
 expect(orderState(list[0]!,restored.ledger,t+2).status).toBe('已退款')
})
