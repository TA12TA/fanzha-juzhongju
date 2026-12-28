import { computed, shallowRef, watch, nextTick, type Ref } from 'vue'
import { MAX_KEPT, type PhoneNotification } from './notifications'

/** Keep evicted cards in the current reading session only. Storage stays bounded. */
export function useNoticeViewport(
  history: Readonly<Ref<PhoneNotification[]>>,
  shade: Ref<boolean>,
  box: Ref<HTMLElement | undefined>,
) {
  const retained = shallowRef<PhoneNotification[]>([])
  const cards = computed(() => [...history.value, ...retained.value])
  function reset() { retained.value = [] }
  function onScroll() { if ((box.value?.scrollTop ?? 0) < 4 && retained.value.length) reset() }
  function forget(id:number) { retained.value = retained.value.filter(item => item.id !== id) }
  watch(shade, reset)
  watch(history, async (current, previous) => {
    if (!current.length) { reset(); return }
    const el = box.value
    if (!shade.value || !el || el.scrollTop < 4) return
    // Only automatic FIFO eviction should be deferred. User deletions stay immediate.
    if (current[0]!.id <= (previous[0]?.id ?? 0)) return
    const top = el.getBoundingClientRect().top
    const anchor = [...el.querySelectorAll('.entry')].find(node => node.getBoundingClientRect().bottom > top)
    if (!anchor) return
    const before = anchor.getBoundingClientRect().top
    const oldest = current[current.length - 1]!.id
    const expired = previous.filter(item => item.id < oldest)
    if (expired.length) retained.value = [...expired, ...retained.value].slice(0, MAX_KEPT)
    await nextTick()
    if (anchor.isConnected && el === box.value) el.scrollTop += anchor.getBoundingClientRect().top - before
  })
  return { cards, forget, onScroll }
}
