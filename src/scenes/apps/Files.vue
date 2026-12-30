<script setup lang="ts">
import { iconFile } from "@/data/icons"
import { computed, ref } from 'vue'
import { useApp } from './context'
import { posts } from '@/data/directory'
const { state, toggle, values } = useApp()
const groups = ['文档', '票据', '日程', '星标']
const folder = ref(''),
  selected = ref(''),
  q = ref(''),
  reverse = ref(false)
const files = computed(() => [
  { id: 'guide', name: '安全手册.txt', text: posts[3]![1], group: '文档' },
  ...state.value.personal.notes.map((text) => ({
    id: 'n' + text,
    name: text.slice(0, 12) + '.txt',
    text,
    group: '文档',
  })),
  ...state.value.personal.events.map((e) => ({
    id: e.date + e.text,
    name: e.date + '.ics',
    text: e.text,
    group: '日程',
  })),
  ...state.value.ledger.map((e) => ({
    id: e.id,
    name: e.title + '.txt',
    text:
      new Date(e.time).toLocaleString() +
      '　' +
      (e.amount > 0 ? '支出' : '收入') +
      Math.abs(e.amount) +
      ' 元　' +
      e.id,
    group: '票据',
  })),
])
const list = computed(() =>
  files.value
    .filter(
      (f) =>
        (folder.value === '星标' ? values('star').includes(f.id) : f.group === folder.value) &&
        f.name.includes(q.value),
    )
    .sort((a, b) => a.name.localeCompare(b.name) * (reverse.value ? -1 : 1)),
)
const file = computed(() => files.value.find((f) => f.id === selected.value))
function back() {
  if (selected.value) {
    selected.value = ''
    return true
  }
  if (folder.value) {
    folder.value = ''
    q.value = ''
    return true
  }
  return false
}
defineExpose({ back })
</script>
<template>
  <main>
    <template v-if="file"
      ><h2>{{ file.name }}</h2>
      <article class="card">{{ file.text }}</article>
      <button class="primary" @click="toggle('star', file.id)">
        {{ values('star').includes(file.id) ? '移除星标' : '添加星标' }}
      </button></template
    >
    <template v-else-if="folder"
      ><b>我的手机 / {{ folder }}</b
      ><button @click="reverse = !reverse">名称 {{ reverse ? '↓' : '↑' }}</button
      ><input v-model="q" placeholder="搜索文件" />
      <p v-if="!list.length">没有文件</p>
      <button v-for="f in list" :key="f.id" class="card" @click="selected = f.id">
        {{ f.name }}　›
      </button></template
    >
    <template v-else
      ><h2>浏览</h2><small>我的手机　{{files.length}} 个项目</small>
      <div class="filegrid">
        <button v-for="g in groups" :key="g" @click="folder = g">
          <img decoding="async" loading="lazy" :src="iconFile(g==='文档'?'docsFolder':g==='票据'?'receipt':g==='日程'?'日历':'fav')" alt="" width="44" height="44"/>{{ g }}
        </button>
      </div>
      <h3>最近项目</h3><p v-if="!files.length">尚无文件</p>
      <button
        v-for="f in files.slice(-4).reverse()"
        :key="f.id"
        class="card"
        @click="selected = f.id"
      >
        {{ f.name }}
      </button></template
    >
  </main>
</template>
<style scoped>
.filegrid {
  display: grid;
  grid-template-columns: repeat(2, 1fr);
  gap: 14px;
}
.filegrid img {
  width: 46px;
  height: 46px;
  display: block;
  margin: 0 auto 8px;
}
</style>

<style scoped>
main .card{border-radius:0;border-bottom:1px solid var(--c-line);margin:0;padding:15px 10px}
main h3{font-size:14px;color:var(--tone-375e85)}main .filegrid{border-radius:16px;background:var(--c-surface);padding:10px}
main .card:before{content:'预览';background:var(--tone-e4f1ff);color:var(--tone-237ce1);border-radius:5px;padding:4px;font-size:11px;margin-right:9px}
</style>
