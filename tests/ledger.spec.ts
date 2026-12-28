import { expect, it } from 'vitest'
import { choose, createInitialState, isStateConsistent } from '@/game/engine'
import { transact, validLedger } from '@/game/ledger'
import { parseSave } from '@/game/storage'
import { buildDebrief } from '@/game/debrief'
import type { GameState } from '@/game/types'
import { connection } from '@/game/call'

function run(state: GameState, path: string) {
  for (const option of path.split(' ')) {
    const result = choose(state, option)
    if (!result.ok) throw new Error(option)
    state = result.state
    expect(isStateConsistent(state)).toBe(true)
    expect(parseSave(JSON.parse(JSON.stringify(state)))).toEqual(state)
  }
  return state
}
const pay = { type: 'pay', provider:'淘宝',title: '淘宝 · 商品', amount: 39, id: 'order1' } as const
const first = 'start enter-group accept-task confirm-100'
const last = 'continue-task accept-extra confirm-300'
it.each([
  ['level-01', first, last, 700, 130, 400],
  [
    'level-02',
    'start l2-cooperate l2-confirm-200',
    'l2-continue l2-accept-300 l2-confirm-300',
    600,
    199,
    300,
  ],
  [
    'level-03',
    'start l3-cooperate l3-share-screen l3-confirm-500',
    'l3-continue l3-accept-300 l3-confirm-300',
    300,
    0,
    0,
  ],
] as const)('%s 余额与平台展示分离', (level, a, b, mid, display, end) => {
  const start = createInitialState(level)
  expect(start.balance).toBe(800)
  const s = run(start, a)
  expect([s.balance, s.platformDisplayed]).toEqual([mid, display])
  expect(run(s, b).balance).toBe(end)
})
it('消费、退款、领取不可重复，坏账不能恢复', () => {
  const a = transact(createInitialState(), pay)
  expect(a.balance).toBe(761)
  expect(transact(a, pay)).toBe(a)
  const refund = { type: 'refund', id: pay.id } as const
  const b = transact(a, refund)
  expect(b.balance).toBe(800)
  expect(transact(b, refund)).toBe(b)
  const c = transact(b, { type: 'gift' })
  expect(c.balance).toBe(808)
  expect(transact(c, { type: 'gift' })).toBe(c)
  expect(validLedger([...a.ledger, ...a.ledger])).toBe(false)
  expect(parseSave({ ...a, balance: 800 })).toBeNull()
})
it('日常净支出和诈骗损失分开复盘', () => {
  const s = run(transact(createInitialState(), pay), first + ' ' + last)
  expect(s.balance).toBe(361)
  expect(buildDebrief(s).summary).toContain('日常净支出 39 元，诈骗损失 400 元')
  expect(run(s, 'review restart')).toEqual(createInitialState())
})
it('钱不够时无订单，第三关可以取消止损', () => {
  const a = transact(createInitialState('level-03'), pay)
  expect(transact(a, { ...pay, id: '2', amount: 800 })).toBe(a)
  const s = run(a, 'start l3-cooperate l3-share-screen l3-confirm-500 l3-continue l3-accept-300')
  expect(choose(s, 'l3-confirm-300')).toMatchObject({ ok: false, reason: 'insufficient', state: s })
  expect(run(s, 'l3-cancel-300').balance).toBe(261)
})
it('报警与亲属号码路由', () => {
  expect(['110', '96110', '661', '000'].map(connection)).toEqual(['help', 'help', 'mom', 'busy'])
})
