<script setup lang="ts">
import { device, hardware, online } from '@/app/device'
import { features, togglePower, light, fullscreen, notifications, toggleTilt, syncLock } from '@/app/native'
function torch(){
  features.torch=!features.torch
  device.torch=features.torch
  void light()
}
</script>
<template>
  <section class="device-options" @click.capture="features.message=''">
    <h2>设备与互动</h2>
    <p>网络 · {{ online ? hardware.network || '在线' : '离线' }}</p>
    <button :aria-pressed="device.vibrate" @click="device.vibrate=!device.vibrate">振动反馈</button>
    <button :aria-pressed="device.flash" @click="device.flash=!device.flash">来电与消息亮屏提示</button>
    <button :aria-pressed="features.torch" @click="torch">使用后置补光灯（需相机权限）</button>
    <button :aria-pressed="features.notifications" @click="notifications">系统通知</button>
    <button :aria-pressed="features.tilt" @click="toggleTilt">倾斜壁纸</button>
    <button :aria-pressed="hardware.level!==null" :disabled="features.powerPending" @click="togglePower">读取本机电量</button>
    <button :aria-pressed="device.keepScreen" @click="device.keepScreen=!device.keepScreen;syncLock()">通话与视频保持常亮</button>
    <button :aria-pressed="features.fullscreen" @click="fullscreen">全屏显示</button>
    <p role="status" v-if="features.message">{{features.message}}</p>
  </section>
</template>
<style scoped>
.device-options{background:var(--c-surface);border-radius:18px;padding:16px}
h2{font-size:17px}p{font-size:14px;line-height:1.6}
button{display:flex;align-items:center;justify-content:space-between;gap:12px;width:100%;text-align:left;padding:12px 0;min-height:54px;border:0;background:none;color:inherit;font-size:15px;border-bottom:1px solid var(--c-line)}
button::after{content:"关";color:var(--c-text-soft);flex:none}
button[aria-pressed=true]::after{content:"开";color:var(--c-text);font-weight:700}
</style>
