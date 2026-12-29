export interface Personal {
  library: Record<string, string[]>
  notes: string[]
  events: { date: string; text: string }[]
  photos: { index: number; time: number; src?: string }[]
  calls: { number: string; time: number; seconds?:number;direction?:'in'|'missed'|'out' }[]
  installed: boolean
  timer: boolean
  alarm: number
}
export function personal(raw?: Partial<Personal> | null): Personal {
  return {
    library: Object.fromEntries(
      Object.entries(raw?.library ?? {}).filter(
        ([, items]) => Array.isArray(items) && items.every((s) => typeof s === 'string'),
      ),
    ),
    notes: Array.isArray(raw?.notes) ? raw.notes.filter((x) => typeof x === 'string') : [],
    events: Array.isArray(raw?.events)
      ? raw.events.filter((x) => x && typeof x.date === 'string' && typeof x.text === 'string')
      : [],
    photos: Array.isArray(raw?.photos)
      ? raw.photos.filter((x) => x && Number.isInteger(x.index) && Number.isFinite(x.time))
      : [],
    calls: Array.isArray(raw?.calls)
      ? raw.calls.filter((x) => x && typeof x.number === 'string' && Number.isFinite(x.time))
      : [],
    installed: raw?.installed === true,
    timer: raw?.timer === true,
    alarm: typeof raw?.alarm === 'number' && Number.isFinite(raw.alarm) ? raw.alarm : 0,
  }
}
