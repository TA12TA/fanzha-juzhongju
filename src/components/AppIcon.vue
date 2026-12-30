<script setup lang="ts">
import { iconFile } from '@/data/icons'
import type { AppId } from '@/app/navigation'
export type IconId = AppId | 'levels'
withDefaults(defineProps<{id:IconId;size?:number}>(),{size:58})
</script>
<template>
  <span class="app__glyph" :class="['app__glyph--'+id,{'app__glyph--mini':size<=24,'app__glyph--brand':id==='manual'}]"
    :style="{'--glyph-size':size+'px'}" aria-hidden="true">
    <img class="app__logo" :src="iconFile(id)" alt="" decoding="async" loading="lazy" />
  </span>
</template>
<style scoped>
.app__glyph {
  display:inline-flex; flex:none; width:var(--glyph-size); height:var(--glyph-size);
  border-radius:calc(var(--glyph-size) * .224); overflow:hidden;
}
.app__logo {width:100%; height:100%; object-fit:cover}
</style>
