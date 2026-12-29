import { inventory, packages, packageStock } from '@/data/catalog'
import { fare } from './rail'
import { stages, booking, fleet } from '@/data/market'
import type { Entry } from './ledger'

export interface OrderInfo {
  sku?: string
  premium?: boolean
  vehicle?: string
  units?: number
  provider?: string
  rail?: { train: string; departure: number; cabin: number; seat: string }
  route?: [string, string]
}
// Simulated cancellation cutoffs, in seconds. Only ticketed services offer refunds.
const limits: Record<string, number> = { 美团: 600, 滴滴出行: 360, 淘宝: 3600, 电影票: 10 }
export function orderState(row: Entry, rows: Entry[], now: number) {
  const provider = row.provider ?? ''
  const local = row.sku && packages.has(row.sku) && provider !== "电影票"
  const schedule = local ? [[0,"处理中"],[60,"已完成"]] as [number,string][] : Object.prototype.hasOwnProperty.call(stages, provider)
    ? stages[provider]
    : undefined
  const age = Math.max(0, (now - row.time) / 1000)
  const refunded = rows.some((x) => x.refundOf === row.id)
  const cutoff = row.rail?.departure ?? row.time + (limits[provider] ?? (local ? 60 : 0)) * 1000
  const changing = row.exchangeReview && !row.exchangeReview.result
  const pending = changing || (row.review && !row.review.result)
  const review = row.review
  const elapsed = review ? now-review.time : 0
  const phase = !review ? '' : review.result ?? (elapsed>=86400000?'超时':elapsed<500?'已申请':elapsed>=1800 && review.reason!=='其他'?'已通过，等待到账':'审核中')
  const status = changing ? '改签审核中' : pending ? '退款审核中' : refunded && row.review && row.review.requested < fare(row)
    ? '部分退款到账' : refunded
    ? '已退款'
    : row.rail && now >= cutoff
      ? '已发车'
      : (schedule?.filter(([t]) => age >= t).pop()?.[1] ?? '已完成')
  const progress = provider === '滴滴出行' ? Math.min(1, Math.max(0, (age - 360) / 1440)) : 0
  return {
    status, phase,
    cutoff,
    progress,
    refundable: !!schedule && !row.changeOf && !pending && !refunded && row.amount > 0 && now >= row.time && now < cutoff,
  }
}
export function validSeat(r: NonNullable<OrderInfo['rail']>) {
  return (
    !!r &&
    Number.isSafeInteger(r.departure) &&
    Number.isInteger(r.cabin) &&
    booking.铁路12306.products.some((p) => p.name === r.train) &&
    /^[1-4][ABCDF]$/.test(r.seat) &&
    !!['ABCDF', 'ACDF', 'ACF'][r.cabin]?.includes(r.seat[1]!)
  )
}
export function remaining(sku: string, rows: Entry[]) {
  // 只在整单撤销时释放库存，少件补偿不等于退回整单。
  const refunded = new Map(rows.filter(r => r.refundOf).map(r => [r.refundOf, -r.amount]))
  return rows.reduce((count,r) => r.sku === sku && refunded.get(r.id) !== r.amount
    ? count - (r.units ?? 1) : count, (inventory.get(sku) ?? packageStock.get(sku))?.[1] ?? 0)
}

export function availableCars(key: string, rows: Entry[], now: number) {
  const occupied = rows.filter(x => x.vehicle === key && now < x.time + 1800000 && !rows.some(y => y.refundOf === x.id && y.amount === -x.amount))
  return (fleet.get(key)?.capacity ?? 0) - occupied.length
}

export function unavailable(offer: OrderInfo, rows: Entry[], now: number) {
  if (offer.vehicle !== undefined) {
    const car = fleet.get(offer.vehicle)
    const stops = booking.滴滴出行.locations
    const [a, b] = (offer.route ?? []).map(x => stops.indexOf(x))
    if (!car || offer.provider !== '滴滴出行' || a == null || b == null || a < 0 || b < 0 || a === b ||
        !('amount' in offer) || offer.amount !== car.price * Math.abs(a - b)) return '行程或价格已变更'
    if (availableCars(offer.vehicle, rows, now) <= 0) return '暂无可用车辆'
  }
  if (offer.sku !== undefined) {
    const option = packages.get(offer.sku)
    if (option && (!option.listed || offer.provider !== option.provider || (offer.units ?? 1) !== 1)) return '服务已下架或信息有误'
    const item = inventory.get(offer.sku) ?? packageStock.get(offer.sku)
    const qty = offer.units ?? 1
    if (!item || !Number.isSafeInteger(qty) || qty < 1 ||
        ('amount' in offer && offer.amount !== (item[0]+(offer.provider==='淘宝' && offer.premium ? 10 : 0))*qty)) return '商品信息已变更'
    if (qty > remaining(offer.sku, rows)) return '库存不足，请重新选择'
  }
  const r = offer.rail
  if (offer.provider !== '铁路12306') return r ? '车票信息错误' : ''
  if (!r || !validSeat(r)) return '请选择有效座位'
  if (now >= r.departure) return '列车已发车，请重新选车'
  const occupied = rows.some(
    (x) =>
      x.rail &&
      x.rail.train === r.train &&
      x.rail.departure === r.departure &&
      x.rail.cabin === r.cabin &&
      x.rail.seat === r.seat &&
      !rows.some((y) => y.refundOf === x.id),
  )
  return occupied ? '该座已售，请换座' : ''
}
export function bookedOrders(rows:Entry[],provider:string){
  return rows.filter(row=>row.provider===provider&&row.amount>0&&!row.changeOf).reverse()
}
export function dispatchTrack(row: Entry) {
  const [from, to] = row.route ?? ['上车点', '目的地']
  return [
    [0, '呼叫司机'],
    [60, '司机接单'],
    [240, '司机到达 ' + from],
    [360, '乘客上车'],
    [1800, '抵达 ' + to],
  ] as const
}
