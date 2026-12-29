<script setup lang="ts">
import { ref, computed } from 'vue'
import { useApp } from './context'
import { PHOTOS } from '@/data/photos'
import { guides } from '@/data/directory'
const { values, toggle, remember, messages, send } = useApp()
const tab = ref('发现'),
  id = ref(''),
  q = ref(''),
  draft = ref('')
const note = computed(() => guides[+id.value]!)
const list = computed(() =>
  (tab.value === '发现' ? guides.map((_, i) => String(i)) : values(tab.value)).filter((x) =>
    guides[+x]?.join('').includes(q.value),
  ),
)
function back() {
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
      v-for="t in ['发现', '收藏', '点赞', '浏览记录']"
      :key="t"
      :disabled="tab === t"
      :aria-pressed="tab === t"
      @click="tab = t"
    >
      {{ t }}
    </button>
  </nav>
  <main v-if="!id">
    <input v-model="q" placeholder="搜索笔记或话题" />
    <p v-if="!list.length">暂无笔记</p>
    <section>
      <button
        v-for="i in list"
        :key="i"
        @click="id = i; remember('浏览记录', i)"
      >
        <img :src="PHOTOS[+i]?.src" alt="" /><b>{{ guides[+i]?.[0] }}</b
        ><small>#{{ guides[+i]?.[2] }}　{{values('点赞').includes(i)?'已赞':''}} {{messages(i).length}} 评论</small>
      </button>
    </section>
  </main>
  <template v-else
    ><main>
      <img :src="PHOTOS[+id]?.src" alt="" />
      <h2>{{ note[0] }}</h2>
      <p>{{ note[1] }}</p>
      <small>#{{ note[2] }}</small>
      <button
        v-for="k in ['点赞', '收藏']"
        :key="k"
        :aria-pressed="values(k).includes(id)"
        @click="toggle(k, id)"
      >
        {{ values(k).includes(id) ? '已' : '' }}{{ k }}
      </button>
      <h4>共 {{ messages(id).length }} 条评论</h4>
      <p v-for="(m, i) in messages(id)" :key="i">{{ m.text }}</p>
    </main>
    <form
      @submit.prevent="send(id, draft); draft = ''"
    >
      <input v-model="draft" placeholder="说点什么…" maxlength="180" /><button
        class="primary"
        :disabled="!draft.trim()"
      >
        发送
      </button>
    </form></template
  >
</template>
<style scoped>
section {
  columns: 2;
  column-gap: 10px;
  margin-top: 12px;
}
main section button {
  display: block;
  width: 100%;
  background: var(--c-surface);
  text-align: left;
  margin-bottom: 10px;
  break-inside: avoid;
  padding: 6px;
}
section img {
  height: 153px;
}
section button:nth-child(2n) img {
  height: 210px;
}
main > img {
  max-height: 32vh;
}
small {
  color: var(--tone-4787c8);
}
</style>

<style scoped>
main section button{background:var(--c-surface);overflow:hidden;break-inside:avoid}
main section button:nth-child(3n+1) img{aspect-ratio:3/4;object-fit:cover}
main section small{display:block;color:var(--tone-585f70);font-size:11px;padding:5px}
nav{justify-content:space-evenly;background:var(--c-surface)}nav button[aria-pressed=true]{border-radius:0;border-bottom:3px solid var(--tone-ff2442)}

</style>
