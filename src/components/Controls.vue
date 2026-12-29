<script setup lang="ts">
import {battery,charging,hardware} from '@/app/device'
import {light,features} from '@/app/native'
import { device, switches, toggle } from '@/app/device'
import { useBeijingClock } from '@/app/clock'
import { musicState, togglePlay, nextTrack, currentTrack } from '@/app/musicPlayer'
import { playSound } from '@/app/sound'
import { useSettings } from '@/app/settings'
import { resolveTheme } from '@/app/theme'
import { computed } from 'vue'
const { settings, setSound, setTheme } = useSettings()
const theme = computed(()=>resolveTheme(settings.value.theme,Number(time.value?.slice(0,2) ?? 12)))
const icons = {
  torch:'M5 2H19V6L15 11V22H9V11L5 6ZM5 6H19M12 13V16',
  location:'M3 10L21 3L14 21L11 13Z',
  largeText:'M2 19L8 4L14 19M5 13H11M15 19L18 11L21 19',
  ocean:'M3 4H21V20H3ZM3 17L9 11L14 16L18 12L21 15M15 8H16',
  wifi: 'M2 8Q12 -1 22 8M5 12Q12 5 19 12M9 16Q12 13 15 16M12 20h.1',
  data: 'M8 20V4L3 9M16 4V20L21 15',
  bluetooth: 'M5 6L18 17L12 22V2L18 7L5 18',
  quiet: 'M19 16A9 9 0 018 4A9 9 0 1019 16Z',
  airplane: 'M11 9V4Q12 1 13 4V9L22 15L13 13V18L16 21L12 20L8 21L11 18V13L2 15Z',
  charging: 'M14 2L5 14H11L10 22L19 10H13Z',
}
const { time, date } = useBeijingClock()
defineProps<{ locked?: boolean }>()
</script>
<template>
  <div class="controls">
    <header>
      <strong>{{ time }}</strong> {{ date }} · {{ Math.round(battery) }}%
      <span v-if="device.torch"> · {{features.realLight?'后置灯':'屏幕补光'}}</span>
    </header>
    <div class="tiles">
      <button
        v-for="(name, k) in switches"
        :key="k"
        :disabled="k==='charging' && hardware.level!==null"
        :aria-pressed="k==='charging'? charging:device[k]"
        @click="toggle(k); if(k==='torch')light(); playSound(k === 'charging' && device.charging ? 'charge' : 'toggle')"
      >
        <svg viewBox="0 0 24 24" aria-hidden="true">
          <path
            :d="icons[k]"
            stroke="currentColor"
            stroke-width="2"
            fill="none"
            stroke-linecap="round"
            stroke-linejoin="round"
          /></svg
        >{{ name }}
      </button>
      <button :aria-pressed="!settings.sound" @click="setSound(!settings.sound)">
        <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="M3 9H7L13 4V20L7 15H3ZM16 9L22 15M16 15L22 9"/></svg>静音
      </button>
      <button :aria-pressed="theme==='night'" @click="setTheme(theme==='night'?'day':'night')">
        <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><circle cx="12" cy="12" r="9"/><path fill="currentColor" d="M12 3V21A9 9 0 0 1 12 3"/></svg>深色模式
      </button>
    </div>
    <label>亮度<input type="range" min="25" max="100" v-model.number="device.brightness" /></label>
    <label>音量<input type="range" min="0" max="100" v-model.number="device.volume" /></label>
    <div v-if="!locked" class="media">
      {{ device.bluetooth ? "蓝牙耳机" : "扬声器" }} · {{ currentTrack.title }}
      <button @click="togglePlay">{{ musicState.playing ? '暂停' : '播放' }}</button>
      <button @click="nextTrack()">下一首</button>
    </div>
  </div>
</template>
<style scoped>
.controls {
  display: grid;
  gap: 12px;
  border-radius: 22px;
  padding: 16px;
  background: linear-gradient(140deg, #203346ef, #172134e8);
  color: #fff;
}
header {
  font-size: 12px;
}
strong {
  font-size: 26px;
  margin-right: 8px;
}
.tiles button {
  display: flex;
  flex-direction: column;
  align-items: center;
  gap: 5px;
}
.tiles svg {
  width: 24px;
  height: 24px;
}
.tiles {
  display: grid;
  grid-template-columns: repeat(3, minmax(0, 1fr));
  gap: 9px;
}
button {
  border: none;
  border-radius: 18px;
  padding: 10px 4px;
  font-size: 13px;
  background: #ffffff25;
  color: white;
}
button[aria-pressed='true'] {
  background: #1066ce;
}
label,
.media {
  display: flex;
  align-items: center;
  gap: 10px;
  font-size: 13px;
}
input {
  flex: 1;
  min-width: 0;
  accent-color: #74befb;
}
.media button {
  padding: 7px 10px;
}
.media button:first-child {
  margin-left: auto;
}
</style>
