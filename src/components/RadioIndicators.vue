<script setup lang="ts">
import {device} from '@/app/device'
import {useSettings} from '@/app/settings'
const {settings}=useSettings()
</script>
<template>
  <svg v-if="device.airplane" aria-label="飞行模式" viewBox="0 0 24 24" width="16" height="16" fill="currentColor"><path d="M11 9V4Q12 0 13 4V9L22 15L13 13V18L16 21L12 20L8 21L11 18V13L2 15Z"/></svg>
  <svg v-if="!settings.sound || !device.volume" aria-label="静音" width="14" height="14" viewBox="0 0 24 24" stroke="currentColor" fill="none" stroke-width="2"><path d="M2 9H7L13 4V20L7 15H2ZM16 9L22 15M16 15L22 9"/></svg>
  <svg v-if="device.torch" aria-label="手电筒" width="14" height="14" viewBox="0 0 24 24" fill="currentColor"><path d="M5 2H19V6L15 11V22H9V11L5 6Z"/></svg>
</template>
