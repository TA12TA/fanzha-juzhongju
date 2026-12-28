import { describe, it, expect } from 'vitest'
import { connection } from '@/game/call'
import { RECENT_CALLS } from '@/data/phone'
import { clips, effects } from '@/data/audio'
import { createInitialState } from '@/game/engine'
import { parseSave } from '@/game/storage'
import { transact, orderState } from '@/game/ledger'
import { booking } from '@/data/market'
import { useNotifications } from '@/app/notifications'
import { readFileSync } from 'node:fs'

describe('应用互通', () => {
  it.each(Object.keys(booking))('%s 扣款、重载、退款及重复提交', (name) => {
    const state = createInitialState()
    const pay = {
      type: 'pay',
      provider: name,
      ...(name === '铁路12306'
        ? { rail: { train: 'G101', departure: Date.now() + 86400000, cabin: 0, seat: '1A' } }
        : {}),
      title: '测试',
      id: '123',
      amount: 55,
    } as const
    const paid = transact(state, pay, 100)
    const loaded = parseSave(JSON.parse(JSON.stringify(paid)))!
    expect(loaded.balance).toBe(745)
    expect(transact(loaded, pay)).toBe(loaded)
    const row = loaded.ledger[0]!
    expect(orderState(row, loaded.ledger, 100).status).not.toBe(
      orderState(row, loaded.ledger, 4000100).status,
    )
    const refund = transact(loaded, { type: 'refund', id: row.id }, 200)
    expect(orderState(row, refund.ledger, 4000100).status).toBe('已退款')
    expect(refund.balance).toBe(800)
    expect(transact(refund, { type: 'refund', id: row.id })).toBe(refund)
  })
  it('独立联系人和音效资源', () => {
    expect(RECENT_CALLS.map((x) => connection(x.number))).toEqual([
      'mom',
      'campus',
      'shop',
      'parcel',
    ])
    expect(connection('00')).toBe('invalid')
    expect(connection('1234567')).toBe('unanswered')
    const files = [
      ...Object.values(clips).map((x) => x.file),
      ...Object.values(effects).map((x) => x + '.wav'),
    ]
    expect(
      new Set(files.map((f) => readFileSync('public/audio/' + f).toString('base64'))).size,
    ).toBe(files.length)
  })
  it('高频通知上限、深链与持久化', () => {
    const n = useNotifications('test:round2')
    for (let i = 0; i < 100; i++)
      n.push({ title: '订单', kind: 'message', body: String(i), order: 'ticket' + i })
    expect(n.history.value).toHaveLength(30)
    expect(n.history.value[0]?.order).toBe('ticket99')
    n.history.value[1]!.read = true
    n.remove(n.history.value[0]!.id)
    n.dispose()
    const restored = useNotifications('test:round2')
    expect(restored.history.value[0]).toMatchObject({ order: 'ticket98', read: true })
    restored.clear()
    restored.dispose()
  })
})
