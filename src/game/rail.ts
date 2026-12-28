import { booking } from '@/data/market'
import type { Entry } from './ledger'
import type { OrderInfo } from './orders'

const rail = booking.铁路12306
const day = 86_400_000
export const fare = (row: Entry) => row.amount + (row.fareChange ?? 0)
export function cancellationFee(row: Entry, now: number) {
  if (!row.rail) return 0
  const remaining = (row.rail.departure - now) / 3600000
  const rate = remaining >= 192 ? 0 : remaining >= 48 ? .05 : remaining >= 24 ? .1 : .2
  return Math.round(fare(row) * rate)
}
export function serviceTime(date: string, train: string) {
  const service = rail.products.find(p=>p.name===train)
  return service ? Date.parse(date+'T'+service.departure+':00+08:00') : NaN
}
export const serviceDate = (time:number) => new Date(time).toLocaleDateString('sv-SE',{timeZone:'Asia/Shanghai'})
export function changes(row: Entry) {
  const ticket = row.rail
  if (!ticket || row.exchangedFrom !== undefined) return []
  const distance = row.route ? Math.abs(rail.locations.indexOf(row.route[0]!) - rail.locations.indexOf(row.route[1]!)) : 0
  return rail.products.flatMap(service=>{
    const same = service.name===ticket.train
    if (!same && (!distance || row.route?.some(city=>!rail.locations.includes(city)))) return []
    const departure = same ? ticket.departure+day : serviceTime(serviceDate(ticket.departure),service.name)
    const next: NonNullable<OrderInfo['rail']> = {...ticket,train:service.name,departure}
    const amount = same ? row.amount : service.prices[ticket.cabin]! * distance
    const title = row.route ? ['铁路12306',row.route.join(' → '),serviceDate(departure),service.name,service.hint,service.options[ticket.cabin],ticket.seat].join(' · ') : row.title
    return [{next,amount,delta:amount-row.amount,title}]
  })
}
