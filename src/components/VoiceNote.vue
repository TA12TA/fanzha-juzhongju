<script setup lang="ts">
import {inCall} from '@/app/output'
import { ref, onUnmounted, computed } from 'vue'
import { caption, speaker, playLine, stopLine, progress } from '@/app/phoneAudio'
import { clips } from '@/data/audio'
const active=inCall
const text = ref(false),
  loud = ref(false)
const playing = computed(() => caption.value === clips.mom.caption)
function toggle() {
  if (playing.value) stopLine()
  else {
    speaker(loud.value)
    playLine('mom')
  }
}
onUnmounted(() => {
  if (playing.value) stopLine()
})
</script>
<template>
  <div class="voice">
    <button :disabled="!!active" @click="toggle" :aria-label="playing ? '停止语音' : '播放语音'">
      <svg viewBox="0 0 96 24" width="96" height="24">
        <path
          v-for="(h, i) in [4, 8, 14, 8, 5, 11, 18, 9, 13, 20, 14, 6, 11, 8, 4, 10, 17, 9, 5]"
          :key="i"
          :d="'M' + (i * 5 + 2) + ' ' + (12 - h / 2) + 'v' + h"
          stroke-width="3"
          :stroke="playing && i / 19 <= progress ? '#07bd66' : '#33443e'"
        /></svg
      >6″
    </button>
    <button @click="text = !text">{{ text ? '收起' : '转文字' }}</button>
    <button :disabled="active"
      @click="
        loud = !loud;
        speaker(loud)
      "
    >
      {{ loud ? '扬声器' : '听筒' }}
    </button>
    <p v-if="text">{{ clips.mom.caption }}</p>
  </div>
</template>
<style scoped>
.voice {
  padding: 10px 0;
}
button {
  padding: 7px 9px;
  border: 0;
  border-radius: 10px;
  background: var(--tone-white);
  color: var(--tone-25453b);
  margin: 2px;
  font-size: 13px;
}
svg {
  vertical-align: middle;
}
</style>
