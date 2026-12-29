<script setup lang="ts">
import { inject } from 'vue'
import {callsKey,service,duration} from '@/app/calls'
import {caption,speaker as setSpeaker} from '@/app/phoneAudio'
import {dialKey} from '@/app/sound'
import { computed, ref } from 'vue'
import AppHeader from '@/components/AppHeader.vue'
import { KEYPAD_KEYS, RECENT_CALLS, type CallRecord } from '@/data/phone'
import { playSound } from '@/app/sound'

/**
 * 虚构电话应用。
 *
 * 只有拨号盘、最近通话和本机通话界面：不申请通话权限、不发起真实呼叫，
 * 号码全部是游戏内的虚构短号。和真实手机一样，看起来能用、点了有反馈。
 */
const emit = defineEmits<{ (e:'lock'):void; (e: 'back'): void }>()

const book=ref(false)
const number = ref('')
const contact=ref<CallRecord>()
const search=ref('')
const props=defineProps<{blocked?:boolean;calls:{number:string;time:number;seconds?:number;direction?:CallRecord["direction"]}[]}>()
const records=computed<CallRecord[]>(()=>[...props.calls.map(c=>({id:String(c.time),name:service(c.number)?.[0]??RECENT_CALLS.find(r=>r.number===c.number)?.name??c.number,number:c.number,time:new Date(c.time).toLocaleTimeString()+(c.seconds!==undefined?' · '+duration(c.seconds):''),direction:c.direction??'out' as const})),...RECENT_CALLS])
const {call,speaker,menu,connected,label,answer,start,finish,respond}=inject(callsKey)!
const matchedName = computed(() => {
  const hit = RECENT_CALLS.find((item) => item.number === number.value)
  return service(number.value)?.[0]??hit?.name ?? ''
})

function append(digit: string): void {
  if (number.value.length >= 14) return
  dialKey(digit)
  number.value += digit
}

function backspace(): void {
  playSound('tap')
  number.value = number.value.slice(0, -1)
}

function dial(): void {
  if (props.blocked||call.value || !number.value) return
  playSound('tap')
  start({id:'dial',name:matchedName.value||'未知号码',number:number.value,time:'刚刚',direction:'out'})
}
function callRecent(record:CallRecord){
  if(props.blocked||call.value)return
  number.value=record.number
  start(record)
}
function hangUp(){finish()}

function toggleSpeaker(): void {
  playSound('tap')
  speaker.value = !speaker.value
  setSpeaker(speaker.value)
}

/** 返回交由手机外壳折叠为通话胶囊。 */
function handleBack(): boolean {
  if(!call.value&&contact.value){contact.value=undefined;return true}
  if(book.value&&!call.value){book.value=false;return true}
  return false
}

defineExpose({ handleBack })
const filtered=computed(()=>records.value.filter(r=>(r.name+r.number).replace(/[\s-]/g,'').toLowerCase().includes(search.value.replace(/[\s-]/g,'').toLowerCase())))
</script>

<template>
  <section class="phone" aria-label="电话">
    <AppHeader :inert="!!call || undefined"  :title="contact?.name || (book?'联系人':'电话')" show-back @back="emit('back')" />

    <div v-if="contact" :inert="!!call || undefined" class="phone__body">
<h2>{{contact.name}}</h2><p>{{contact.number}}</p><button class="local-tab" :disabled="blocked" @click="callRecent(contact)">拨打电话</button>
<h3>通话记录</h3><p v-for="r in records.filter(r=>r.number===contact?.number)" :key="r.id">{{r.time}} · {{r.direction==='out'?'呼出':'来电'}}</p>
</div><div v-else :inert="!!call || undefined" class="phone__body">
      <template v-if="!book"><div class="dial">
        <span class="dial__hint">{{ matchedName || '输入号码' }}</span>
        <span class="dial__number">{{ number || '——' }}</span>
        <button v-if="number" type="button" class="dial__back" aria-label="删除一位" @click="backspace">
          <svg viewBox="0 0 24 24" width="20" height="20" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">
            <path d="M20 6H9l-5 6 5 6h11Z" />
            <path d="m13 9 5 6m0-6-5 6" />
          </svg>
        </button>
      </div>

      <div class="keypad" aria-label="拨号键盘">
        <button
          v-for="key in KEYPAD_KEYS"
          :key="key.digit"
          type="button"
          class="key"
          :aria-label="`输入 ${key.digit}`"
          @click="append(key.digit)"
        >
          <span class="key__digit">{{ key.digit }}</span>
          <span v-if="key.letters" class="key__letters">{{ key.letters }}</span>
        </button>
      </div>

      <button type="button" class="dialbtn" :disabled="blocked || !number" aria-label="拨号" @click="dial">
        <svg viewBox="0 0 24 24" width="28" height="28" fill="currentColor" aria-hidden="true">
          <path d="M6.6 10.8c1.4 3.1 3.5 5.2 6.6 6.6l2.2-2.2c.3-.3.7-.4 1.1-.2 1 .4 2 .6 3 .6.6 0 1 .4 1 1v3c0 .6-.4 1-1 1C10.6 20.6 3.4 13.4 3.4 4.5c0-.6.4-1 1-1h3c.6 0 1 .4 1 1 0 1 .2 2 .6 3 .1.4 0 .8-.2 1.1Z" />
        </svg>
      </button>

      </template><section class="recents" aria-label="最近通话">
        <h2 class="recents__title">{{book?'联系人':'最近通话'}}</h2>
        <input v-model="search" class="local-search" type="search" placeholder="搜索姓名或号码"/><p v-if="!filtered.length">未找到通话记录</p>
<ul class="recents__list">
          <li class="callrow" v-for="record in (book?RECENT_CALLS.filter(r=>(r.name+r.number).includes(search)):filtered)" :key="record.id">
            <button type="button" :disabled="blocked" class="recent" :aria-label="(book?'查看':'呼叫')+record.name" @click="book?contact=record:callRecent(record)">
              <span class="recent__avatar" :class="`recent__avatar--${record.direction}`" aria-hidden="true">
                {{ record.name.slice(0, 1) }}
              </span>
              <span class="recent__main">
                <span class="recent__name">{{ record.name }}</span>
                <span v-if="!book" class="recent__meta">{{record.direction==='missed'?'未接 · ':record.direction==='in'?'来电 · ':''}}{{ record.time }} · {{ record.number }}</span>
              </span>
              <svg width="22" height="22" viewBox="0 0 24 24"><path fill="#18ae60" d="M3 3H8L10 8L7 11Q9 15 14 17L17 14L22 16V21C12 23 1 12 3 3Z"/></svg>
            </button><button v-if="!book" class="contact-info" :aria-label="'详情 '+record.name" @click="contact=record">ⓘ</button>
          </li>
        </ul>
      </section>
    </div>

    <nav class="number-tabs" v-if="!contact&&!call"><button :aria-pressed="!book" @click="book=false;search=''">电话</button><button :aria-pressed="book" @click="book=true;search=''">联系人</button></nav>
    <div v-if="call" class="call" role="dialog" aria-modal="true" :aria-label="`呼叫${call.name}`">
      <p class="call__status">{{caption || "正在呼叫"}}</p>

      <div class="call__identity">
        <div class="call__avatar" aria-hidden="true">{{ call.name.slice(0, 1) }}</div>
        <h2 class="call__name">{{ call.name }}</h2>
        <p class="call__number">{{ call.number }}</p>
      </div>

      <button class="call-lock" @click="emit('lock')">锁屏</button>
      <p class="call-time">{{label}}</p>
      <section v-if="menu" class="call-menu">
        <small>本机体验 · 未连接真实服务，紧急情况请使用系统电话</small>
        <template v-if="connected">
          <button v-for="i in [1,2]" :key="i" :aria-pressed="answer===i" @click="respond(i)">{{i}}　{{menu[i*2]}}</button>
          <button v-if="answer" @click="respond(0)">返回语音菜单</button>
        </template>
      </section>
      <div class="call__actions">
        <div class="call__action">
          <button
            type="button"
            class="call__tool"
            :class="{ 'call__tool--on': speaker }"
            :aria-pressed="speaker"
            aria-label="免提"
            @click="toggleSpeaker"
          >
            <svg viewBox="0 0 24 24" width="24" height="24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">
              <path d="M4 9h3l4-3v12l-4-3H4Z" />
              <path d="M15 9.5a4 4 0 0 1 0 5" />
              <path d="M17.5 7a7 7 0 0 1 0 10" />
            </svg>
          </button>
          <span class="call__actionlabel" aria-hidden="true">{{ speaker ? '免提已开' : '免提' }}</span>
        </div>

        <div class="call__action">
          <button type="button" class="call__end" aria-label="挂断" @click="hangUp">
            <svg viewBox="0 0 24 24" width="30" height="30" fill="currentColor" aria-hidden="true">
              <path d="M12 9c-1.6 0-3.15.25-4.6.72v3.1c0 .39-.23.74-.56.9-.98.49-1.87 1.12-2.66 1.85-.18.18-.43.28-.7.28-.28 0-.53-.11-.71-.29L.29 13.08a.956.956 0 0 1-.29-.7c0-.28.11-.53.29-.71C3.34 8.78 7.46 7 12 7s8.66 1.78 11.71 4.67c.18.18.29.43.29.71 0 .27-.11.52-.29.7l-2.48 2.48a.956.956 0 0 1-.7.29c-.28 0-.53-.11-.71-.29-.79-.73-1.68-1.36-2.66-1.85a.996.996 0 0 1-.56-.9v-3.1C15.15 9.25 13.6 9 12 9Z" />
            </svg>
          </button>
          <span class="call__actionlabel" aria-hidden="true">挂断</span>
        </div>
      </div>
    </div>
  </section>
</template>

<style scoped>
.callrow{display:flex;align-items:center}.contact-info{border:0;color:var(--c-primary);padding:12px;font-size:22px;background:none}
.phone {
  position: relative;
  display: flex;
  flex-direction: column;
  flex: 1;
  min-height: 0;
  background: var(--c-surface-2);
}

.phone__body {
  display: flex;
  flex-direction: column;
  gap: var(--space-3);
  flex: 1;
  min-height: 0;
  padding: var(--space-3) var(--space-4) var(--space-5);
  overflow-y: auto;
  overscroll-behavior: contain;
  -webkit-overflow-scrolling: touch;
}

.phone__body > * {
  flex: none;
}

.dial {
  position: relative;
  display: flex;
  flex-direction: column;
  align-items: center;
  gap: 2px;
  min-height: 82px;
  padding: var(--space-3);
  border-radius:var(--radius-md);
  background: var(--c-surface);
  box-shadow: var(--shadow-card);
}

.dial__hint {
  min-height: 17px;
  font-size: var(--font-xs);
  color: var(--c-text-soft);
}

.dial__number {
  max-width: 100%;
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
  font-size: 25px;
  font-weight: 600;
  letter-spacing: 0.08em;
  font-variant-numeric: tabular-nums;
}

.dial__back {
  position: absolute;
  right: var(--space-2);
  bottom: var(--space-2);
  width: 34px;
  height: 34px;
  border: 0;
  border-radius: 50%;
  background: var(--c-surface-2);
  color: var(--c-text-soft);
  font-size: 17px;
}

.keypad {
  display: grid;
  grid-template-columns: repeat(3, 1fr);
  gap: var(--space-2);
}

.key {
  display: flex;
  flex-direction: column;
  align-items: center;
  justify-content: center;
  width:clamp(52px,15vw,64px);
  aspect-ratio:1;
  justify-self:center;
  border: 0;
  border-radius:50%;
  background: var(--c-surface);
  color: var(--c-text);
  box-shadow: 0 1px 3px var(--tone-6076919b);
}

.key:active {
  background: var(--c-primary-soft);
}

.key__digit {
  font-size: 22px;
  line-height: 1.05;
  font-variant-numeric: tabular-nums;
}

.key__letters {
  margin-top: 1px;
  font-size: 8px;
  font-weight: 700;
  letter-spacing: 0.12em;
  color: var(--c-text-soft);
}

.dialbtn {
  align-self: center;
  display: grid;
  place-items: center;
  width: 54px;
  height: 54px;
  border: 0;
  border-radius: 50%;
  background: var(--c-accent);
  color: var(--tone-fff);
  font-size: 24px;
  box-shadow: 0 6px 14px var(--tone-a49c220b);
}

.dialbtn:disabled {
  opacity: 0.4;
  box-shadow: none;
}

.recents {
  display: flex;
  flex-direction: column;
  gap: var(--space-2);
}

.recents__title {
  font-size: var(--font-sm);
  font-weight: 700;
  color: var(--c-text-soft);
}

.recents__list {
  margin: 0;
  padding: 0;
  list-style: none;
  overflow: hidden;
  border-radius: var(--radius-md);
  background: var(--c-surface);
  box-shadow: var(--shadow-card);
}

.recent {
  display: flex;
  align-items: center;
  gap: var(--space-3);
  width: 100%;
  min-height: 58px;
  padding: var(--space-2) var(--space-3);
  border: 0;
  border-bottom: 1px solid var(--c-line);
  background: var(--tone-transparent);
  color: inherit;
  text-align: left;
}

.recents__list li:last-child .recent {
  border-bottom: 0;
}

.recent__avatar {
  display: grid;
  place-items: center;
  flex: none;
  width: 34px;
  height: 34px;
  border-radius: 50%;
  background: var(--c-primary-soft);
  color: var(--c-primary);
  font-size: var(--font-sm);
  font-weight: 700;
}

.recent__avatar--missed {
  background: var(--tone-fde8e4);
  color: var(--c-danger);
}

.recent__avatar--out {
  background: var(--tone-e7f6ef);
  color: var(--c-accent);
}

.recent__main {
  display: flex;
  flex-direction: column;
  gap: 1px;
  flex: 1;
  min-width: 0;
}

.recent__name {
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
  font-size: var(--font-sm);
  font-weight: 600;
}

.recent__meta {
  font-size: 11px;
  color: var(--c-text-soft);
}

.recent__icon {
  flex: none;
  color: var(--c-accent);
  font-size: 17px;
}

/* ============ 通话界面 ============ */

.call {
  overflow-y:auto;gap:16px;  position: absolute;
  inset: 0;
  z-index: 20;
  display: flex;
  flex-direction: column;
  align-items: center;
  padding: var(--space-5) var(--space-4) calc(var(--space-5) + var(--safe-bottom));
  background: radial-gradient(circle at 50% 24%, var(--tone-1d3d34) 0, var(--tone-10231f) 48%, var(--tone-091612) 100%);
  color: var(--tone-f4fbf8);
  animation: call-in var(--dur-base) ease both;
}

@keyframes call-in {
  from {
    opacity: 0;
    transform: translateY(10px);
  }
}

.call__identity {
  display: flex;
  flex-direction: column;
  align-items: center;
  justify-content: center;
  flex: 1;
  width: 100%;
  min-height: 0;
}

.call__avatar {
  display: grid;
  place-items: center;
  width: 96px;
  height: 96px;
  border-radius: 50%;
  background: var(--tone-a0ac8502);
  box-shadow:
    0 0 0 8px var(--tone-58879084),
    0 18px 40px var(--tone-26abe301);
  font-size: 38px;
  font-weight: 700;
}

.call__status {
  max-width:90%;line-height:1.6;text-align:center;
  margin: var(--space-2) 0 0;
  font-size: var(--font-xs);
  letter-spacing: 0.08em;
  color: var(--tone-bbcd38ff);
}

.call__name {
  max-width: 100%;
  margin-top: var(--space-4);
  font-size: 28px;
  font-weight: 700;
  line-height: 1.2;
  text-align: center;
  overflow-wrap: anywhere;
}

.call__number {
  margin-top: var(--space-1);
  font-size: var(--font-sm);
  color: var(--tone-bbcd38ff);
  letter-spacing: 0.08em;
}

.call__actions {
  display: flex;
  align-items: flex-start;
  justify-content: center;
  gap: var(--space-6);
  width: 100%;
  margin-top: 0;
  padding-bottom: var(--space-2);
}

.call__action {
  display: flex;
  flex-direction: column;
  align-items: center;
  gap: 8px;
}

.call__tool {
  display: grid;
  place-items: center;
  width: 60px;
  height: 60px;
  border: 1px solid var(--tone-69b23e0a);
  border-radius: 50%;
  background: var(--tone-7f46531f);
  color: inherit;
}

.call__tool--on {
  background: var(--tone-fda3cb23);
  border-color: var(--tone-d9371bc6);
}

.call__tool svg {
  display: block;
  width: 24px;
  height: 24px;
}

.call__actionlabel {
  font-size: var(--font-xs);
  line-height: 1;
  color: var(--tone-8b118fcc);
}

.call__end {
  display: grid;
  place-items: center;
  width: 60px;
  height: 60px;
  border: 0;
  border-radius: 50%;
  background: var(--tone-d84b3f);
  color: var(--tone-fff);
  box-shadow:
    0 8px 20px var(--tone-26abe301),
    inset 0 1px 0 var(--tone-602ae8cd);
  transition: transform var(--dur-fast) ease, background-color var(--dur-fast) ease;
}

.call__end:active {
  transform: scale(0.95);
  background: var(--tone-c63d32);
}

.call__end svg {
  display: block;
  width: 30px;
  height: 30px;
}

@media (prefers-reduced-motion: reduce) {
  .call {
  overflow-y:auto;gap:16px;    animation: none;
  }
}
.call .call__identity{flex:1 0 auto;gap:6px}
.call .call__status{font-size:16px;color:var(--tone-fff);min-height:3.2em}
.call-menu{display:grid;gap:10px;text-align:center;width:min(100%,320px)}
.call-menu button{border:0;background:var(--tone-ffffff20);border-radius:18px;color:var(--tone-white);min-height:48px}
.call-menu button[aria-pressed=true]{background:var(--tone-136d59)}
.call-time{font-variant-numeric:tabular-nums}
</style>
