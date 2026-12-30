<script setup lang="ts">
import { provide, ref } from 'vue'
import { directory, type Extra } from '@/data/directory'
import DirectoryIcon from '@/components/DirectoryIcon.vue'
import type { GameState } from '@/game/types'
import { key } from './apps/context'
import Weather from './apps/Weather.vue'
import Files from './apps/Files.vue'
import Browser from './apps/Browser.vue'
import Courses from './apps/Courses.vue'
import Bili from './apps/Bili.vue'
import QQ from './apps/QQ.vue'
import Notes from './apps/Notes.vue'
import Answers from './apps/Answers.vue'
const props = defineProps<{ state: GameState; fromVideo?: boolean }>()
const emit = defineEmits<{
  back: []
  message: [session: string, text: string, after: number]
  video: [id: string]
  library: [items: Record<string, string[]>]
}>()
const apps = {
  天气: Weather,
  文件: Files,
  浏览器: Browser,
  学习通: Courses,
  哔哩哔哩: Bili,
  QQ,
  小红书: Notes,
  知乎: Answers,
}
const app = ref<Extra | undefined>(props.fromVideo ? '哔哩哔哩' : undefined)
const page = ref<{ back: () => boolean }>()
provide(key, {
  state: () => props.state,
  name: () => app.value!,
  send: (id, text) => emit('message', id, text, 0),
  video: (id) => emit('video', id),
  update: (items) => emit('library', items),
})
function back() {
  if (!app.value) return false
  if (!page.value?.back()) app.value = undefined
  return true
}
defineExpose({ handleBack: back, directoryApp: app })
</script>
<template>
  <section
    class="directory"
    :data-app="app"
    :style="{ '--tint': app ? directory[app][0] : '#2563eb' }"
  >
    <header>
      <button aria-label="返回" @click="back() || emit('back')">‹</button>{{ app ?? '校园生活'
      }}<DirectoryIcon v-if="app" :name="app" />
    </header>
    <div v-if="!app" class="folder">
      <button v-for="(_, name) in directory" :key="name" @click="app = name">
        <DirectoryIcon :name="name" />{{ name }}
      </button>
    </div>
    <component
      v-else
      :is="apps[app]"
      v-bind="app === '哔哩哔哩' ? { resume: fromVideo } : {}"
      ref="page"
    />
  </section>
</template>
<style scoped>
.directory {
  height: 100%;
  display: flex;
  flex-direction: column;
  background: var(--c-surface-2);
  color: var(--c-text);
  --icon: 30px;
}
header {
  display: flex;
  align-items: center;
  justify-content: space-between;
  background: var(--c-surface);
  padding: 9px 16px;
  font-size: 17px;
  font-weight: 650;
}
header button {
  font-size: 28px;
  padding: 0 9px;
  color: var(--tint);
}
.folder {
  display: grid;
  grid-template-columns: repeat(3, minmax(0, 1fr));
  padding: 20px 10px;
  gap: 20px 8px;
  --icon: min(58px, 15vw);
  overflow: auto;
}
.folder button {
  display: grid;
  justify-items: center;
  gap: 7px;
  font-size: 13px;
}
.directory :deep(button) {
  background: none;
  color: inherit;
  border: 0;
  padding: 10px;
  border-radius: 12px;
  overflow-wrap: anywhere;
}
.directory :deep(main) {
  flex: 1;
  overflow: auto;
  min-height: 0;
  padding: 14px;
  line-height: 1.6;
  overflow-wrap: anywhere;
}
.directory :deep(input) {
  background: var(--c-surface-2);
  border: 1px solid var(--c-line);
  border-radius: 16px;
  padding: 10px 14px;
  width: 100%;
  min-width: 0;
  color: inherit;
}
.directory :deep(.card) {
  display: block;
  width: 100%;
  padding: 14px;
  margin: 10px 0;
  background: var(--c-surface);
  border-radius: 14px;
  text-align: left;
}
.directory :deep(.primary) {
  background: color-mix(in srgb, var(--tint) 64%, var(--tone-black));
  color: var(--tone-white);
  font-weight: 600;
}
.directory :deep(img:not(.dir-icon)) {
  width: 100%;
  border-radius: 10px;
  object-fit: cover;
}
.directory :deep(small) {
  display: block;
  opacity: 0.72;
  margin: 5px 0;
  font-size: 13px;
}
.directory :deep(nav),
.directory :deep(form) {
  display: flex;
  align-items: center;
  justify-content: space-evenly;
  background: var(--c-surface);
  padding: 6px;
  gap: 6px;
}
.directory :deep(form button) {
  flex: none;
}
.directory :deep(button[aria-pressed='true']) {
  color: var(--tint);
  font-weight: 700;
  background: color-mix(in srgb, var(--tint) 10%, var(--tone-transparent));
}
.directory :deep(button:disabled) {
  opacity: 0.48;
}
.directory[data-app='QQ'] header {
  background: linear-gradient(115deg, var(--tone-0962b8), var(--tone-007489));
  color: var(--tone-fff);
}
</style>
