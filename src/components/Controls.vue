<script setup lang="ts">
import {iconFile} from '@/data/icons'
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
const { time, date } = useBeijingClock()
defineProps<{ locked?: boolean; list?:boolean }>()
</script>
<template>
  <div class="controls">
    <header v-if="!list">
      <strong>{{ time }}</strong> {{ date }} · {{ Math.round(battery) }}%
      <span v-if="device.torch"> · {{features.realLight?'后置灯':'屏幕补光'}}</span>
    </header>
    <div class="tiles">
      <button
        v-for="(name, k, i) in switches"
        :key="k"
        :disabled="k==='charging' && hardware.level!==null"
        :aria-pressed="k==='charging'? charging:device[k]"
        @click="toggle(k); if(k==='torch')light(); playSound(k === 'charging' && device.charging ? 'charge' : 'toggle')"
      >
        <svg class="control-symbol" aria-hidden="true" :style="{maskImage:'url('+iconFile('control'+i)+')'}"></svg>{{ name }}
      </button>
      <button :aria-pressed="!settings.sound" @click="setSound(!settings.sound)">
        <svg class="control-symbol" aria-hidden="true" :style="{maskImage:'url('+iconFile('control10')+')'}"></svg>静音
      </button>
      <button :aria-pressed="theme==='night'" @click="setTheme(theme==='night'?'day':'night')">
        <svg class="control-symbol" aria-hidden="true" :style="{maskImage:'url('+iconFile('control11')+')'}"></svg>深色模式
      </button>
    </div>
    <label>亮度<input type="range" min="25" max="100" v-model.number="device.brightness" /></label>
    <label>音量<input type="range" min="0" max="100" v-model.number="device.volume" /></label>
    <div v-if="!locked&&!list" class="media">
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
