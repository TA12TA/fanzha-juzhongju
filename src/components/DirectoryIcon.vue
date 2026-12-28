<script setup lang="ts">
import { directory, type Extra } from '@/data/directory'
defineProps<{ name: Extra }>()
</script>
<template>
  <svg
    class="dir-icon"
    :style="{ background: directory[name][0] }"
    viewBox="-4 -4 32 32"
    aria-hidden="true"
  >
    <g v-if="name === 'QQ'">
      <ellipse v-for="x in [8, 16]" :key="x" :cx="x" cy="21" rx="4.7" ry="2" fill="#ffbb00" />
      <path fill="#111" d="M4 10C4-2 20-2 20 10Q25 21 20 17Q12 26 4 17Q-1 21 4 10" />
      <ellipse cx="12" cy="15" rx="6" ry="5.5" fill="white" />
      <g v-for="x in [10, 14]" :key="x">
        <ellipse :cx="x" cy="6" rx="1.7" ry="2.5" fill="white" />
        <circle :cx="x" cy="6.5" r=".8" />
      </g>
      <ellipse cx="12" cy="9.5" rx="4" ry="1.3" fill="orange" />
      <path fill="#ef101c" d="M5 13L4 18Q5 20 8 19L9 14Z"/>
      <path d="M4 11Q12 14 20 11V14Q12 17 4 14Z" fill="#fa1530" />
    </g>
    <g v-else-if="name === '天气'">
      <circle fill="#ffce3b" cx="16" cy="8" r="6" />
      <path fill="white" d="M5 20a4.5 4.5 0 010-9 6 6 0 0111 .5 4.4 4.4 0 113 8.5Z" />
    </g>
    <g v-else-if="name === '文件'">
      <path fill="#b7eeff" d="M1 6Q1 4 3 4H9L12 7H21Q23 7 23 9V18Q23 21 20 21H4Q1 21 1 18Z" />
      <path fill="white" d="M1 11Q1 9 3 9H21Q23 9 23 11V18Q23 21 20 21H4Q1 21 1 18Z" />
    </g>
    <g v-else-if="name === '浏览器'">
      <circle cx="12" cy="12" r="10" fill="none" stroke="white" stroke-width="2" />
      <path v-for="i in 24" :key="i" :transform="'rotate('+i*15+' 12 12)'" stroke="white" stroke-width=".5" :d="i%3?'M12 3V4':'M12 3V5'"/>
      <path fill="#ff534b" d="M18 5L14 14L10 10Z" />
      <path fill="white" d="M6 19L14 14L10 10Z" />
    </g>
    <g
      v-else-if="name === '哔哩哔哩'"
      stroke="white"
      stroke-width="2.4"
      fill="none"
      stroke-linecap="round"
    >
      <rect x="1" y="6" width="22" height="15" rx="4" />
      <path d="M9 6L5 2M15 6L19 2M6 13L9 12M15 12L18 13" />
      <path d="M9 15Q10 17 12 15Q14 17 15 15" stroke-width="1.25"/>
    </g>
    <g v-else-if="name==='学习通'" fill="white">
      <path d="M1 8L12 2L23 8L12 14Z"/>
      <path d="M3 11L11 15V22Q8 19 3 18ZM13 15L21 11V18Q16 19 13 22Z"/>
      <path d="M22 8V15L21 17H23L22 15" stroke="white" stroke-width="1.5"/>
    </g>
    <g v-else-if="name==='小红书'" fill="none" stroke="white" stroke-linecap="round" stroke-width="1.65">
      <path d="M-1 10L-2 15M2 7V17H1M5 10L6 15M10 6L7 11H10L7 15L10 14M7 18L10 17M12 8H16M14 8V17M11 17H16M18 9H23V13M17 13H26V18H24M20 6V19M25 8V9"/>
    </g>
    <g v-else fill="none" stroke="white" stroke-linejoin="round" stroke-width="1.85">
      <path d="M6 2L3 8M5 5H12M8 5Q8 17 2 21M1 12H12M7 14L12 20M14 5H22V18H19L16 21V18H14Z"/>
    </g>
  </svg>
</template>
<style scoped>
.dir-icon {
  width: var(--icon, min(58px, 15vw));
  aspect-ratio: 1;
  flex: none;
  border-radius: 23%;
  box-shadow:
    inset 0 2px 4px #fff6,
    inset 0 -4px 6px #0001,
    0 4px 9px #17223929;
}
</style>
