import { computed, inject, type InjectionKey } from 'vue'
import type { GameState } from '@/game/types'
import type { Extra } from '@/data/directory'
export const key: InjectionKey<{
  state: () => GameState
  name: () => Extra
  update: (values: Record<string, string[]>) => void
  send: (session: string, text: string) => void
  video: (id: string) => void
}> = Symbol('localApps')
export function useApp() {
  const api = inject(key)!
  const state = computed(api.state)
  const field = (k: string) => api.name() + '.' + k
  const values = (k: string) => state.value.personal.library[field(k)] ?? []
  const put = (k: string, items: string[]) =>
    api.update({ ...state.value.personal.library, [field(k)]: items.slice(0, 100) })
  const remember = (k: string, v: string) => put(k, [v, ...values(k).filter((x) => x !== v)])
  const toggle = (k: string, v: string) =>
    values(k).includes(v)
      ? put(
          k,
          values(k).filter((x) => x !== v),
        )
      : remember(k, v)
  const messages = (id: string) =>
    state.value.messages?.filter((m) => m.session === api.name() + ':' + id) ?? []
  function send(id: string, text: string) {
    if (text.trim()) api.send(api.name() + ':' + id, text.trim())
  }
  return { state, values, put, remember, toggle, messages, send, video: api.video }
}
