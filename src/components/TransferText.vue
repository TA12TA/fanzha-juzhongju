<script setup lang="ts">
import {ref} from 'vue'
const props=defineProps<{code?:string}>()
const status=ref('')
const fallback=ref('')
function data(){return props.code || location.origin+location.pathname}
async function copy(){
  fallback.value=''
  try {await navigator.clipboard.writeText(data());status.value='已复制'}
  catch {fallback.value=data();status.value='请长按选择并复制'}
}
async function share(){
  if(!navigator.share){await copy();return}
  try{await navigator.share({title:'反诈局中局',url:data()});status.value='已分享'}
  catch(e){if((e as Error).name==='AbortError')status.value='已取消';else await copy()}
}
</script>
<template>
  <div class="transfer-text">
    <button v-if="!code" class="local-tab" @click="share">系统分享作品</button>
    <button class="local-tab" @click="copy">{{code?'复制验证码':'复制作品链接'}}</button>
    <span role="status">{{status}}</span>
    <input v-if="fallback" aria-label="手动复制" :value="fallback" readonly @focus="($event.target as HTMLInputElement).select()">
  </div>
</template>
<style scoped>
.transfer-text{display:flex;flex-wrap:wrap;gap:8px;align-items:center;padding:8px 0}
button,input{min-height:44px;max-width:100%}
</style>
