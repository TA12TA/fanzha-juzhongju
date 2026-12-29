<script setup lang="ts">
import { ref, computed } from 'vue'
import { useApp } from './context'
import { posts } from '@/data/directory'
const { values, toggle, remember, send, messages } = useApp()
const questions = [
  '如何判断班群收费通知的真伪？',
  '二手交易中如何避免被骗？',
  '兼职先垫付再返款可信吗？',
  '接到自称公安的电话怎么办？',
]
const tab = ref('推荐'),
  id = ref(''),
  draft = ref(''),
  writing = ref(false),
  q = ref('')
const list = computed(() =>
  (tab.value === '推荐' ? questions.map((_, i) => String(i)) : values(tab.value)).filter((i) =>
    questions[+i]?.includes(q.value),
  ),
)
function back() {
  if (writing.value) {
    writing.value = false
    return true
  }
  if (!id.value) return false
  id.value = ''
  draft.value = ''
  return true
}
defineExpose({ back })
</script>
<template>
  <nav v-if="!id">
    <button
      v-for="t in ['推荐', '关注', '收藏', '历史']"
      :key="t"
      :aria-pressed="tab === t"
      :disabled="tab === t"
      @click="tab = t"
    >
      {{ t }}
    </button>
  </nav>
  <main v-if="!id">
    <input v-model="q" placeholder="搜索问题" />
    <p v-if="!list.length">还没有相关问题</p>
    <button
      class="card"
      v-for="i in list"
      :key="i"
      @click="id = i; remember('历史', i)"
    >
      <b>{{ questions[+i] }}</b>
      <p>{{ posts[+i]?.[1]?.slice(0, 34) }}…</p>
      <small>{{ messages(i).length + 1 }} 个回答　{{values('关注').includes(i)?'已关注':'查看回答'}}</small>
    </button>
  </main>
  <main v-else-if="writing">
    <h3>{{ questions[+id] }}</h3>
    <textarea v-model="draft" maxlength="480" placeholder="写下你的回答"></textarea
    ><button
      class="primary"
      :disabled="!draft.trim()"
      @click="send(id, draft); draft = ''; writing = false"
    >
      发布回答
    </button>
  </main>
  <main v-else>
    <h2>{{ questions[+id] }}</h2>
    <button :aria-pressed="values('关注').includes(id)" @click="toggle('关注', id)">
      {{ values('关注').includes(id) ? '已关注' : '关注问题' }}</button
    ><button @click="writing = true">写回答</button>
    <article class="card">
      <b>校园安全志愿者</b>
      <p>{{ posts[+id]?.[1] }}</p>
      <button
        v-for="k in ['赞同', '收藏']"
        :key="k"
        :aria-pressed="values(k).includes(id)"
        @click="toggle(k, id)"
      >
        {{ values(k).includes(id) ? '已' : '' }}{{ k }}
      </button>
    </article>
    <article v-for="(m, i) in messages(id)" :key="i" class="card">
      <b>我的回答</b>
      <p>{{ m.text }}</p>
    </article>
  </main>
</template>
<style scoped>
main .card {
  border-radius: 0;
}
textarea {
  width: 100%;
  height: 40vh;
  padding: 14px;
  background: var(--c-surface);
  color: inherit;
  border: none;
  margin-bottom: 16px;
}
main button {
  color: var(--tone-105dc3);
}
main b {
  color: var(--c-text);
}
</style>

<style scoped>
main .card{border-radius:0;margin:7px -14px;padding:16px;width:calc(100% + 28px)}
main .card b{font-size:17px;font-weight:680}main .card p{margin:6px 0;line-height:1.65}
main .card small{color:var(--tone-53687c)}nav{justify-content:space-around;background:var(--c-surface)}main h2{font-size:20px}

</style>
