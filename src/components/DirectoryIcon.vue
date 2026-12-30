<script setup lang="ts">
import {iconFile} from '@/data/icons'
import { type Extra } from '@/data/directory'
defineProps<{ name: Extra }>()
</script>
<template>
  <img decoding="async" loading="lazy" class="dir-icon" :src="iconFile(name)" alt=""/>
</template>
<style scoped>
.dir-icon {
  width: var(--icon, min(58px, 15vw));
  aspect-ratio: 1;
  flex: none;
  border-radius: 23%;
  box-shadow:
    inset 0 2px 4px var(--tone-fff6),
    inset 0 -4px 6px var(--tone-0001),
    0 4px 9px var(--tone-17223929);
}
</style>
