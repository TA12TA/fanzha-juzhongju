<script setup lang="ts">
import ActionImage from "@/components/ActionImage.vue"
import { portrait } from "@/data/icons"
import TransferText from '@/components/TransferText.vue'
import { formatBeijingTime } from '@/app/clock'
import {receipt,type Entry} from '@/game/ledger'
import { computed, ref,watch } from 'vue'
import AppHeader from '@/components/AppHeader.vue'
import { SMS_THREADS, type SmsMessage } from '@/data/sms'
import { playSound } from '@/app/sound'

/**
 * 虚构短信应用。
 *
 * 收件箱 + 会话 + 本机回复（仅保存在内存）。第二关的模拟验证码会出现在
 * 「支付宝」这条短信里；玩家可以在自己的短信应用里查看它，而不是只能
 * 从聊天里的转述看到。不读取真实短信、不申请短信权限、不发送任何内容。
 */
const props = withDefaults(
  defineProps<{
    /** 当前剧情验证码对应的短信正文；没有验证码环节时为空。 */
    messages:NonNullable<import('@/game/types').GameState['messages']>
    direct?:boolean
    ledger:Entry[]
    codeSms?: string
    /** 已读会话；由手机壳持有，离开短信应用再回来时不会重新变红。 */
    readIds?: string[]
    /** 每局随机种子：开局/重开时换顺序，重新进入应用时保持不变。 */
    seed?: number
  }>(),
  { codeSms: '', readIds: () => [], seed: 1 },
)

const emit = defineEmits<{
  (e:'message',session:string,text:string,after:number):void
  (e: 'back'): void
  (e: 'mark-read', id: string): void
}>()

const query=ref('')
const composing=ref(false)
const selectedId = ref<string | null>(props.direct?'wallet':null)
const drafts=ref<Record<string,string>>({})
const draft=computed({
 get:()=>drafts.value[selectedId.value??'']??'',
 set:text=>{if(selectedId.value)drafts.value[selectedId.value]=text}
})
function preview(id:string,last:string){
 const key=query.value.trim()
 if(!key)return drafts.value[id]?'[草稿] '+drafts.value[id]:last
 const text=messagesOf(id).reverse().find(m=>m.text.includes(key))?.text
 if(!text)return last
 const start=Math.max(0,text.indexOf(key)-8)
 return (start?'…':'')+text.slice(start)
}
const read = computed(() => props.readIds)


function shuffleThreads<T>(items: readonly T[], seed: number): T[] {
  const list = [...items]
  let state = seed >>> 0 || 0x9e3779b9
  for (let i = list.length - 1; i > 0; i -= 1) {
    state = (Math.imul(state, 1664525) + 1013904223) >>> 0
    const j = state % (i + 1)
    ;[list[i], list[j]] = [list[j], list[i]]
  }
  return list
}

const threads = computed(() => {
  const base = shuffleThreads(SMS_THREADS, props.seed)
  const rank = new Map(base.map((thread, index) => [thread.id, index]))
  const list = base.map((thread) => {
    const dynamic = thread.id === 'wallet' && props.codeSms
    const extra = messagesOf(thread.id)
    const last =
      extra[extra.length - 1]?.text ?? thread.messages[thread.messages.length - 1]?.text ?? ''
    return {
      ...thread,
      time: dynamic ? '刚刚' : thread.time,
      unread: dynamic
        ? read.value.includes('wallet-code')
          ? 0
          : Math.max(1, thread.unread)
        : read.value.includes(thread.id)
          ? 0
          : thread.unread,
      preview: dynamic ? props.codeSms : last,
    }
  })
  // 未读永远在上；同组内保持本局的随机顺序。
  return list.sort((a, b) => {
    if (a.unread !== b.unread) return b.unread - a.unread
    return (rank.get(a.id) ?? 0) - (rank.get(b.id) ?? 0)
  })
})

const selected = computed(() => threads.value.find((thread) => thread.id === selectedId.value) ?? null)

function messagesOf(id: string): SmsMessage[] {
  const base = SMS_THREADS.find((thread) => thread.id === id)?.messages ?? []
  const list = [...base]
  if(id==='wallet') for(const row of props.ledger) list.push({id:row.id,from:'them',text:receipt(row),time:formatBeijingTime(new Date(row.time))})
  if (id === 'wallet' && props.codeSms) {
    list.push({ id: 'wallet-code', from: 'them', text: props.codeSms, time: '刚刚' })
  }
  props.messages.filter(m=>m.session==='sms:'+id).forEach((m,i)=>list.push({id:'sent-'+i,text:m.text,from:'me',time:'已发送'}))
  return list
}

watch(()=>props.direct,on=>{if(on)selectedId.value='wallet'})
function openThread(id: string): void {
  playSound('tap')
  composing.value=false
  selectedId.value = id
  if (!read.value.includes(id)) emit('mark-read', id)
  // 验证码到达后要单独记“这条新短信已读”，否则之前读过钱包会让新码没有红标。
  if (id === 'wallet' && props.codeSms && !read.value.includes('wallet-code')) {
    emit('mark-read', 'wallet-code')
  }
}

function back(): void {
  if (handleBack()) return
  emit('back')
}

/** 给父级手势返回用：先退出会话，再退出应用。 */
function handleBack(): boolean {
  if(composing.value){composing.value=false;return true}
  if (!selectedId.value) return false
  playSound('tap')
  selectedId.value = null
  return true
}

defineExpose({ handleBack })

function send(): void {
  const text = draft.value.trim()
  if (!selectedId.value || !text) return
  playSound('tap')
  const id = selectedId.value
  emit('message','sms:'+id,text,0)
  draft.value = ''
}
const filtered=computed(()=>threads.value.filter(t=>[t.name,...messagesOf(t.id).map(m=>m.text)].join(' ').includes(query.value.trim())))
</script>

<template>
  <section class="sms" aria-label="短信">
    <AppHeader
      :title="selected ? selected.name : composing?'新建短信':'短信'"
      :subtitle="selected ? '短信会话' : '收件箱'"
      show-back
      @back="back"
    />

    <!-- 收件箱 -->
    <div v-if="composing" class="sms__list"><h3>选择收件人</h3>
      <button v-for="r in threads" :key="r.id" class="recipient" @click="openThread(r.id)">{{r.name}}</button>
    </div>
    <div v-else-if="!selected" class="sms__list">
      <button class="sms-new" aria-label="新建短信" @click="composing=true"><ActionImage name="plus" :size="24" /></button>
      <input type="search" v-model="query" class="local-search" placeholder="搜索短信"/><p v-if="!filtered.length">没有相关短信</p>
      <ul class="threads">
        <li v-for="thread in filtered" :key="thread.id">
          <button
            type="button"
            class="thread"
            :aria-label="`打开${thread.name}的短信`"
            @click="openThread(thread.id)"
          >
            <span class="thread__avatar" :class="`thread__avatar--${thread.tone}`" aria-hidden="true">
              <img decoding="async" loading="lazy" class="identity-picture" :src="portrait(thread.name)" alt="" />
            </span>
            <span class="thread__main">
              <span class="thread__top">
                <span class="thread__name">{{ thread.name }}</span>
                <span class="thread__time">{{ thread.time }}</span>
              </span>
              <span class="thread__preview">{{ preview(thread.id,thread.preview) }}</span>
            </span>
            <span v-if="thread.unread" class="thread__badge" :aria-label="`${thread.unread} 条未读`">
              {{ thread.unread }}
            </span>
          </button>
        </li>
      </ul>
    </div>

    <!-- 会话 -->
    <div v-else class="sms__thread">
      <ol class="bubbles">
        <li
          v-for="message in messagesOf(selected.id)"
          :key="message.id"
          class="bubble-row"
          :class="{ 'bubble-row--me': message.from === 'me' }"
        >
          <span class="bubble" :class="{ 'bubble--me': message.from === 'me' }">{{ message.text }}</span>
          <TransferText v-if="message.id==='wallet-code' && message.text.match(/\d{4,8}/)" :code="message.text.match(/\d{4,8}/)?.[0]" />
          <span class="bubble__time">{{ message.time }}</span>
        </li>
      </ol>

      <form class="composer" @submit.prevent="send">
        <input
          v-model="draft"
          type="text"
          class="composer__input"
          placeholder="回复短信"
          aria-label="回复短信"
          autocomplete="off"
        />
        <button type="submit" class="composer__send" :disabled="!draft.trim()">发送</button>
      </form>
    </div>
  </section>
</template>

<style scoped>
.sms {
  display: flex;
  flex-direction: column;
  flex: 1;
  min-height: 0;
  background: var(--c-surface-2);
}

.sms__list {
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

.threads {
  flex: none;
  margin: 0;
  padding: 0;
  list-style: none;
  overflow: hidden;
  border-radius: var(--radius-md);
  background: var(--c-surface);
  box-shadow: var(--shadow-card);
}

.thread {
  display: flex;
  align-items: center;
  gap: var(--space-3);
  width: 100%;
  min-height: 68px;
  padding: var(--space-2) var(--space-3);
  border: 0;
  border-bottom: 1px solid var(--c-line);
  background: var(--tone-transparent);
  color: inherit;
  text-align: left;
}

.threads li:last-child .thread {
  border-bottom: 0;
}

.thread:active {
  background: var(--c-surface-2);
}

.thread__avatar {
  display: grid;
  place-items: center;
  flex: none;
  width: 40px;
  height: 40px;
  border-radius: 12px;
  color: var(--tone-fff);
  font-size: var(--font-sm);
  font-weight: 700;
}

.thread__avatar--blue {
  background: linear-gradient(150deg, var(--tone-3f9bf5), var(--tone-1f6fd0));
}

.thread__avatar--green {
  background: linear-gradient(150deg, var(--tone-35b98a), var(--tone-178a63));
}

.thread__avatar--amber {
  background: linear-gradient(150deg, var(--tone-e6a64a), var(--tone-b8781d));
}

.thread__avatar--rose {
  background: linear-gradient(150deg, var(--tone-e0717d), var(--tone-b14357));
}

.thread__avatar--violet {
  background: linear-gradient(150deg, var(--tone-a77bf3), var(--tone-6d45c9));
}

.thread__avatar--slate {
  background: linear-gradient(150deg, var(--tone-8a93a6), var(--tone-5f6a7e));
}

.thread__main {
  display: flex;
  flex-direction: column;
  gap: 3px;
  flex: 1;
  min-width: 0;
}

.thread__top {
  display: flex;
  align-items: baseline;
  justify-content: space-between;
  gap: var(--space-2);
}

.thread__name {
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
  font-size: var(--font-sm);
  font-weight: 700;
}

.thread__time {
  flex: none;
  font-size: 10px;
  color: var(--c-text-tertiary);
}

.thread__preview {
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
  font-size: var(--font-xs);
  color: var(--c-text-soft);
}

.thread__badge {
  display: grid;
  place-items: center;
  flex: none;
  min-width: 18px;
  height: 18px;
  padding: 0 5px;
  border-radius: 999px;
  background: var(--c-danger);
  color: var(--tone-fff);
  font-size: 10px;
  font-weight: 700;
}

/* ============ 会话 ============ */

.sms__thread {
  display: flex;
  flex-direction: column;
  flex: 1;
  min-height: 0;
}

.bubbles {
  display: flex;
  flex-direction: column;
  gap: var(--space-3);
  flex: 1;
  min-height: 0;
  margin: 0;
  padding: var(--space-4);
  overflow-y: auto;
  overscroll-behavior: contain;
  list-style: none;
}

.bubble-row {
  display: flex;
  flex-direction: column;
  align-items: flex-start;
  gap: 3px;
  max-width: 84%;
}

.bubble-row--me {
  align-items: flex-end;
  align-self: flex-end;
}

.bubble {
  padding: 9px 12px;
  border-radius: 4px 14px 14px;
  background: var(--c-surface);
  color: var(--c-text);
  font-size: var(--font-sm);
  line-height: 1.6;
  box-shadow: 0 1px 2px var(--tone-6076919b);
}

.bubble--me {
  border-radius: 14px 4px 14px 14px;
  background: var(--c-primary);
  color: var(--tone-fff);
}

.bubble__time {
  font-size: 10px;
  color: var(--c-text-tertiary);
}

.composer {
  display: flex;
  align-items: center;
  gap: var(--space-2);
  flex: none;
  padding: var(--space-2) var(--space-3);
  border-top: 1px solid var(--c-line);
  background: var(--c-surface);
}

.composer__input {
  flex: 1;
  min-width: 0;
  min-height: 40px;
  padding: 0 var(--space-3);
  border: 1px solid var(--c-line);
  border-radius: 999px;
  outline: none;
  background: var(--c-surface-2);
  color: var(--c-text);
  font: inherit;
  font-size: 16px;
}

.composer__input:focus {
  border-color: var(--c-primary);
}

.composer__send {
  flex: none;
  min-height: 40px;
  padding: 0 var(--space-3);
  border: 0;
  border-radius: 999px;
  background: var(--c-primary);
  color: var(--tone-fff);
  font-size: var(--font-sm);
  font-weight: 700;
}

.composer__send:disabled {
  opacity: 0.45;
}
</style>
