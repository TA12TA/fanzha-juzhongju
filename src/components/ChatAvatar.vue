<script setup lang="ts">
import { portrait } from '@/data/icons'
withDefaults(defineProps<{name:string;group?:boolean;size?:number}>(),{size:44})
</script>
<template>
  <img class="avatar" :src="portrait(name,group)" :width="size" :height="size"
    alt="" decoding="async" loading="lazy" />
</template>
<style scoped>
.avatar {flex:none;display:block;object-fit:cover;border-radius:12%;aspect-ratio:1}
</style>
