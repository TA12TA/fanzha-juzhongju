<script setup lang="ts">
import { iconFile } from '@/data/icons'
defineProps<{name:string;size:number}>()
</script>

<template>
  <!-- A transparent WebP supplies the entire silhouette. The active control supplies its tint. -->
  <i aria-hidden="true" class="action-image" :style="{
    width:size+'px', height:size+'px', '--artwork':'url('+iconFile(name)+')'
  }"/>
</template>

<style scoped>
.action-image {
  display:inline-block;
  vertical-align:middle;
  flex:none;
  pointer-events:none;
  background-color:currentColor;
  -webkit-mask:var(--artwork) center / contain no-repeat;
  mask:var(--artwork) center / contain no-repeat;
}
</style>
