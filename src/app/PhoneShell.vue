<script setup lang="ts">
import ActionImage from "@/components/ActionImage.vue"
import { portrait } from "@/data/icons"
import {callsKey,useCalls,duration,type HistoryEvent} from './calls'
import {onUnmounted,provide} from 'vue'
import {inCall} from './output'
import {resumeLabel} from '@/game/engine'
import {useArrival} from './arrival'
import {noticeIcon} from '@/data/icons'
import {useMotion,exitFrame} from './motion'
import {ring} from './native'
import {hardware} from './device'
import { formatBeijingTime } from '@/app/clock'
import { useShadeMotion } from './shadeMotion'
import {actionSound} from '@/game/actionSound'
import {caption,playLine,stopLine,speaker} from './phoneAudio'

import BookingScene from '@/scenes/BookingScene.vue'
import DirectoryScene from '@/scenes/DirectoryScene.vue'
import {booking,type BookingId} from '@/data/market'
import Controls from '@/components/Controls.vue'
import {device,useDeviceClock,networkError,online} from './device'
import type {PhoneNotification} from './notifications'
import {setVolume} from './musicPlayer'
import Billing from '@/components/Billing.vue'
import type {Offer} from '@/data/services'
import {receipt,type Action} from '@/game/ledger'
import { computed, nextTick, onBeforeUnmount, onMounted, ref, watch } from 'vue'
import AntiFraudDialog from '@/components/AntiFraudDialog.vue'
import BottomNav from '@/components/BottomNav.vue'
import NotificationBanner from '@/components/NotificationBanner.vue'
import OverlaySheet from '@/components/OverlaySheet.vue'
import PhoneStatusBar from '@/components/PhoneStatusBar.vue'
import RecentsSheet from '@/components/RecentsSheet.vue'
import MiniPlayer from '@/components/MiniPlayer.vue'
import ChatScene from '@/scenes/ChatScene.vue'
import EndingScene from '@/scenes/EndingScene.vue'
import HomeScene from '@/scenes/HomeScene.vue'
import IntroScene from '@/scenes/IntroScene.vue'
import ManualScene from '@/scenes/ManualScene.vue'
import MusicScene from '@/scenes/MusicScene.vue'
import PhoneScene from '@/scenes/PhoneScene.vue'
import PlainAppScene from '@/scenes/PlainAppScene.vue'
import ReviewScene from '@/scenes/ReviewScene.vue'
import SettingsScene from '@/scenes/SettingsScene.vue'
import ShopScene from '@/scenes/ShopScene.vue'
import SmsScene from '@/scenes/SmsScene.vue'
import VideoScene from '@/scenes/VideoScene.vue'
import WalletScene from '@/scenes/WalletScene.vue'
import {
  chatViewForNode,
  debriefOptionOf,
  hasUnreadMessage,
  preferredChatView,
  sceneForNode,
  startOptionOf,
  type AppId,
  type ChatView,
  type PlainAppId,
} from '@/app/navigation'
import { useNoticeViewport } from './noticeViewport'
import { useNotifications } from '@/app/notifications'
import { useSettings } from '@/app/settings'
import { resetChatReveal } from '@/app/chatReveal'
import { resetClassGroupNews } from '@/app/classNews'
import { codeMatches, generateCode, renderSms } from '@/app/smsCode'
import { playSound, setSoundEnabled } from '@/app/sound'
import { attachMusicAudio, musicState, stopMusic } from '@/app/musicPlayer'
import { useGame } from '@/app/useGame'
import { REMINDER_HEADLINE, REMINDER_TITLE, reminderFor } from '@/data/antifraud'
import { BRAND } from '@/data/levels/shared'
import { codeGateFor, popupCountdownFor, wantsReminderPopup } from '@/game/level'
import type { PlayableLevel } from '@/game/level'
import type { OptionId } from '@/game/types'

/**
 * 一部正在运行的虚构手机（**对应一个关卡**）。
 *
 * 职责边界：
 * - 剧情与金额：只通过 `game.dispatch(optionId)` 变更（引擎统一处理）。
 * - UI 导航：本组件维护「当前看哪一层」，切换视图不影响剧情。
 * - 关卡数据：本组件不含任何具体关卡的节点名或话术，全部来自 `props.level`。
 *
 * 关卡大厅在外层（`AppShell.vue`）：切关时本组件会被整体重挂载，
 * 因此通知队列、最近任务、当前视图都会自然回到该关的初始状态，
 * 而剧情进度早已由 `dispatch` 落盘，不会丢。
 */
const props = defineProps<{
  /** 当前关卡（可玩）。 */
  level: PlayableLevel
  /**
   * 壁纸主题（白天/夜间）。
   *
   * 由根壳解析后传进来，而不是在这里再调一次 `useTheme()`：
   * - 首屏是大厅，主题属性必须由根壳负责设置（否则大厅读不到主题）；
   * - `useTheme()` 卸载时会摘掉 `<html>` 上的属性，重复持有会在
   *   「从手机退回大厅」时把根壳需要的属性一并摘掉。
   */
  theme: 'day' | 'night'
  /**
   * 是否显示进入关卡时的壁纸交接层。
   * 由根壳在飞行转场结束后打开，等这层新手机完成挂载再淡出。
   */
  handoff?: boolean
}>()

const emit = defineEmits<{
  /** 请求打开关卡大厅（只切界面，不改进度）。 */
  (e: 'open-levels'): void
  /** 请求清空全部关卡进度（外层负责清档并刷新大厅）。 */
  (e: 'clear-all'): void
}>()

/** 当前显示的层。 */
type ViewId = 'booking'|'directory'
  | 'intro'
  | 'home'
  | 'chat'
  | 'wallet'
  | 'manual'
  | 'result'
  | 'review'
  | 'photos'
  | 'notifications'
  | 'settings'
  | 'shop'
  | 'music'
  | 'video'
  | 'phone'
  | 'sms'

const game = useGame(props.level.meta.id)
const { state } = game
const { settings } = useSettings()
const notices = useNotifications('fj:notifications:'+props.level.meta.id)
function recordCall(event:HistoryEvent){
 const calls=state.value.personal.calls.filter(c=>c.time!==event.time||c.number!==event.number)
 game.personal({calls:[event,...calls].slice(0,30)})
}
const lineSession=useCalls(recordCall)
provide(callsKey,lineSession)
const {call:outgoing,label:callLabel,finish:hangup}=lineSession
let alarmTimer: ReturnType<typeof setTimeout>|undefined
watch(()=>state.value.personal.alarm,time=>{
 clearTimeout(alarmTimer)
 if(time)alarmTimer=setTimeout(()=>{
   game.personal({alarm:0})
   notices.push({kind:'message',target:'clock',title:'时钟',body:'提醒时间到了 · '+formatBeijingTime(new Date(time))})
   playSound(state.value.personal.timer?'timer':'alarm')
 },Math.max(0,time-Date.now()))
},{immediate:true})
const provider=ref<BookingId>('美团')
const orderId=ref<string>()
const videoId=ref('')
function launch(name:BookingId|'directory',id?:string){
 if(name==='directory'){videoId.value='';view.value='directory';return}
 provider.value=name
 orderId.value=id
 view.value='booking'
}
function share(name:string,text:string){
 const id=name==='妈妈'?'mom':'classgroup'
 game.message(id,text,Number.MAX_SAFE_INTEGER)
 chatView.value=id
 view.value='chat'
}
const bill = ref<Offer|null>()
// Native inert stops focus and pointer targeting, but not dispatchEvent or .click().
const frame = ref<HTMLElement>()
const activationEvents = ['click','dblclick','beforeinput','input','change','submit','keydown','pointerdown','touchstart','touchend'] as const
function guardActivation(event: Event) {
  const el = event.target
  if (!(el instanceof Element)) return
  if (el.closest('[inert]') || (bill.value !== undefined && !el.closest('[data-billing]'))) {
    if (event.cancelable) event.preventDefault()
    event.stopImmediatePropagation()
  }
}
onMounted(() => {
  for (const name of activationEvents) frame.value?.addEventListener(name, guardActivation, {capture:true,passive:false})
})
onBeforeUnmount(() => {
  for (const name of activationEvents) frame.value?.removeEventListener(name, guardActivation, true)
})
const receiptId=ref<string>()
watch(bill,next=>{if(next!==null)receiptId.value=undefined})
function commit(action:Action){
  if(action.type!=='settle' && !online.value)return
  if(!game.transact(action)){playSound('failure');return}
  if(action.type==='apply'||action.type==='exchange'||action.type==='settle'){
    const order=state.value.ledger.find(x=>x.id===action.id)!
    const change = action.type==='exchange' || (action.type==='settle' && !order.review && (order.exchangeReview || order.exchangedFrom))
    const body=change && order.exchangeReview ? '改签'+(order.exchangeReview.result??'审核中') : change ?'改签成功 · '+(order.fareChange ? (order.fareChange>0?'补款 ¥':'退回 ¥')+Math.abs(order.fareChange):'免差价'):action.type==='apply'?'退款审核中':
      order.review?.result==='拒绝'?'退款被拒绝':order.review?.result==='超时'?'退款审核超时':'退款到账 ¥'+((order.review?.requested??0)-(order.review?.fee??0))
    if(action.type==='settle'&&order.review?.result==='到账')playSound('refund')
    notices.push({kind:'message',target:'order',title:'支付宝',body:order.title+' · '+body,order:order.id})
    return
  }
  bill.value=view.value==='booking'?undefined:null
  playSound(action.type==='pay'?'confirm':action.type)
  const row=state.value.ledger[state.value.ledger.length-1]!
  notices.push({kind:'message',target:'order',title:'支付宝',body:receipt(row)+' · 流水 '+state.value.ledger.length,order:row.refundOf??row.id})
}

/** 音效总开关跟随设置。 */
watch(
  () => settings.value.sound,
  (on) => setSoundEnabled(on),
  { immediate: true },
)

/**
 * 首次进入从锁屏开始；重进已完成的关卡时，直接落在结局/复盘，
 * 而不是回到桌面让玩家找不到「看复盘 / 返回大厅」这些按钮。
 * 进行中的聊天/钱包仍回桌面，保留原有的「继续当前事项」入口。
 */
function initialView(): ViewId {
  if (state.value.node === props.level.startNode) return 'intro'
  const target = sceneForNode(props.level, state.value.node)
  return target === 'result' || target === 'review' ? target : 'home'
}

const view = ref<ViewId>(initialView())
const incoming=props.level.meta.incoming
const {waiting,start:startArrival,reset:resetArrival}=useArrival(props.level.meta.id,view.value==='intro',()=>{
  const text=props.level.meta.startNotice
  if(text && (!incoming || view.value!=='home'))pushMessage(incoming?'电话':BRAND.chat,text)
})
const segment=computed(()=>incoming?.segments?.[state.value.node])
const spoken=computed(()=>waiting.value?undefined:state.value.node===incoming?.node?incoming?.clip:segment.value?.clip)
const storyStarted=ref(0),storySeconds=ref(0),missed=ref(state.value.personal.calls.some(c=>c.direction==='missed' && c.number===incoming?.name)),screenLocked=ref(false)
watch([outgoing,storyStarted],()=>{inCall.value=!!(outgoing.value||storyStarted.value)},{flush:'sync'})
onBeforeUnmount(()=>{inCall.value=false})
const ringing=computed(()=>!storyStarted.value&&!missed.value&&!outgoing.value&&!waiting.value&&!device.airplane&&!hardware.offline&&state.value.node===incoming?.node&&view.value==='home')
let missedTimer=0,storyTimer=0
function endStory(){
  if(!storyStarted.value)return
  window.clearInterval(storyTimer)
  recordCall({number:incoming!.name,time:storyStarted.value,direction:'in',seconds:storySeconds.value})
  storyStarted.value=0
  stopLine()
}
function hangStory(){
  endStory()
  if(incoming && spoken.value)submit(segment.value?.hangup??incoming.decline)
}
function markMissed(){
  if(!incoming)return
  missed.value=true
  recordCall({number:incoming.name,time:Date.now(),direction:'missed'})
  pushMessage('电话','未接来电 · '+incoming.name)
}
function acceptStory(){
  if(!incoming||!spoken.value||storyStarted.value||outgoing.value)return
  storyStarted.value=Date.now()
  storySeconds.value=0
  storyTimer=window.setInterval(()=>{storySeconds.value=Math.floor((Date.now()-storyStarted.value)/1000)},500)
  recordCall({number:incoming.name,time:storyStarted.value,direction:'in'})
  speaker(true)
  playLine(spoken.value)
}
watch(ringing,on=>{
  ring(on)
  window.clearTimeout(missedTimer)
  if(on){
    speaker(true)
    playLine('ring')
    missedTimer=window.setTimeout(()=>{if(ringing.value)markMissed()},35000)
  }else if(caption.value==='来电')stopLine()
},{immediate:true})
watch([view,()=>state.value.node,()=>device.airplane,()=>hardware.offline],([screen,node,air,off],old)=>{
  if(!incoming)return
  if(!spoken.value || air || off){endStory();return}
  if(storyStarted.value && old[1]!==node){speaker(true);playLine(spoken.value!)}
  else if(screen==='chat' && !waiting.value && (old[0]!==screen||old[1]!==node))acceptStory()
})
watch([outgoing,storyStarted],()=>{if(!outgoing.value&&!storyStarted.value)screenLocked.value=false})
onUnmounted(()=>{ring(false);window.clearTimeout(missedTimer);window.clearInterval(storyTimer)})
const musicEl = ref<HTMLAudioElement | null>(null)
const showMiniPlayer = computed(
  () => musicState.playing && view.value !== 'music' && view.value !== 'intro',
)
/** 当前场景暴露的二级返回处理（会话/详情/通话/查看器/评论面板）。 */
const sceneRef = ref<{ toolOpen?:boolean; directoryApp?:string; toggleOverview?:()=>void; openClock?:()=>void; openCamera?:()=>void; openCalendar?:()=>void; handleBack?: () => boolean } | null>(null)
/** 短信已读状态放在手机壳里，退出短信应用再回来仍然保留。 */
const smsDirect=ref(false)
watch(view,next=>{if(next!=='sms')smsDirect.value=false})
const smsRead = ref<string[]>([])
/** 每局随机一次短信顺序：重开本局会换一批，重新进入短信应用不会换。 */
const smsSeed = ref(makeSmsSeed())
/**
 * 「继续当前事项」的解锁状态。
 *
 * 初始为 false：刚解锁、通知刚弹出时桌面上不显示这个入口，避免玩家
 * 还没看过剧情就先看到「继续」。玩家进入过消息/钱包/结局/复盘后，
 * 再回到桌面，才允许显示；点通知进入和从图标进入都算进入过事项。
 */
const resumeReady = ref(state.value.node !== props.level.startNode)
const profileOpen = ref(false)
const confirmRestart = ref(false)
const confirmClearAll = ref(false)
/** 最近任务面板是否展开（Android 三大金刚键的第三个键）。 */
const recentsOpen = ref(false)
/**
 * 最近打开过的应用（最新在前，去重，最多 4 个）。
 * 纯 UI 状态：只记录「开过哪些应用」，不涉及剧情与金额。
 */
const recentApps = ref<AppId[]>([])
/** 提交后立即禁用按钮，避免连点导致二次扣款。 */
const submitting = ref(false)

/**
 * 换页动画类型。
 * - `unlock`：锁屏 → 桌面，桌面像被「揭开」一样进来；
 * - `app`：应用之间切换，新界面轻微滑入。
 * 只影响视觉：动画是 CSS 挂载动画，元素立即出现在 DOM 里，
 * 不会延迟玩家操作（`prefers-reduced-motion` 下由 token 归零）。
 */
const transitionKind = ref<'unlock' | 'app'>('app')

/**
 * 相册的挂载钥匙：每次从桌面重新打开相册时 +1，
 * 让相册重新挂载、回到网格第一屏，而不是停在上次翻到的那张照片。
 */
const photosKey = ref(0)

/** 商城的初始页：从订单入口进入时直接落到「订单」。 */
const shopTab = ref<'home' | 'orders'>('home')

/** 九个真正的应用（结局/复盘/桌面/锁屏不算应用）。 */
const APP_IDS: AppId[] = [
  'chat',
  'wallet',
  'manual',
  'photos',
  'notifications',
  'settings',
  'shop',
  'music',
  'video',
  'phone',
  'sms',
]

/** 把当前视图收敛成「应用 id」；不是应用时返回 null。 */
function asAppId(value: ViewId): AppId | null {
  return APP_IDS.includes(value as AppId) ? (value as AppId) : null
}

watch(view, (next, prev) => {
  // 换页动画：从锁屏进桌面用解锁动画，其余用应用切换动画。
  transitionKind.value = prev === 'intro' && next === 'home' ? 'unlock' : 'app'

  const app = asAppId(next)
  if (!app) return
  recentApps.value = [app, ...recentApps.value.filter((a) => a !== app)].slice(0, 4)
})

/** 打开最近任务面板。 */
function openRecents(): void {
  shade.value=false
  playSound('tap')
  recentsOpen.value = true
}

/** 关闭最近任务面板。 */
function closeRecents(): void {
  playSound('tap')
  recentsOpen.value = false
}

/** 从最近任务切到某个应用（只切视图，不影响剧情）。 */
function openFromRecents(app: AppId): void {
  playSound('tap')
  recentsOpen.value = false
  if(app==='notifications'){openNotificationCenter();return}
  view.value = app
}

/** 当前展示的通知与等待条数。 */
const currentNotice = computed(() => notices.current.value)
const waitingCount = computed(() => notices.waitingCount.value)
/** 退场动画状态（由通知队列管理）。 */
const noticeLeaving = computed(() => notices.leaving.value)

/**
 * 当前展示的「国家反诈中心」弹窗正文（null = 不显示）。
 *
 * 只有关卡数据 `popupReminders` 里列出的节点才会用弹窗，其余节点仍是横幅。
 * 弹窗是模态的、必须点一下才能继续 —— 所以绝不能每个节点都弹，
 * 否则玩家会开始无脑点「知道了」，等于没弹。
 */
const antifraudDialog = ref<{ body: string; countdownSeconds: number } | null>(null)

/**
 * 延迟弹窗：例如第三关先看到「来电」通知，点进会话后才弹反诈预警。
 * 只对关卡数据里 deferredPopupNodes 列出的节点生效，且每个节点只弹一次。
 */
const deferredPopupNodes = computed(() => new Set(props.level.deferredPopupNodes ?? []))
const shownDeferredPopups = new Set<string>()
/** 反诈弹窗按内容去重：同一条提醒只弹一次。 */
const shownAntifraudDialogs = new Set<string>()
/** 开场诈骗消息只触发一次反诈提醒；点击横幅或通知中心都算。 */

/** 关闭弹窗：玩家已读完。 */
const pendingWarnings: {body:string;countdownSeconds:number}[]=[]
function closeAntifraudDialog(): void {
  antifraudDialog.value = pendingWarnings.shift() ?? null
}

/**
 * 推送反诈预警。
 *
 * 两种呈现，由关卡数据决定：
 * - 普通节点 → 顶部横幅，轻提示、不打断操作；
 * - `popupReminders` 里列出的关键节点 → **国家反诈中心弹窗**，
 *   必须点一下才能继续。这类节点是「真的可能正在被骗」的分水岭。
 *
 * 无论哪种都记进通知中心，方便回看；是否弹出仍受「顶部弹出通知」开关控制。
 */
function pushAntifraud(node = state.value.node, force = false): void {
  const body = reminderFor(props.level.meta.id, node)
  if (!body) return
  // 延迟弹窗节点在“来电/通知”阶段只记录，不立刻打断桌面。
  if (!force && deferredPopupNodes.value.has(node)) return
  const item = { kind: 'antifraud' as const, title: REMINDER_TITLE, body }

  if (wantsReminderPopup(props.level, node)) {
    // 只记录 + 弹窗，不进横幅队列 —— 同一条内容不该在两个地方各说一遍。
    notices.record(item)
    const dialogKey = `${REMINDER_TITLE}\u0000${body}`
    if (settings.value.banner && !shownAntifraudDialogs.has(dialogKey)) {
      shownAntifraudDialogs.add(dialogKey)
      const warning = {
        body,
        countdownSeconds: popupCountdownFor(props.level, node),
      }
      if(antifraudDialog.value)pendingWarnings.push(warning)
      else antifraudDialog.value=warning
    }
    return
  }

  if (!settings.value.banner) {
    // 关闭弹出时只记录，不进入展示队列，避免不可见的通知占用队列与定时器。
    notices.record(item)
    return
  }
  notices.push(item)
}

/**
 * 推送消息类通知，与预警分开。
 * 排在队列末尾，等当前通知播完后自动接上。
 */
function pushMessage(title: string, body: string): void {
  if (!settings.value.banner) {
    notices.record({ kind: 'message', title, body })
    return
  }
  notices.push({ kind: 'message',target:title==='电话'?'phone':'chat',title,body })
}

/* ============================================================
 * 模拟验证码
 * ============================================================
 * 骗局里最要命的一步是「把短信验证码念给我」。只让玩家读一句
 * "验证码不能给" 是学不会的，所以这一步真的做出来：
 * 短信以通知的形式弹出（本地随机生成，不读真实短信、不上传），
 * 玩家必须把它填回去；填错了对方会再发一条新的。
 */

/** 当前节点是否需要玩家填验证码（来自关卡数据 `codeGate`）。 */
const activeCodeGate = computed(() => codeGateFor(props.level, state.value.node))

/** 当前有效的那条验证码。 */
const currentCode = ref('')

/** 最近一条短信的正文（横幅关闭时改为就地显示，见下面的说明）。 */
const codeSmsText = ref('')

/** 已经被判错的次数：>0 时聊天里会出现对方那句「再看一下短信」。 */
const codeAttempts = ref(0)

/**
 * 发出（或重发）一条模拟短信 —— 每次都是**新的**验证码。
 *
 * 三个必须这么做的地方：
 * 1. **先清掉当前展示队列再弹**：验证码是这一步能否继续的前提，如果排在一条
 *    6 秒的反诈横幅后面，玩家会以为"我没收到短信"而卡在这里。被清掉的预警
 *    早已进过通知中心，仍可回看。
 * 2. **不受「顶部弹出通知」开关影响**（组件层面也会兜底，见 `codeSmsText`）：
 *    关掉那个开关只是不想被打扰；这里不给看就没法继续玩了。
 * 3. 正文同时存一份到 `codeSmsText`：万一横幅被系统/开关挡住，
 *    输入区上方会就地显示这条短信，保证游戏永远走得下去。
 */
function issueCode(): void {
  const gate = activeCodeGate.value
  if (!gate) return
  smsRead.value=smsRead.value.filter(id=>id!=='wallet-code')
  currentCode.value = generateCode()
  game.verify(currentCode.value)
  codeSmsText.value = renderSms(gate.smsTemplate, currentCode.value)
  notices.dropCurrent()
  notices.push({ kind: 'message', target:'sms',title: gate.sender, body: codeSmsText.value })
}

/**
 * 进入（或刷新后落到）需要验证码的节点时发第一条短信。
 * `immediate` 是给「存档已经在这个节点」的情况准备的：不带它的话，
 * 刷新后玩家会看到一个输入框，却从没收到过短信。
 */
watch(
  () => state.value.node,
  () => {
    codeAttempts.value = 0
    currentCode.value = ''
    codeSmsText.value = ''
    const saved = state.value.verification
    if (activeCodeGate.value && saved && saved.expires > Date.now()) {
      currentCode.value = saved.code
      codeSmsText.value = renderSms(activeCodeGate.value.smsTemplate,saved.code)
    } else if (activeCodeGate.value) issueCode()
  },
  { immediate: true },
)

/** 玩家提交验证码。 */
function submitCode(raw: string): void {
  const gate = activeCodeGate.value
  if (!gate || submitting.value) return

  if ((state.value.verification?.expires ?? 0) <= Date.now()) {
    issueCode()
    return
  }
  if (codeMatches(raw, currentCode.value)) {
    // 填对了 = 把码给了对方。仍然走正常的选项转移，引擎与账本完全不知情。
    submit(gate.onCorrect)
    return
  }

  /*
   * 填错：对方**再说一句**，然后发一条新的。
   * 语气必须平和 —— 现实中的骗子在这一步很有"耐心"（恐吓是后面要钱时才用的），
   * 这里如果骂人或催命，反而不像真的。
   */
  codeAttempts.value += 1
  playSound('cancel')
  issueCode()
}

/** 「重新发一条」：换一个新验证码（真实短信会过期，玩家也可能把通知划掉了）。 */
function resendCode(): void {
  if (!activeCodeGate.value) return
  playSound('tap')
  issueCode()
}

/**
 * 通知**真正显示**时播放对应提示音。
 * 因此排在后面的通知轮到它时也会响，而不是入队时就响。
 */
/** 关闭当前通知（队列内部先停倒计时再动画出队，不会跳过下一条）。 */
function dismissNotice(): void {
  notices.dismissCurrent()
}

/**
 * 玩家手动点横幅的「×」。
 * 必须与自动到时关闭区分开：自动关闭是通知自己的倒计时，不该再补一声；
 * 手动关闭是玩家操作，要给一声反馈。
 */
function closeBanner(): void {
  playSound('tap')
  dismissNotice()
}

/** 清空通知中心历史。 */
function clearNotices(): void {
  playSound('tap')
  notices.clear()
}

/** 关闭「重来一次？」确认框：取消，保留进度。 */
function cancelRestart(): void {
  playSound('tap')
  confirmRestart.value = false
}

/** 关闭「清空全部关卡进度」确认框。 */
function cancelClearAll(): void {
  playSound('tap')
  confirmClearAll.value = false
}

/** 关闭资料弹层。 */
function closeProfile(): void {
  playSound('tap')
  profileOpen.value = false
}

/** 设置里关掉顶部横幅时，立即收起当前通知。 */
watch(
  () => settings.value.banner,
  (on) => {
    if (!on) notices.dropCurrent()
  },
)

function seenDeferredPopup(node: string): boolean {
  return shownDeferredPopups.has(node)
}

/** 切换视图时丢弃仍在展示的通知，避免过期横幅压住新页面内容。 */
watch(view, (next) => {
  // 进入过剧情（包括点击通知）后再回到桌面，才出现「继续当前事项」。
  if (next === 'chat' || next === 'wallet' || next === 'result' || next === 'review') {
    resumeReady.value = true
  }
  // 延迟弹窗节点：点开来电通知/进入对应会话后，才真正弹出反诈提醒。
  if (next === 'chat' && !waiting.value) {
    const node = state.value.node
    if (!seenDeferredPopup(node)) {
      shownDeferredPopups.add(node)
      pushAntifraud(node, true)
    }
  }
  if (next === 'notifications' || next === 'settings' || next === 'review') {
    notices.dropCurrent()
  }
})

const isIntro = computed(() => view.value === 'intro')
/**
 * 手机外框（状态栏 + 导航栏）的深浅。
 *
 * 桌面与锁屏压在壁纸上，所以要看壁纸主题：夜间壁纸深 → 深色条；
 * 白天壁纸浅 → 浅色条（否则一条黑边压在浅色壁纸上很假）。
 * 应用内部页面本来就是浅色底，一律用浅色条。
 */
const chromeTone = computed<'dark' | 'light'>(() => {
  // 夜间整个应用界面都转深，状态栏/导航栏也跟着用深色。
  if (settings.value.theme === 'night'||view.value==='wallet'||view.value==='video') return 'dark'
  const onWallpaper = view.value === 'home' || view.value === 'intro'
  if (!onWallpaper) return 'light'
  return props.theme === 'day' ? 'light' : 'dark'
})
/** 当前已打开的应用（用于最近任务里标出「正在使用」）；结局/复盘/桌面不是应用。 */
const currentAppId = computed<AppId | null>(() => asAppId(view.value))

/**
 * 是否应展示横幅。
 * - 进入系统后的第一条通知会先等一段延迟（让玩家看清桌面），
 *   由 `notices.visible` 控制，延迟结束前不渲染。
 * - 设置里的「顶部弹出通知」是总开关：关闭后两类通知都不再弹横幅，
 *   但通知仍会记入通知中心（推送时已按该开关决定是否入队）。
 */
const shade=ref(false)
const noticeBlocked=computed(()=>!!(antifraudDialog.value || confirmRestart.value || confirmClearAll.value || recentsOpen.value || isIntro.value || shade.value || caption.value || bill.value!==undefined || ringing.value))
watch(noticeBlocked, v=>notices.suspend(v),{immediate:true})
const showBanner = computed(() => {
  const item = currentNotice.value
  if (!item || noticeBlocked.value || device.quiet) return false
  if (!notices.visible.value) return false
  return settings.value.banner
})


const leaveShade=useShadeMotion(frame,shade,()=>{if(currentNotice.value)notices.dismissCurrent()})
let soundedId:number|undefined
watch(()=>showBanner.value && !noticeLeaving.value ? currentNotice.value : null,item=>{
  if(!item || item.id===soundedId || item.target==='clock')return
  soundedId=item.id
  playSound(item.kind==='antifraud'?'alert':item.target==='sms'?'sms':'receive')
})
const launchPosition=useMotion(frame,view,shade,goBack)
watch([recentsOpen,confirmRestart,confirmClearAll,bill,antifraudDialog],()=>{
 const layer=frame.value?.querySelector<HTMLElement>('.recents[role=dialog],.overlay__panel,.af__panel')
 if(layer && !recentsOpen.value&&!confirmRestart.value&&!confirmClearAll.value&&bill.value===undefined&&!antifraudDialog.value)
   {
     const sheet=layer.matches('.overlay__panel--sheet,.recents')
     if(layer.closest('.overlay,.af'))exitFrame(layer.closest<HTMLElement>('.overlay,.af')!,[{opacity:1},{opacity:0}],210)
     else exitFrame(layer,[{opacity:1,transform:'none'},{opacity:0,transform:sheet?'translateY(100%)':'scale(.94)'}],sheet?300:210)
   }
})
const offline = computed(()=>networkError(view.value,sceneRef.value?.directoryApp))
watch(offline,reason=>{ if(reason && !outgoing.value) stopLine() })
const now=useDeviceClock()
function relative(created=now.value){
 const minutes=Math.floor((now.value-created)/60000)
 return minutes<1?'刚刚':minutes<60?minutes+' 分钟前':Math.floor(minutes/60)+' 小时前'
}
const shadeBody=ref<HTMLElement>()
const { cards, forget, onScroll } = useNoticeViewport(notices.history,shade,shadeBody)
const groups=computed(()=>{
 const map=new Map<string,PhoneNotification[]>()
 for(const item of cards.value){
   const name=item.kind==='antifraud'?'国家反诈中心':item.title===BRAND.chat?'消息':item.title
   if(!map.has(name)) map.set(name,[])
   map.get(name)!.push(item)
 }
 return [...map]
})
watch(()=>device.volume,v=>setVolume(v/100),{immediate:true})

/** 桌面「有人在等你回消息」的提示：由关卡声明哪个节点有未读。 */
const showInviteNotice = computed(() => !waiting.value && hasUnreadMessage(props.level, state.value.node))

/**
 * 消息应用当前会话；null 表示在会话列表。
 *
 * 默认直接落到剧情相关的会话（邀请未处理时看学姐，进群后看兼职群），
 * 这样从桌面点「微信」就能接着推进；按「返回」才逐层退到会话列表。
 */
const chatView = ref<ChatView>(preferredChatView(props.level, state.value.node))

/** 剧情推进后，会话定位跟随节点（与视图同步由 syncViewToNode 负责）。 */
watch(
  () => state.value.node,
  (node) => {
    chatView.value = preferredChatView(props.level, node)
  },
)

function makeSmsSeed(): number {
  return (Date.now() ^ Math.floor(Math.random() * 0x7fffffff)) >>> 0
}

function markSmsRead(id: string): void {
  if (!smsRead.value.includes(id)) smsRead.value = [...smsRead.value, id]
}

/** 打开消息应用里的某个会话（只切 UI，不影响剧情）。 */
function openSession(id: string): void {
  if(!waiting.value && id===chatViewForNode(props.level,state.value.node) && !seenDeferredPopup(state.value.node)){
    shownDeferredPopups.add(state.value.node)
    pushAntifraud(state.value.node,true)
    if(incoming && spoken.value)acceptStory()
  }
  playSound('tap')
  chatView.value = id
}

/** 消息应用内的返回：会话 → 会话列表 → 桌面。 */
function backFromChat(): void {
  playSound('tap')
  if (chatView.value !== 'list') {
    chatView.value = 'list'
    return
  }
  view.value = 'home'
}

/** 聚焦管理：切换视图后把焦点移到主内容区，便于键盘用户。 */
const mainRef = ref<HTMLElement | null>(null)
watch(view, async () => {
  await nextTick()
  mainRef.value?.focus()
})

/** 需要「取消/拒绝」音效的选项类型（按 id 前缀与语义判断，不写死具体关卡）。 */
/** 提交剧情选项：成功后按新节点切换视图；失败不改变任何状态。 */
function submit(optionId: OptionId): void {
  if (submitting.value || offline.value) return
  submitting.value = true

  // 与剧情语义匹配的操作音。解锁音由锁屏自己播放，这里不重复。
  const sound=actionSound(props.level,optionId,state.value.balance)
  if(sound)playSound(sound)

  const accepted = game.dispatch(optionId)
  if (accepted) {
    profileOpen.value = false
    // 开场解锁：先让玩家看到桌面与开场通知，不直接跳进会话。
    if (optionId === startOptionOf(props.level)) {
      view.value = 'home'
      // 开场只推诈骗消息；反诈提醒等玩家点开这条消息后再触发。
      startArrival()
    } else {
      syncViewToNode()
      pushAntifraud(state.value.node)
    }
  }
  // 同一帧内的重复点击由 submitting 拦截；进入微任务队列后立即解锁，
  // 避免吞掉玩家的下一次正常点击。真正的防重复扣款在引擎层（一次性选项校验）。
  void nextTick(() => {
    submitting.value = false
  })
}

/**
 * 剧情推进后，把玩家带到该看的地方（仅导航，不改变剧情）。
 * 以**新节点**为准，而不是以点击了哪个选项为准，避免视图与剧情脱节。
 */
function syncViewToNode(): void {
  const target = sceneForNode(props.level, state.value.node)
  if (target === 'chat') chatView.value = chatViewForNode(props.level, state.value.node)
  view.value = target
}

function openManual(): void {
  playSound('tap')
  // 已生成复盘时，手册直接展示本局复盘。
  view.value = state.value.node === props.level.debriefNode ? 'review' : 'manual'
}

/** 桌面「继续当前事项」：按节点导航，不自动选择剧情。 */
function resume(): void {
  playSound('tap')
  syncViewToNode()
}

// Only physical navigation keys invoke the launcher overview on the first page.
function desktopKey(navigate: () => void) {
  if (view.value === 'home' && !shade.value && !recentsOpen.value && !profileOpen.value &&
      !confirmRestart.value && !confirmClearAll.value && bill.value === undefined && sceneRef.value?.toggleOverview) {
    sceneRef.value.toggleOverview()
    return
  }
  navigate()
}

function goHome(): void {
  if(view.value==='home')sceneRef.value?.handleBack?.()
  shade.value=false
  bill.value=undefined
  playSound('tap')
  view.value = 'home'
  profileOpen.value = false
  recentsOpen.value = false
}

/**
 * 返回上一层。
 * 优先级：最近任务面板 → 确认弹层 → 资料/详情弹层 → 上一个视图。
 * 在桌面按返回为空操作，不会把玩家带出游戏（真机返回键在主页才会退出，
 * 这里不退出，避免玩家误触丢进度）。
 */
function goBack(): void {
  if(ringing.value || (antifraudDialog.value && bill.value===undefined && !confirmRestart.value && !confirmClearAll.value))return
  if(shade.value){shade.value=false;return}
  if (bill.value!==undefined) {bill.value=undefined;return}
  if (recentsOpen.value) {
    closeRecents()
    return
  }
  if (confirmRestart.value) {
    cancelRestart()
    return
  }
  if (confirmClearAll.value) {
    cancelClearAll()
    return
  }
  if (profileOpen.value) {
    closeProfile()
    return
  }
  // 先让当前场景处理自己的二级页面；没有可退的二级页才退回桌面。
  if (sceneRef.value?.handleBack?.()) return
  if(view.value==='video'&&videoId.value){view.value='directory';return}
  if (view.value === 'home' || view.value === 'intro') return
  // 消息应用内逐层退：会话 → 会话列表 → 桌面。
  if (view.value === 'chat') {
    backFromChat()
    return
  }
  playSound('tap')
  view.value = 'home'
}

/** 打开资料弹层：同时按关卡声明记录一次线索（余额不变、只记一次）。 */
function openProfile(): void {
  playSound('tap')
  profileOpen.value = true
  const entry = props.level.chat.profile.find((p) => p.session === chatView.value)
  if (entry?.option) game.dispatch(entry.option)
}

/**
 * 聊天里的「订单详情」：不在聊天里弹一张转述卡，而是切到购物 App 的订单页。
 * 这是本作的教学重点之一 —— 订单问题要回到自己的购物 App 核实，
 * 不要听信聊天里的「客服」。只记录一次线索，不影响余额。
 */
function openDetail(): void {
  playSound('tap')
  const option = props.level.chat.detailSheet?.option
  if (option) game.dispatch(option)
  shopTab.value = 'orders'
  view.value = 'shop'
}

function requestRestart(): void {
  playSound('tap')
  confirmRestart.value = true
}

function doRestart(): void {
  hangup(false)
  playSound('cancel')
  endStory()
  missed.value=false
  resetArrival()
  game.restart()
  bill.value=undefined
  resumeReady.value = false
  shownDeferredPopups.clear()
  pendingWarnings.length=0
  antifraudDialog.value=null
  shownAntifraudDialogs.clear()
  // 新的一局应当重新逐条播放每个会话，清掉这一关「看过哪些消息」的记忆
  resetChatReveal(props.level.meta.id)
  /*
   * 班级通知群的随机反诈通知也重新抽一批。
   * 不清的话，「再玩一次」看到的还是上一局那几条，随机就白做了。
   */
  resetClassGroupNews()
  // 重新开局：短信已读清空，并按新种子重排收件箱。
  smsRead.value = []
  smsSeed.value = makeSmsSeed()
  confirmRestart.value = false
  profileOpen.value = false
  notices.clear()
  shade.value=false
  playSound('lock')
  view.value = 'intro'
}

function requestClearAll(): void {
  playSound('tap')
  confirmClearAll.value = true
}

/** 清空全部关卡进度：清档与刷新大厅都由外层负责，这里只发请求。 */
function doClearAll(): void {
  playSound('cancel')
  confirmClearAll.value = false
  emit('clear-all')
}

/** 手册里的「查看本局结果与复盘」：导航到结局卡。 */
function openOutcome(): void {
  playSound('tap')
  view.value = state.value.node === props.level.debriefNode ? 'review' : 'result'
}

/** 只读/轻交互应用（相册、通知、商城、音乐、视频）。 */
function openPlain(target: PlainAppId): void {
  if(target==='video')videoId.value=''
  if (target === 'photos') {
    // 相册走自己的入口：每次都从网格开始
    openPhotos()
    return
  }
  if (target === 'notifications') return openNotificationCenter()
  playSound('tap')
  if (target === 'shop') shopTab.value = 'home'
  view.value = target
}

/** 迷你播放器点开后回到音乐页。 */
function openMusic(): void {
  playSound('tap')
  view.value = 'music'
}

/** 打开通知中心（状态栏与桌面图标共用同一入口，避免两个「通知」界面）。 */
function openNotificationCenter(): void {
  if(bill.value!==undefined || confirmRestart.value || confirmClearAll.value)return
  playSound('tap')
  shade.value=!shade.value

}

function openNoticeTarget(item:PhoneNotification){
  item.read=true
  shade.value=false
  if(item.target==='phone'||item.title==='电话'){if(incoming && spoken.value && !missed.value)goHome();else view.value='phone';return}
  if(item.target==='clock'||item.title==='时钟'){goHome();void nextTick(()=>sceneRef.value?.openClock?.());return}
  if(item.kind==='antifraud') {openManual();return}
  if(item.order){
    const name=state.value.ledger.find(r=>r.id===item.order)?.provider
    if(name&&name in booking){launch(name as BookingId,item.order);return}
  }
  if(item.order){openWallet();bill.value=null;receiptId.value=item.order;return}
  if(item.target==='sms'||item.title===BRAND.wallet||item.title==='安心钱包'){
    smsDirect.value=true;view.value='sms';markSmsRead('wallet');markSmsRead('wallet-code');return
  }
  openChat()
}

/**
 * 桌面角标的「未读」判定。
 *
 * 关键时序：必须等通知**真正弹出过**（`notices.hasShownAny`）之后才允许亮角标，
 * 否则会出现「横幅还在延迟、角标已经亮了」的倒置观感。
 * 展开只查看，点按或手动标为已读才消除角标。
 */
function markNoticesRead(){for(const item of cards.value)item.read=true}

/** 打开设置。 */
function openSettings(): void {
  playSound('tap')
  view.value = 'settings'
}

/** 打开消息应用（按当前节点定位到相关会话，而不是先看会话列表）。 */
function openChat(): void {
  playSound('tap')
  for(const n of notices.history.value)if(n.title===BRAND.chat)n.read=true
  chatView.value = waiting.value?'list':chatViewForNode(props.level, state.value.node)
  if(view.value==='chat' && !waiting.value)openSession(chatView.value)
  view.value = 'chat'
}

/** 打开相册：每次都从网格开始（真机相册不会记住上次翻到哪张）。 */
function unlockCalendar(camera=false){
  submit(startOptionOf(props.level)??'')
  void nextTick(()=>camera ? sceneRef.value?.openCamera?.() : sceneRef.value?.openCalendar?.())
}
function openPhotos(): void {
  playSound('tap')
  photosKey.value += 1
  view.value = 'photos'
}

/** 打开钱包。 */
function openWallet(): void {
  playSound('tap')
  view.value = 'wallet'
}

/** 打开关卡大厅（只切界面，不改进度）。 */
function openLevels(): void {
  playSound('tap')
  emit('open-levels')
}

/** 点击顶部通知横幅：进入通知中心查看完整内容。 */
function openBanner(): void {
  const item = currentNotice.value
  dismissNotice()
  if(item?.kind==='message') openNoticeTarget(item)
  else openNotificationCenter()
}

/** 结局页的「看复盘」：选项 id 由关卡决定，不写死。 */
const reviewOption = computed(() => debriefOptionOf(props.level, state.value.node))

/**
 * 浏览器返回键：压入一条游戏内历史记录，使返回键执行「回桌面」而不是直接离开页面。
 * 返回只改变视图，不撤销剧情、不重复提交选项、不产生扣款。
 */
let historyGuardActive = false

function onPopState(): void {
  // 手势/浏览器返回必须走和“返回上一层”按钮完全相同的层级：
  // 会话 → 会话列表、商品详情 → 列表、通话 → 挂断、照片查看器 → 网格。
  goBack()
  // 始终保持一条游戏内历史，避免返回键把玩家带出游戏。
  globalThis.history.pushState({ phone: true }, '')
}

/**
 * 误刷新保护：关卡已经开始且尚未结束时，关闭/刷新页面会触发浏览器的
 * 离开确认。移动端另外用 CSS 的 `overscroll-behavior` 关掉下拉刷新。
 *
 * 真正的进度保证仍来自「每次 dispatch 立即写存档」，这里只是减少误触。
 */
function onBeforeUnload(event: BeforeUnloadEvent): void {
  if (state.value.node === props.level.startNode || state.value.ending) return
  event.preventDefault()
  event.returnValue = ''
}

const reviewTimer=setInterval(()=>{
  for(const row of state.value.ledger) if((row.review && !row.review.result && Date.now()>=row.review.time+3000) || (row.exchangeReview && !row.exchangeReview.result && Date.now()>=row.exchangeReview.time+3000))
    commit({type:'settle',id:row.id})
},400)
onMounted(() => {
  if (musicEl.value) attachMusicAudio(musicEl.value)
  globalThis.history.pushState({ phone: true }, '')
  historyGuardActive = true
  globalThis.addEventListener('popstate', onPopState)
  globalThis.addEventListener('beforeunload', onBeforeUnload)
})

onBeforeUnmount(() => {
  clearInterval(reviewTimer)
  stopLine()
  clearTimeout(alarmTimer)
  stopMusic()
  globalThis.removeEventListener('popstate', onPopState)
  globalThis.removeEventListener('beforeunload', onBeforeUnload)
  if (historyGuardActive) historyGuardActive = false
  notices.dispose()
})
</script>

<template>
  <div ref="frame" class="phone__frame" :class="{'screen-large':device.largeText,'screen-ocean':device.ocean,'screen-torch':device.torch}" :style="{filter:'brightness('+device.brightness+'%)'}"  role="application" aria-label="手机界面">
    <audio ref="musicEl" class="phone__audio" preload="metadata" aria-hidden="true"></audio>
    <Transition name="pill">
    <div v-if="(outgoing && view!=='phone') || (storyStarted && view!=='chat')" class="call-pill" role="group" aria-label="正在通话">
      <button @click="outgoing ? view='phone' : openChat()" aria-label="返回通话">{{outgoing?.name??incoming?.name}} · {{outgoing?callLabel:duration(storySeconds)}}</button>
      <button @click="outgoing?hangup():hangStory()" aria-label="挂断通话">挂断</button>
    </div>
    </Transition>
    <section v-if="screenLocked" class="pocket" aria-label="通话锁屏">
      <h2>{{outgoing?.name??incoming?.name}}</h2><p>通话中 · {{outgoing?callLabel:duration(storySeconds)}}</p>
      <button @click="screenLocked=false">解锁</button>
      <button @click="outgoing?hangup():hangStory()">挂断</button>
    </section>
    <PhoneStatusBar :busy="!!outgoing||!!storyStarted" :inert="(bill!==undefined || shade || recentsOpen) || undefined"
      v-if="!isIntro"
      clickable
      :tone="chromeTone"
      :expanded="shade"
      @toggle-notice="openNotificationCenter"
    />

    <!-- 顶部通知横幅：预警与消息两类视觉区分 -->
    <section v-if="incoming&&view==='chat'&&storyStarted&&spoken" class="story-line" aria-label="通话中">
      <div><time>{{duration(storySeconds)}}</time>　{{caption}}</div>
      <button class="story-audio" @click="hangStory">挂断</button>
    </section>
    <Transition name="ring">
    <aside v-if="ringing&&incoming" class="incoming">
      <p>未知号码 · 来电</p><img decoding="async" loading="lazy" class="caller-photo" :src="portrait(incoming.name)" alt=""/><h2>{{incoming.name}}</h2>
      <div><button @click="markMissed();submit(incoming.decline)">拒接</button><button @click="openChat">接听</button></div>
    </aside>
    </Transition>
    <NotificationBanner
      v-if="showBanner && currentNotice && !ringing"
      :kind="currentNotice.kind" :target="currentNotice.target"
      :title="currentNotice.title"
      :body="currentNotice.body"
      :leaving="noticeLeaving"
      :queued="waitingCount"
      @open="openBanner"
      @dismiss="closeBanner"
    />

    <!--
      「国家反诈中心」弹窗：只在关键节点弹（关卡数据 popupReminders）。
      模态、必须点一下才能继续 —— 这一步是「真的可能正在被骗」的分水岭。
    -->
    <AntiFraudDialog
      v-if="antifraudDialog && !ringing && bill===undefined && !confirmRestart && !confirmClearAll"
      :key="antifraudDialog.body"
      :title="REMINDER_TITLE"
      :headline="REMINDER_HEADLINE"
      :body="antifraudDialog.body"
      :countdown-seconds="antifraudDialog.countdownSeconds"
      @close="closeAntifraudDialog"
    />

    <Transition :css="false" @leave="leaveShade">
    <section v-if="shade" class="center" aria-label="通知中心">
      <header class="center__head">
        <button class="center__back" aria-label="返回上一层" @click="shade=false">←</button>
        <b>通知</b>
        <button v-if="!isIntro" class="read" :disabled="!cards.some(n=>!n.read)" @click="markNoticesRead">全部已读</button>
        <button v-if="!isIntro" class="read open-settings" aria-label="打开设置" @click="shade=false;openSettings()">
          <ActionImage name="gear" :size="22" />
        </button>
      </header>
      <div class="center__body" ref="shadeBody" @scroll.passive="onScroll" style="overflow-anchor:none">
        <Controls :locked="isIntro"/>
        <button v-if="!isIntro && resumeReady && !waiting && view==='home'" class="resume center__item" @click="shade=false;resume()">
          {{resumeLabel(level,state.node)}}
        </button>
        <button v-if="isIntro" class="center__item" @click="shade=false;submit(startOptionOf(level)??'')">解锁进入桌面</button>
        <p v-else-if="!groups.length && !(resumeReady && !waiting && view==='home')" class="center__empty">暂时没有通知。</p>
        <template v-else>
          <div v-for="[name,items] in groups" :key="name">
            <h2 class="center__group">{{name}}</h2>
            <ul class="center__list">
              <li v-for="item in items" :key="item.id" class="entry">
                <button class="center__item center__item--action" :class="'center__item--'+item.kind" @click="openNoticeTarget(item)">
                  <strong class="notice-name"><img class="notice-logo" :src="noticeIcon(item.kind,item.title,item.target)" width="32" height="32" alt=""/>{{item.title}}　<small>{{relative(item.created)}} {{item.read?'':'●'}}</small></strong>
                  <span>{{item.body}}</span>
                </button>
                <button aria-label="删除通知" @click="forget(item.id);notices.remove(item.id)">×</button>
              </li>
            </ul>
          </div>
          <button class="btn btn--secondary center__clear" @click="clearNotices">清空通知</button>
        </template>
      </div>
      <div class="center__grip" aria-hidden="true"></div>
    </section>
    </Transition>

    <main :style="sceneRef?.toolOpen ? { position: 'relative' } : undefined" :inert="(shade || recentsOpen || bill!==undefined) || undefined" ref="mainRef" class="phone__viewport" tabindex="-1">
      <!--
        换页容器：`:key="view"` 让切换视图时重新挂载并播放进入动画。
        用纯 CSS 挂载动画而不是 <Transition mode="out-in">，
        因为 out-in 会等旧界面退场结束才挂载新界面，
        既会拖慢操作，也会让自动化断言读到旧 DOM。
      -->
      <section v-if="offline" class="network-error" role="alert">
        <strong>{{ offline }}</strong>
        <button @click="openNotificationCenter">网络设置</button>
        <button @click="goBack">返回</button>
      </section>
      <div :inert="!!offline || undefined" :key="view" class="viewport__page" :class="`viewport__page--${transitionKind}`">
        <IntroScene @camera="unlockCalendar(true)" @direct="unlockCalendar()"
          v-if="view === 'intro'"
          :level="level"
          @start="submit(startOptionOf(level) ?? '')"
        />

        <DirectoryScene @library="game.personal({library:$event})" :from-video="!!videoId" v-else-if="view==='directory'" ref="sceneRef" :state="state" @message="game.message" @video="videoId=$event;view='video'" @back="goBack"/>
        <BookingScene v-else-if="view==='booking'" :key="provider+(orderId??'')" ref="sceneRef" :app="provider" :order="orderId" :state="state" @buy="bill=$event" @service="commit" @back="goBack"/>
        <HomeScene :notifications="notices.history.value" :start-position="launchPosition" @launch="launch" ref="sceneRef" @update="game.personal" @buy="bill=$event"
          v-else-if="view === 'home'"
          :state="state"
          :level="level"
          :show-invite-notice="showInviteNotice"
          :notice-shown="notices.hasShownAny.value"
          @open-chat="openChat"
          @open-wallet="openWallet"
          @open-manual="openManual"
          @open-app="openPlain"
          @open-settings="openSettings"
        />

        <ChatScene @library="game.personal({library:$event})" :deferred="waiting ? chatViewForNode(level,state.node) : undefined" ref="sceneRef" @message="game.message" @orders="bill=null" @gift="commit({type:'gift'})" @buy="bill=$event"
          v-else-if="view === 'chat'"
          :state="state"
          :level="level"
          :session="chatView === 'list' ? null : chatView"
          :profile-open="profileOpen"
          :code-gate="activeCodeGate"
          :code-attempts="codeAttempts"
          :code-sms="showBanner && currentNotice?.body === codeSmsText ? '' : codeSmsText"
          @choose="submit"
          @submit-code="submitCode"
          @resend-code="resendCode"
          @open-session="openSession"
          @open-profile="openProfile"
          @close-profile="closeProfile"
          @open-detail="openDetail"
          @back="backFromChat"
          @open-wallet="openWallet"
        />

        <WalletScene ref="sceneRef" @buy="bill=$event" @orders="bill=null"
          v-else-if="view === 'wallet'"
          :state="state"
          :level="level"
          :submitting="submitting"
          @choose="submit"
          @back="goBack"
        />

        <EndingScene
          v-else-if="view === 'result'"
          :state="state"
          :level="level"
          @choose="reviewOption ? submit(reviewOption) : undefined"
          @back="goBack"
          @open-levels="openLevels"
        />

        <ReviewScene
          v-else-if="view === 'review'"
          :state="state"
          :level="level"
          @back="goBack"
          @request-restart="requestRestart"
          @open-levels="openLevels"
        />

        <ManualScene ref="sceneRef"
          v-else-if="view === 'manual'"
          :state="state"
          :level="level"
          @back="goBack"
          @open-outcome="openOutcome"
        />

        <SettingsScene ref="sceneRef"
          v-else-if="view === 'settings'"
          :level-id="level.meta.id"
          @back="goBack"
          @request-restart="requestRestart"
          @request-clear-all="requestClearAll"
        />

        <PhoneScene :blocked="!!storyStarted" @lock="screenLocked=true" :calls="state.personal.calls" v-else-if="view === 'phone'" ref="sceneRef" @back="goBack" />
        <SmsScene :direct="smsDirect" :messages="state.messages??[]" @message="game.message" :ledger="state.ledger"
          v-else-if="view === 'sms'"
          ref="sceneRef"
          :code-sms="codeSmsText"
          :read-ids="smsRead"
          :seed="smsSeed"
          @mark-read="markSmsRead"
          @back="goBack"
        />
        <ShopScene :rows="state.ledger" :library="state.personal.library" @library="game.personal({library:$event})" @buy="bill=$event" @orders="bill=null" v-else-if="view === 'shop'" ref="sceneRef" :initial-tab="shopTab" @back="goBack" />
        <MusicScene :library="state.personal.library" @library="game.personal({library:$event})" v-else-if="view === 'music'" @back="goBack" />
        <VideoScene :library="state.personal.library" @library="game.personal({library:$event})" :first="videoId" @share="share" v-else-if="view === 'video'" ref="sceneRef" @back="goBack" />
        <PlainAppScene :library="state.personal.library" @library="game.personal({library:$event})" :photos="state.personal.photos" v-else-if="view === 'photos'" ref="sceneRef" :key="photosKey" @back="goBack" />
      </div>
    </main>

    <MiniPlayer v-if="showMiniPlayer" @open="openMusic" />

    <Billing data-billing :target="receiptId" v-if="bill!==undefined" :offer="bill" :state="state" @close="bill=undefined" @commit="commit" />
    <BottomNav :inert="(bill!==undefined || shade || recentsOpen) || undefined"
      v-if="!isIntro"
      :tone="chromeTone"
      @home="desktopKey(goHome)"
      @back="desktopKey(goBack)"
      @recents="recentsOpen ? closeRecents() : openRecents()"
    />

    <!-- 最近任务（多任务键）：真实可用的最近应用面板 -->
    <RecentsSheet
      v-if="recentsOpen"
      :apps="recentApps"
      :current="currentAppId"
      @open="openFromRecents"
      @close="closeRecents"
    />

    <!-- 重开二次确认 -->
    <OverlaySheet
      v-if="confirmRestart"
      title="重来一次？"
      size="dialog"
      @close="cancelRestart"
    >
      <p class="confirm__text">
        「{{ level.meta.title }}」的进度、余额和这局的记录都会清掉，回到开场。清掉就找不回来了。
      </p>
      <template #footer>
        <button type="button" class="btn btn--danger" @click="doRestart">清掉，重来</button>
        <button type="button" class="btn btn--secondary" @click="cancelRestart">
          算了，接着玩
        </button>
      </template>
    </OverlaySheet>

    <!-- 清空全部关卡进度：二次确认 -->
    <OverlaySheet
      v-if="confirmClearAll"
      title="清空全部关卡？"
      size="dialog"
      @close="cancelClearAll"
    >
      <p class="confirm__text">
        所有关卡的进度和余额都会清掉，全部回到没玩过的状态。清掉就找不回来了。
      </p>
      <template #footer>
        <button type="button" class="btn btn--primary" @click="openLevels">保留进度，返回大厅</button>
        <button type="button" class="btn btn--danger" @click="doClearAll">全部清掉</button>
        <button type="button" class="btn btn--secondary" @click="cancelClearAll">
          算了，留着
        </button>
      </template>
    </OverlaySheet>

    <!--
      进入关卡的交接层：用与锁屏同源的壁纸盖住 PhoneShell 挂载的第一帧，
      然后淡出。它只负责消除飞行层结束后的一帧闪烁，不参与交互。
    -->
    <div v-if="handoff" class="handoff" aria-hidden="true">
      <div class="wall">
        <div class="wall__sky"></div>
        <div class="wall__hills"></div>
        <div class="wall__glow"></div>
      </div>
    </div>
  </div>
</template>

<style scoped>
.story-line{display:flex;align-items:center;flex:none;padding:8px 12px;gap:12px;background:var(--tone-113f36);color:var(--tone-fff);font-size:14px;line-height:1.45}
.story-line div{max-height:6em;overflow:auto;flex:1}
.story-line time{font-variant-numeric:tabular-nums}
.story-audio{background:var(--tone-bf2436);color:var(--tone-white);font-weight:600;border:0;min-height:44px;min-width:68px;border-radius:24px}
.incoming{position:absolute;inset:0;z-index:44;background:linear-gradient(160deg,var(--tone-435969),var(--tone-162735) 70%);color:var(--tone-white);text-align:center;padding:22% 9% 14%;display:flex;flex-direction:column;gap:16px}
.incoming div{margin-top:auto;display:flex;justify-content:space-between}
.incoming button{background:var(--tone-e74953);color:var(--tone-white);border:none;border-radius:50%;width:72px;height:72px;font-size:17px}
.incoming button+button{background:var(--tone-15af71)}
/*
 * 手机外框（宽度、圆角、高度、安全区）由根壳 `AppShell.vue` 统一提供：
 * 大厅与手机两种形态共用同一套尺寸规则，避免两处各写一份后逐渐漂移。
 * 这里只负责手机**内部**的布局。
 */
.phone__audio {
  position: absolute;
  width: 1px;
  height: 1px;
  opacity: 0;
  pointer-events: none;
}

.network-error {
  display:flex;flex-direction:column;align-items:center;justify-content:center;gap:16px;
  padding:24px;text-align:center;flex:1;background:var(--c-surface);color:var(--c-text);
}
.network-error button {background:var(--tone-1262d7);color:var(--tone-white);border:0;border-radius:24px;min-width:148px;padding:12px}
.network-error + .viewport__page { display:none }
.phone__viewport {
  display: flex;
  flex-direction: column;
  flex: 1;
  min-height: 0;
  outline: none;
}

/*
 * 换页容器：视图切换时重新挂载并播放进入动画。
 * 动画只用 CSS，元素立即出现在 DOM 里 —— 动效不阻断操作。
 */
.viewport__page {
  display: flex;
  flex-direction: column;
  flex: 1;
  min-height: 0;
}

/* 应用之间切换：轻微滑入 */
.viewport__page--app {
  animation: page-app-in var(--dur-base) ease-out;
}

/* 锁屏 → 桌面：桌面像被揭开一样放大淡入 */
.viewport__page--unlock {
  animation: page-unlock-in var(--dur-slow) ease-out;
}

@keyframes page-app-in {
  from {
    opacity: 0;
    transform: translateX(10px);
  }
}

@keyframes page-unlock-in {
  from {
    opacity: 0;
    transform: scale(1.035) translateY(2%);
  }
}

@media (prefers-reduced-motion: reduce) {
  .viewport__page--app,
  .viewport__page--unlock {
    animation: none;
  }
}

.confirm__text {
  font-size: var(--font-sm);
  line-height: 1.6;
  color: var(--c-text-soft);
}

/* 进入关卡的壁纸交接层：覆盖挂载空档，再淡出到锁屏/桌面 */
.handoff {
  position: absolute;
  inset: 0;
  z-index: 90;
  overflow: hidden;
  pointer-events: none;
  background: var(--c-desktop-2);
  animation: handoff-fade 280ms ease forwards;
}

.handoff .wall {
  position: absolute;
  inset: 0;
}

@keyframes handoff-fade {
  from {
    opacity: 1;
  }
  to {
    opacity: 0;
  }
}

@media (prefers-reduced-motion: reduce) {
  .handoff {
    animation-duration: 1ms;
  }
}

/* 通知中心 */
.read,.entry>button:last-child{margin-left:auto;border:0;padding:10px;background:var(--tone-transparent);color:inherit}
.entry{display:flex;gap:6px;align-items:center}
.center {
  position:absolute;inset:0;z-index:65;
  backdrop-filter:blur(26px) saturate(130%);
  background:color-mix(in srgb,var(--c-surface) 74%,var(--tone-transparent))!important;
  display: flex;
  flex-direction: column;
  flex: 1;
  min-height: 0;
  background: var(--c-surface-2);
}

.center__head {
  display: flex;
  align-items: center;
  gap: var(--space-2);
  flex: none;
  min-height: 46px;
  padding: var(--space-1) var(--space-2);
  background: var(--c-surface);
  border-bottom: 1px solid var(--c-line);
}

.center__back {
  display: inline-flex;
  align-items: center;
  justify-content: center;
  width: var(--tap-min);
  height: var(--tap-min);
  border: 1px solid var(--tone-transparent);
  border-radius: var(--radius-sm);
  background: var(--tone-transparent);
  color: var(--c-primary);
  font-size: var(--font-base);
}

.center__title {
  font-size: var(--font-md);
  font-weight: 700;
}

.center__body {
  display: flex;
  flex-direction: column;
  gap: var(--space-2);
  flex: 1;
  min-height: 0;
  padding: var(--space-3);
  overflow-y: auto;
  -webkit-overflow-scrolling: touch;
}

.center__empty {
  font-size: var(--font-sm);
  color: var(--c-text-soft);
}

.center__group {
  margin: var(--space-2) 0 var(--space-1);
  font-size: var(--font-sm);
  font-weight: 700;
  color: var(--c-text-soft);
}

.center__group:first-child {
  margin-top: 0;
}

.center__list {
  display: flex;
  flex-direction: column;
  gap: var(--space-2);
  margin: 0;
  padding: 0;
  list-style: none;
}

.center__item {
  display: flex;
  flex-direction: column;
  gap: 2px;
  width: 100%;
  padding: var(--space-3);
  padding-left: calc(var(--space-3) + 3px);
  border: 1px solid var(--c-line);
  border-left-width: 3px;
  border-radius: var(--radius-md);
  background: var(--c-surface);
  box-shadow: var(--shadow-card);
  text-align: left;
}

/* 与顶部横幅同一套规则：底色一致，仅左侧强调色区分类型 */
.center__item--antifraud {
  border-left-color: var(--c-primary);
}

.center__item--message {
  border-left-color: var(--c-accent);
}

/* 可点击的消息通知 */
.center__item--action {
  cursor: pointer;
}

.center__item--action:active {
  background: var(--c-surface-2);
}

.center__itemhint {
  margin-top: var(--space-1);
  font-size: var(--font-xs);
  color: var(--c-primary);
  font-weight: 600;
}

.center__itemtitle {
  display: block;
  margin-bottom: 2px;
  font-size: var(--font-sm);
  font-weight: 700;
}

.center__itembody {
  display: block;
  font-size: var(--font-sm);
  line-height: 1.6;
  color: var(--c-text-soft);
}

.center__clear {
  align-self: flex-start;
}
</style>
