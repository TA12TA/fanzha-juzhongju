import { changes, fare, cancellationFee } from './rail'
import { orderState, unavailable, validSeat, type OrderInfo } from './orders'
export { orderState } from './orders'
import type { GameState } from './types'

export interface Entry extends OrderInfo {
  id: string
  title: string
  amount: number // 正数为支出，负数为入账
  time: number
  refundOf?: string
  exchangeReview?: {train:string; time:number; result?: "拒绝"|"超时"}
  exchangedFrom?: number
  fareChange?: number
  changeOf?: string
  review?: { requested: number; time: number; reason: '少件'|'取消'|'其他'; fee?: number; result?: '到账'|'拒绝'|'超时' }
}
export type Action =
  | ({ type: 'pay'; id: string; title: string; amount: number } & OrderInfo)
  | { type: 'refund'; id: string }
  | { type: 'apply'; id: string; amount: number; reason: NonNullable<Entry['review']>['reason'] }
  | { type: 'settle'; id: string } | { type: 'exchange'; id: string; train?: string }
  | { type: 'gift' }

export function validLedger(rows: Entry[]) {
  if (!Array.isArray(rows)) return false
  const seen = new Map<string, Entry>()
  for (const row of rows) {
    if (
      !row ||
      typeof row.id !== 'string' ||
      !row.id ||
      seen.has(row.id) ||
      typeof row.title !== 'string' ||
      !Number.isSafeInteger(row.time) ||
      !Number.isSafeInteger(row.amount) ||
      (row.provider !== undefined && typeof row.provider !== 'string') ||
      (row.rail !== undefined && (!validSeat(row.rail) || row.provider !== '铁路12306')) ||
      (row.route !== undefined &&
        (!Array.isArray(row.route) ||
          row.route.length !== 2 ||
          row.route.some((x) => typeof x !== 'string'))) ||
      !row.amount
    )
      return false
    const change = row.exchangeReview
    if (change !== undefined && (!change || !row.rail || row.exchangedFrom !== undefined ||
      !Number.isSafeInteger(change.time) || change.time < row.time ||
      !changes(row).some(q=>q.next.train===change.train) ||
      (change.result !== undefined && !['拒绝','超时'].includes(change.result)))) return false
    const r = row.review
    if (r !== undefined && (!r || !Number.isSafeInteger(r.time) || r.time < row.time ||
      !Number.isSafeInteger(r.requested) || r.requested < 1 || r.requested > fare(row) ||
      !['取消','少件','其他'].includes(r.reason) ||
      (r.result !== undefined && !['到账','拒绝','超时'].includes(r.result)))) return false
    if (row.exchangedFrom !== undefined && (!row.rail || !Number.isSafeInteger(row.exchangedFrom))) return false
    if (row.fareChange !== undefined && (row.exchangedFrom===undefined || !Number.isSafeInteger(row.fareChange) || fare(row)<=0)) return false
    if (r?.fee !== undefined && (!Number.isSafeInteger(r.fee) || r.fee<0 || r.fee>=r.requested || r.fee!==cancellationFee(row,r.time))) return false
    if (row.changeOf !== undefined) {
      const original=seen.get(row.changeOf)
      if (!original?.rail || row.rail || row.refundOf || row.review || original.fareChange!==row.amount || row.id!=='change:'+original.id) return false
    } else if (row.refundOf) {
      const original = seen.get(row.refundOf)
      if (
        !original ||
        original.amount <= 0 ||
        (original.review && original.review.result !== '到账') ||
        (original.review
          ? row.amount !== -original.review.requested + (original.review.fee ?? 0)
          : row.amount !== -fare(original) && row.amount !== -fare(original) + cancellationFee(original,row.time)) ||
        row.id !== 'refund:' + original.id
      )
        return false
    } else if (
      row.id === 'gift' ? row.amount !== -8 : row.amount < 0 || row.id.startsWith('refund:') || row.id.startsWith('change:')
    )
      return false
    seen.set(row.id, row)
  }
  return rows.every(x => !x.fareChange || seen.get('change:'+x.id)?.changeOf===x.id) && rows.every(x => x.review?.result !== '到账' || seen.get('refund:'+x.id)?.refundOf === x.id)
}

export function net(rows: Entry[]) {
  return rows.reduce((sum, row) => sum + row.amount, 0)
}

export function transact(state: GameState, action: Action, time = Date.now()): GameState {
  let row: Entry
  if (action.type === 'apply' || action.type === 'exchange' || action.type === 'settle') {
    const order = state.ledger.find(x => x.id === action.id)
    if (!order) return state
    const replace = (next: Entry, credit?: Entry) => {
      const ledger = state.ledger.map(x => x === order ? next : x)
      if (credit) ledger.push(credit)
      return validLedger(ledger) ? {...state,ledger,balance: state.balance - (credit?.amount ?? 0)} : state
    }
    if (action.type === 'settle') {
      const change = order.exchangeReview
      if (change && !change.result) {
        if (time < change.time + 3000) return state
        const quote = changes(order).find(q=>q.next.train===change.train)
        const expired = time-change.time>=86400000 || time>=order.rail!.departure
        if (expired || !quote || quote.delta>state.balance ||
            unavailable({provider:order.provider,rail:quote.next},state.ledger,time))
          return replace({...order,exchangeReview:{...change,result:expired?'超时':'拒绝'}})
        const adjustment = quote.delta ? {
          id:'change:'+order.id, changeOf:order.id, title:'改签差价 · '+quote.next.train,
          amount:quote.delta, time, provider:order.provider
        } : undefined
        return replace({...order,exchangeReview:undefined,rail:quote.next,exchangedFrom:order.rail!.departure,
          fareChange:quote.delta,title:quote.title,review:undefined},adjustment)
      }
      const r = order.review
      if (!r || r.result || time < r.time + 3000) return state
      if (time-r.time>=86400000) return replace({...order,review:{...r,result:'超时'}})
      if (r.reason === '其他') return replace({...order,review:{...r,result:'拒绝'}})
      return replace({...order,review:{...r,result:'到账'}},{
        id:'refund:'+order.id, refundOf:order.id, provider:order.provider,
        amount:-r.requested+(r.fee??0), title:'退款 · '+order.title, time
      })
    }
    if (!orderState(order,state.ledger,time).refundable) return state
    if (action.type === 'exchange') {
      if (!order.rail || order.exchangedFrom !== undefined) return state
      const quote = changes(order).find(q=>q.next.train===(action.train??order.rail?.train))
      if (!quote || quote.delta>state.balance || unavailable({provider:order.provider,rail:quote.next},state.ledger,time)) return state
      if (quote.delta) return replace({...order,exchangeReview:{train:quote.next.train,time}})
      return replace({...order,rail:quote.next,exchangedFrom:order.rail.departure,title:quote.title,review:undefined,exchangeReview:undefined})
    }
    if (action.type !== 'apply' || (order.rail && action.amount !== fare(order))) return state
    return replace({...order,review:{time,reason:action.reason,requested:action.amount,fee:cancellationFee(order,time)}})
  }
  if (action.type === 'refund') {
    const order = state.ledger.find((x) => x.id === action.id)
    if (!order || !orderState(order, state.ledger, time).refundable) return state
    // Immediate credits preserve the original receipt. Customer applications use apply/settle.
    row = {
      id: 'refund:' + order.id,
      refundOf: order.id,
      provider: order.provider,
      title: '退款 · ' + order.title,
      amount: -fare(order) + cancellationFee(order,time),
      time,
    }
  } else if (action.type === 'gift') {
    row = { id: 'gift', title: '家庭红包', amount: -8, time }
  } else {
    if ('exchangeReview' in action || 'fareChange' in action || 'changeOf' in action || 'review' in action || 'refundOf' in action || 'exchangedFrom' in action) return state
    if (action.amount <= 0 || action.amount > state.balance || action.id === 'gift') return state
    if (unavailable(action, state.ledger, time)) return state
    const { type: _, ...details } = action
    row = { ...details, provider: action.provider ?? '其他', time }
  }
  const ledger = [...state.ledger, row]
  if (!validLedger(ledger)) return state
  let personal =
    row.provider === '应用商店' ? { ...state.personal, installed: true } : state.personal
  if (action.type === 'pay' && row.provider === '淘宝' && row.sku && personal.library.cart?.includes(row.sku)) {
    const cart = personal.library.cart.filter(id => id !== row.sku)
    personal = { ...personal, library: { ...personal.library, cart } }
  }
  return { ...state, personal, ledger, balance: state.balance - row.amount }
}

export function receipt(row: Entry) {
  return row.title + ' · ' + (row.amount > 0 ? '支出' : '到账') + Math.abs(row.amount) + '元'
}
