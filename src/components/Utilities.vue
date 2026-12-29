<script setup lang="ts">
import {iconFile} from '@/data/icons'
import { nextAlarm, deviceStamp, BEIJING_TIME_ZONE } from '@/app/clock'
import { watch, ref, computed, onUnmounted } from 'vue'
import { PHOTOS } from '@/data/photos'
import type { Personal } from '@/game/personal'
import type { GameState } from '@/game/types'
import type { Offer } from '@/data/services'
import OverlaySheet from './OverlaySheet.vue'
import { playSound } from '@/app/sound'
const props = defineProps<{ state: GameState }>()
const emit = defineEmits<{ update: [patch: Partial<Personal>]; buy: [offer: Offer]; album: [] }>()
const items = [
  ['时钟', '#1d2638', 'M12 2A10 10 0 1 1 11.99 2'],
  ['日历', '#fff', 'M3 6H21V4H3Z'],
  ['备忘录', '#eea21a', 'M5 6H19M5 12H19M5 18H15'],
  ['相机', '#506074', 'M2 7H7L9 4H15L17 7H22V21H2ZM12 10A4 4 0 1 0 12.01 10'],
  ['应用商店', '#1784fc', 'M5 19L14 3M10 3L19 19M3 15H21'],
  ['计算器', '#fc7626', 'M4 8H10M7 5V11M14 8H20M5 15L9 19M5 19L9 15M14 16H20M14 19H20'],
] as const
const tool = ref('')
const note = ref('')
const date = ref(new Date().toLocaleDateString('sv-SE',{timeZone:BEIJING_TIME_ZONE}))
const clock = ref(new Date())
const elapsed = ref(0),
  running = ref(0),
  laps = ref<number[]>([])
const runtime = computed(
  () => elapsed.value + (running.value ? Math.max(0, +clock.value - running.value) : 0),
)
function toggleWatch() {
  const time = Date.now()
  if (running.value) {
    elapsed.value += time - running.value
    running.value = 0
  } else running.value = time
  clock.value = new Date(time)
}
const seconds = ref(60)
const alarmTime = ref('07:30')
const scene = ref(0)
const lens = ref<HTMLVideoElement>()
const camera = ref<MediaStream>()
const denied = ref(false)
const connecting = ref(false)
let attempt = 0
function stopCamera() {
  attempt++
  connecting.value = false
  camera.value?.getTracks().forEach((t) => t.stop())
  camera.value = undefined
}
onUnmounted(stopCamera)
watch(tool, stopCamera)
async function connect() {
  if (connecting.value || camera.value) return
  const current = ++attempt
  connecting.value = true
  denied.value = false
  try {
    const stream = await navigator.mediaDevices.getUserMedia({
      video: { facingMode: 'environment' },
      audio: false,
    })
    if (!lens.value || current !== attempt) {
      stream.getTracks().forEach((t) => t.stop())
      return
    }
    camera.value = stream
    lens.value.srcObject = stream
    await lens.value.play()
  } catch {
    if (current === attempt) {
      denied.value = true
      stopCamera()
    }
  } finally {
    if (current === attempt) connecting.value = false
  }
}
function capture() {
  let src: string | undefined
  if (camera.value && lens.value) {
    const v = lens.value
    if (!v.videoWidth) return
    const canvas = document.createElement('canvas')
    canvas.width = Math.min(640, v.videoWidth)
    canvas.height = (canvas.width * v.videoHeight) / v.videoWidth
    canvas.getContext('2d')?.drawImage(v, 0, 0, canvas.width, canvas.height)
    src = canvas.toDataURL('image/jpeg', 0.65)
  }
  playSound('shutter')
  emit('update', {
    photos: [{ index: scene.value, time: Date.now(), src }, ...data.value.photos].slice(0, 12),
  })
  emit('album')
}
const a = ref(0),
  b = ref(0),
  op = ref('+')
const data = computed(() => props.state.personal)
const paid = computed(() => props.state.ledger.some((x) => x.provider === '应用商店'))
const timer = setInterval(() => (clock.value = new Date()), 1000)
onUnmounted(() => clearInterval(timer))
const localClock = computed(()=>new Date(clock.value.getTime()+8*3600000))
function alarm() {
  const time=nextAlarm(alarmTime.value)
  if(time!==undefined)emit('update',{alarm:time,timer:false})
}
function add() {
  if (!note.value.trim()) return
  if (tool.value === '日历')
    emit('update', {
      events: [{ date: date.value, text: note.value.trim() }, ...data.value.events],
    })
  else emit('update', { notes: [note.value.trim(), ...data.value.notes] })
  note.value = ''
}
const deletion = ref<{kind:'notes'|'events'; index:number}>()
function removeItem(){
  const selected=deletion.value
  if(!selected)return
  deletion.value=undefined
  if(selected.kind==='notes')emit('update',{notes:data.value.notes.filter((_,i)=>i!==selected.index)})
  else emit('update',{events:data.value.events.filter((_,i)=>i!==selected.index)})
}
function handleBack() {
  if(deletion.value){deletion.value=undefined;return true}
  if (!tool.value) return false
  tool.value = ''
  return true
}
defineExpose({
  tool, handleBack,
  openCamera:()=>{tool.value='相机'},
  openCalendar:()=>{tool.value='日历'},
  openClock: () => {
    tool.value = '时钟'
  },
})
</script>
<template>
  <li v-for="[name, color, path] in items.slice(0, data.installed ? 6 : 5)" :key="name">
    <button
      :inert="(!!tool) || undefined" class="utility"
      @click="tool = name; note = ''"
    >
      <svg
        viewBox="-4 -4 32 32"
        :style="{ background: color }"
        stroke-width="1.9"
        stroke-linecap="round"
        fill="none"
        stroke="white"
      >
        <image v-if="!['日历','时钟'].includes(name)" :href="iconFile(name)" x="-4" y="-4" width="32" height="32"/>
        <path v-else :d="path" :stroke="name === '日历' ? '#ef4035' : 'white'" />
        <g v-if="name === '时钟'">
          <path
            d="M12 12V6"
            :transform="'rotate(' + (localClock.getUTCHours() * 30 + localClock.getUTCMinutes() / 2) + ' 12 12)'"
          />
          <path d="M12 12V4" :transform="'rotate(' + localClock.getUTCMinutes() * 6 + ' 12 12)'" />
        </g>
        <text
          v-if="name === '日历'"
          x="12"
          y="21"
          font-size="15"
          font-weight="600"
          text-anchor="middle"
          stroke="none"
          fill="#111"
        >
          {{ localClock.getUTCDate() }}
        </text>
      </svg>
      {{ name }}
    </button>
  </li>
  <Teleport to=".phone__viewport" defer>
    <OverlaySheet v-if="tool" :title="tool" @close="handleBack">
      <div class="tools">
        <section v-if="deletion" class="delete-check" role="alertdialog" aria-label="删除确认">
          <h3>删除这条{{ deletion.kind==='events'?'日程':'备忘录' }}？</h3>
          <p>删除后无法恢复。</p>
          <button @click="deletion=undefined">取消</button>
          <button @click="removeItem">确认删除</button>
        </section>
        <template v-else-if="tool === '时钟'">
          <h2>{{ clock.toLocaleTimeString('zh-CN',{timeZone:BEIJING_TIME_ZONE,hour12:false}) }}</h2>
          <details class="stopwatch">
            <summary>秒表</summary>
            <h2>{{ (runtime / 1000).toFixed(1) }} 秒</h2>
            <button @click="toggleWatch">{{ running ? '暂停' : '启动' }}</button
            ><button v-if="running" @click="laps.unshift(Date.now() - running + elapsed)">
              计次</button
            ><button
              v-else
              :disabled="!elapsed"
              @click="laps = []; elapsed = 0"
            >
              复位
            </button>
            <p v-for="(lap, i) in laps" :key="i">
              第 {{ laps.length - i }} 次　{{ (lap / 1000).toFixed(2) }} 秒
            </p>
          </details>
          <template v-if="data.alarm">
            <p>
              {{ deviceStamp(data.alarm) }} · 还剩
              {{ Math.max(0, Math.ceil((data.alarm - clock.getTime()) / 1000)) }} 秒
            </p>
            <button @click="emit('update', { alarm: 0 })">取消提醒</button>
          </template>
          <template v-else>
            <label>闹钟 <input type="time" v-model="alarmTime" /></label>
            <button :disabled="!alarmTime" @click="alarm">设置闹钟</button>
            <label
              >计时（秒） <input type="number" min="1" max="86400" v-model.number="seconds"
            /></label>
            <button
              :disabled="!(seconds >= 1 && seconds <= 86400)"
              @click="emit('update', { timer: true, alarm: Date.now() + seconds * 1000 })"
            >
              开始计时
            </button>
          </template>
        </template>
        <template v-if="tool === '备忘录' || tool === '日历'">
          <input v-if="tool === '日历'" aria-label="日期" type="date" v-model="date" />
          <textarea
            v-model="note"
            maxlength="500"
            :placeholder="tool === '日历' ? '日程内容' : '记点什么'"
          />
          <button :disabled="!note.trim() || (!date && tool === '日历')" @click="add">保存</button>
          <template v-if="tool === '备忘录'">
            <p v-for="(n, i) in data.notes" :key="i">
              {{ n }}
              <button @click="deletion={kind:'notes',index:i}">
                删除
              </button>
            </p>
          </template>
          <template v-else>
            <p v-for="(n, i) in data.events" :key="i">
              {{ n.date }} {{ n.text }}
              <button @click="deletion={kind:'events',index:i}">
                删除
              </button>
            </p>
          </template>
        </template>
        <template v-if="tool === '相机'">
          <div class="camera-mode">照片　·　{{ camera ? '实时取景' : '本地取景' }}</div>
          <video
            v-show="camera"
            ref="lens"
            muted
            playsinline
            style="width: 100%; max-height: 40vh"
          />
          <img v-if="!camera" :src="PHOTOS[scene]?.src" alt="内置取景" />
          <p v-if="denied">未获得摄像头权限，已使用本地取景。</p>
          <button v-if="!camera" @click="connect" :disabled="connecting">
            {{ connecting ? '正在请求权限…' : '启用摄像头' }}
          </button>
          <button v-if="!camera" @click="scene = (scene + 1) % PHOTOS.length">切换取景</button>
          <button v-else @click="stopCamera">关闭摄像头</button>
          <button class="shutter" :disabled="connecting" @click="capture">拍照并查看相册</button>
        </template>
        <template v-if="tool === '应用商店'">
          <strong>计算器 · 四则运算</strong>
          <button v-if="paid" @click="emit('update', { installed: !data.installed })">
            {{ data.installed ? '卸载' : '重新安装' }}
          </button>
          <button
            v-else
            @click="handleBack(); emit('buy', { provider: '应用商店', title: '应用商店 · 计算器', amount: 6 })"
          >
            购买并安装 ¥6
          </button>
        </template>
        <template v-if="tool === '计算器'">
          <input aria-label="第一个数" type="number" v-model.number="a" />
          <select aria-label="运算" v-model="op">
            <option v-for="symbol in ['+', '-', '×', '÷']" :key="symbol">{{ symbol }}</option>
          </select>
          <input aria-label="第二个数" type="number" v-model.number="b" />
          <h2>
            =
            {{
              op === '+'
                ? Number(a) + Number(b)
                : op === '-'
                  ? a - b
                  : op === '×'
                    ? a * b
                    : b
                      ? a / b
                      : '除数不能为零'
            }}
          </h2>
        </template>
      </div>
    </OverlaySheet>
  </Teleport>
</template>
<style scoped>
.utility {
  border: 0;
  display: grid;
  justify-items: center;
  gap: 6px;
  padding: 0;
  background: none;
  width: 100%;
  font-size: 12px;
  color: inherit;
}
.utility svg {
  width: min(58px, 15vw);
  aspect-ratio: 1;
  border-radius: 23%;
  box-shadow:
    inset 0 2px 4px var(--tone-fff6),
    0 4px 8px var(--tone-0003);
}
.tools {
  display: grid;
  gap: 12px;
  overflow-wrap: anywhere;
}
.tools img {
  width: 100%;
  height: 32vh;
  object-fit: cover;
  border-radius: 16px;
}
.tools :is(button, input, textarea, select) {
  border: 1px solid var(--tone-8885);
  padding: 10px;
  border-radius: 12px;
  max-width: 100%;
  font-size: 16px;
}
.tools button {
  background: var(--tone-0d65bd);
  color: var(--tone-white);
}
.tools button:disabled {
  opacity: 0.45;
}
</style>
