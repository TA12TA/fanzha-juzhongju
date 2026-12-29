<script setup lang="ts">
import { computed, ref } from 'vue'
import { VIDEOS } from '@/data/video'
import { useApp } from './context'
const { values, remember, toggle, video, messages, send } = useApp()
const props = defineProps<{ resume?: boolean }>()
const library = VIDEOS.filter((v) => v.video)
const tabs = ['推荐', '稍后再看', '历史记录']
const q = ref(''),
  tab = ref('推荐'),
  id = ref(props.resume ? (values('历史记录')[0] ?? '') : ''),
  draft = ref('')
const active = computed(() => library.find((v) => v.id === id.value))
const list = computed(() =>
  (tab.value === '推荐'
    ? library
    : values(tab.value).flatMap((i) => library.filter((v) => v.id === i))
  ).filter((v) => (v.title + v.creator).includes(q.value)),
)
function back() {
  if (!active.value) return false
  id.value = ''
  draft.value = ''
  return true
}
function play() {
  remember('历史记录', id.value)
  video(id.value)
}
defineExpose({ back })
</script>
<template>
  <nav v-if="!active">
    <button
      v-for="t in tabs"
      :key="t"
      :aria-pressed="t === tab"
      :disabled="t === tab"
      @click="tab = t"
    >
      {{ t }}
    </button>
  </nav>
  <main>
    <template v-if="active"
      ><button class="watch" @click="play">
        <img :src="active.image" alt="" /><b>▶ 播放　{{ active.duration }}</b>
      </button>
      <h3>{{ active.title }}</h3>
      <small>{{ active.creator }} · {{ active.views }} 播放</small>
      <p>{{ active.blurb }}</p>
      <button class="primary" @click="toggle('稍后再看', id)">
        {{ values('稍后再看').includes(id) ? '移出稍后再看' : '加入稍后再看' }}
      </button>
      <h4>评论 {{ messages(id).length }}</h4>
      <p v-for="(m, i) in messages(id)" :key="i" class="card">{{ m.text }}</p>
    </template>
    <template v-else
      ><input v-model="q" placeholder="搜索视频或 UP 主" />
      <p v-if="!list.length">没有相关视频</p>
      <section>
        <button v-for="v in list" :key="v.id" @click="id = v.id">
          <img :src="v.image" alt="" /><b>{{ v.title }}</b
          ><small>{{ v.duration }} · {{ v.creator }}</small>
          <small v-if="values('历史记录').includes(v.id)">已观看</small>
        </button>
      </section></template
    >
  </main>
  <form
    v-if="active"
    @submit.prevent="send(id, draft); draft = ''"
  >
    <input v-model="draft" placeholder="发条友善的评论" maxlength="180" /><button
      :disabled="!draft.trim()"
    >
      发布
    </button>
  </form>
</template>
<style scoped>
section {
  display: grid;
  grid-template-columns: repeat(2, minmax(0, 1fr));
  gap: 10px;
  padding-top: 12px;
}
main section button {
  background: var(--c-surface);
  text-align: left;
  padding: 6px;
  align-self: start;
}
section img {
  aspect-ratio: 1.35;
}
.watch {
  display: grid;
  place-items: center;
  width: 100%;
}
.watch > * {
  grid-area: 1/1;
}
.watch b {
  background: var(--tone-000b);
  color: var(--tone-fff);
  border-radius: 24px;
  padding: 10px 16px;
}
.watch img {
  aspect-ratio: 16/9;
}
</style>

<style scoped>
main section button{position:relative;background:var(--c-surface);overflow:hidden;border-radius:9px}
main section b{display:-webkit-box;-webkit-line-clamp:2;-webkit-box-orient:vertical;overflow:hidden;line-height:1.45;padding:0 6px}
main section small{display:block;color:var(--tone-565f69);padding:4px 6px;font-size:11px}
nav{background:var(--c-surface);justify-content:space-around}nav button[aria-pressed=true]{border-bottom:3px solid var(--tone-fb7299);border-radius:0}

</style>
