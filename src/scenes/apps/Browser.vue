<script setup lang="ts">
import { computed, ref } from 'vue'
import { posts } from '@/data/directory'
import { useApp } from './context'
const { remember, toggle, values, put } = useApp()
const tab = ref('首页'),
  id = ref(''),
  q = ref(''),
  term = ref('')
const article = computed(() => posts[Number(id.value)]!)
const results = computed(() =>
  tab.value === '首页'
    ? posts.map((_, i) => String(i)).filter((i) => posts[+i]!.join('').includes(term.value))
    : values(tab.value),
)
const canSearch = computed(() => {
  const query = q.value.trim()
  return query.length > 0 && (id.value !== '' || tab.value !== '首页' || term.value !== query)
})
function search() {
  if (!canSearch.value) return
  id.value = ''
  term.value = q.value.trim()
  tab.value = '首页'
}
function open(i: string) {
  id.value = i
  remember('历史记录', i)
}
function back() {
  if (id.value) {
    id.value = ''
    return true
  }
  if (tab.value !== '首页' || term.value) {
    tab.value = '首页'
    q.value = term.value = ''
    return true
  }
  return false
}
defineExpose({ back })
</script>
<template>
  <form
    @submit.prevent="search"
  >
    <input v-model="q" type="search" placeholder="搜索本地安全指南" /><button class="primary" :disabled="!canSearch">
      搜索
    </button>
  </form>
  <main>
    <template v-if="id"
      ><small>本机阅读　/　安全指南　/　{{ +id + 1 }}</small>
      <h2>{{ article[0] }}</h2><small>{{article[1].length}} 字 · 离线阅读</small>
      <p>{{ article[1] }}</p>
      <button class="primary" @click="toggle('书签', id)">
        {{ values('书签').includes(id) ? '移除书签' : '添加书签' }}
      </button></template
    >
    <template v-else
      ><h3>{{ tab === '首页' ? (term ? '搜索结果' : '常用指南') : tab }}</h3>
      <button v-if="tab === '历史记录' && results.length" @click="put(tab, [])">
        清除历史记录
      </button>
      <p v-if="!results.length">暂无结果</p>
      <button v-for="i in results" :key="i" class="card" @click="open(i)">
        <b>{{ posts[+i]![0] }}</b
        ><small>{{ posts[+i]![1]?.slice(0, 30) }}…</small>
      </button></template
    >
  </main>
  <nav>
    <button
      v-for="t in ['首页', '书签', '历史记录']"
      :key="t"
      :disabled="t === tab && !id && !term"
      @click="tab = t; id = ''; term = q = ''"
    >
      {{ t }}
    </button>
  </nav>
</template>

<style scoped>

form{background:var(--c-surface);padding:9px 14px}main>p{font:18px/1.95 serif;letter-spacing:.04em}
main .card{border-radius:0;background:var(--tone-transparent);border-bottom:1px solid var(--c-line);margin:0}
main .card b{color:var(--tone-125ebd)}main .card small{display:block;margin-top:7px}
nav{border-top:1px solid var(--c-line);justify-content:space-evenly;background:var(--c-surface)}

</style>
