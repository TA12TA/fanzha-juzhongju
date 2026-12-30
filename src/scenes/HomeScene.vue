<script setup lang="ts">
import {directory} from '@/data/directory'
import type {PhoneNotification} from '@/app/notifications'
import {iconFile} from '@/data/icons'
import {booking,type BookingId} from '@/data/market'
import Utilities from '@/components/Utilities.vue'
import {services,type Offer} from '@/data/services'
import {animate} from '@/app/motion'
import {nextTick,ref, computed, onMounted, watch } from 'vue'
import AppIcon from '@/components/AppIcon.vue'
import { BRAND } from '@/data/levels/shared'
import { hasOutcome, isPendingPayment, pendingAmount } from '@/app/navigation'
import { useBeijingClock } from '@/app/clock'
import type { PlainAppId } from '@/app/navigation'
import type { PlayableLevel } from '@/game/level'
import type { GameState } from '@/game/types'

/**
 * S1 桌面（UI 容器状态，不是剧情节点）。
 * 桌面只负责导航：点击图标切换视图，不提交任何剧情选项、不改变金额。
 *
 * 视觉模仿真实手机桌面（2026-10 重构）：
 * - 图标不套卡片，直接浮在壁纸上（58px 图标 + 下方小字标签）；
 * - 底部有磨砂玻璃程序坞（Dock），放剧情最常用的三个应用；
 * - 钱包与时钟以磨砂 Widget 呈现，而不是平铺的方框。
 *
 * 邀请提示不再做成桌面卡片：改为顶部通知 + 通知中心留存 +
 * 「微信」图标角标，避免同一件事在桌面上重复占位。
 */
const props = defineProps<{
  state: GameState
  /** 当前关卡（文案与余额口径都从它读取）。 */
  level: PlayableLevel
  /** 是否有一条待处理的邀请（用于图标角标与入口文案）。 */
  startPosition?:{page:number;scroll:number}
  showInviteNotice: boolean
  /**
   * 通知是否已经真正弹出过。
   * 角标必须等横幅先出现，避免「横幅还在延迟、角标先亮」的时序倒置。
   */
  noticeShown?: boolean
  notifications?: readonly PhoneNotification[]
}>()

const tools=ref<{tool:string;handleBack:()=>boolean;openCamera:()=>void;openCalendar:()=>void;openClock:()=>void}>()
const overview=ref(false)
function handleBack(){
  if(overview.value){overview.value=false;return true}
  if(tools.value?.handleBack())return true
  if(page.value){page.value=0;return true}
  return false
}
defineExpose({
  toolOpen: computed(() => !!tools.value?.tool),
  toggleOverview(){if(!handleBack())overview.value=true},
  async openCamera(){overview.value=false;page.value=1;await nextTick();tools.value?.openCamera()},
  async openCalendar(){overview.value=false;page.value=1;await nextTick();tools.value?.openCalendar()},
  async openClock(){overview.value=false;page.value=1;await nextTick();tools.value?.openClock()},
  handleBack
})
const page=ref(props.startPosition?.page??0)
const slider=ref<HTMLElement>()
onMounted(()=>{if(slider.value)slider.value.scrollTop=props.startPosition?.scroll??0})
// Both adjacent grids share the same row only while a gesture is active.
const adjacent=ref(false)
let x=0,y=0,offset=0,width=1,axis='',serial=0
function beginPage(e:TouchEvent){
  if(!slider.value || e.touches.length!==1 || overview.value || tools.value?.tool)return
  const t=e.touches[0]!
  x=t.clientX;y=t.clientY;offset=0;width=slider.value.clientWidth;axis='pending'
}
function swipe(e:TouchEvent){
  const t=e.touches[0],el=slider.value
  if(!el||!t||!axis)return
  const dx=t.clientX-x,dy=t.clientY-y
  if(axis==='pending'){
    if(Math.max(Math.abs(dx),Math.abs(dy))<7)return
    if(Math.abs(dx)<=Math.abs(dy)){axis='';return}
    axis='horizontal';serial++
    el.querySelectorAll('.apps').forEach(g=>g.getAnimations?.().forEach(a=>a.cancel()))
    adjacent.value=true
  }
  if(e.cancelable)e.preventDefault()
  offset=Math.max(-width,Math.min(width,dx))
  if(page.value===0?offset>0:offset<0)offset=Math.sign(dx)*Math.sqrt(Math.abs(dx))*2
  el.style.setProperty('--travel',offset+'px')
}
function release(cancel=false){
  const active=axis==='horizontal'
  axis=''
  if(!active)return
  if(!cancel&&Math.abs(offset)>55)page.value=offset<0?1:0
  else void settlePage(page.value,page.value)
}
async function settlePage(n:number,was:number){
  const el=slider.value
  if(!el)return
  const id=++serial
  const delta=adjacent.value?offset:0
  if(!adjacent.value)width=el.clientWidth
  adjacent.value=true
  await nextTick()
  if(id!==serial)return
  el.style.removeProperty('--travel')
  if(was!==n)el.scrollTop=0
  const jobs=Array.from(el.querySelectorAll('.apps')).map((grid,i)=>{
    const from=(i-was)*width+delta,to=(i-n)*width
    return animate(grid,[{transform:'translateX('+from+'px)'},{transform:'translateX('+to+'px)'}],320)?.finished
  })
  await Promise.allSettled(jobs)
  if(id===serial){adjacent.value=false;offset=0}
}
watch(page,settlePage)
const emit = defineEmits<{
  (e:'launch',name:BookingId|'directory'):void
  (e:'update',patch:Partial<GameState['personal']>):void
  (e:'buy',offer:Offer):void
  (e: 'open-chat'): void
  (e: 'open-wallet'): void
  (e: 'open-manual'): void
  (e: 'open-app', app: PlainAppId): void
  (e: 'open-settings'): void
}>()

/**
 * 图标分两处摆放（模仿真实手机的程序坞）：
 * Dock 放剧情推进最常用的三个，网格区放其余。
 * 关卡进行中没有「关卡」入口：大厅只在首屏与结局/复盘页出现。
 */
/*
 * 程序坞放每天都会用的通讯/支付入口，和真机一样；
 * 反诈应用与生活应用一起留在桌面网格。
 */
const dockApps = [
  { id: 'phone', label: BRAND.phone, hint: '打开电话' },
  { id: 'sms', label: BRAND.sms, hint: '打开短信' },
  { id: 'chat', label: BRAND.chat, hint: '打开消息应用' },
  { id: 'wallet', label: BRAND.wallet, hint: '查看余额' },
] as const

/*
 * 关卡大厅只在首屏与结局/复盘页出现；关卡进行中不再提供「关卡」入口，
 * 避免玩到一半误触切关。
 */
const gridApps = [
  { id: 'shop', label: BRAND.shop, hint: '打开淘宝' },
  { id: 'music', label: BRAND.music, hint: '打开网易云音乐' },
  { id: 'video', label: BRAND.video, hint: '打开抖音' },
  { id: 'photos', label: '相册', hint: '打开相册' },
  { id: 'settings', label: '设置', hint: '打开设置' },
  { id: 'manual', label: BRAND.manual, hint: '打开国家反诈中心' },
] as const

const brands:Record<string,string>={chat:'微信',wallet:'支付宝',shop:'淘宝',music:'网易云音乐',video:'抖音'}
const allApps = [...dockApps, ...gridApps] as const

/** 图标点击：有专属事件的应用走专属事件，其余走通用入口。 */
function onAppClick(id: (typeof allApps)[number]['id']): void {
  if (id === 'chat') emit('open-chat')
  else if (id === 'wallet') emit('open-wallet')
  else if (id === 'manual') emit('open-manual')
  else if (id === 'settings') emit('open-settings')
  else emit('open-app', id as PlainAppId)
}

/**
 * 桌面时钟组件用的北京时间（与状态栏同一套时区规则）。
 * 只读展示，不参与任何剧情与金额计算。
 */
const { time: clockTime, date: clockDate } = useBeijingClock()

const outcome = computed(() => hasOutcome(props.level, props.state.node))

/**
 * 图标角标：**统一使用数字徽标**（不再混用纯圆点）。
 *
 * 时序规则：角标表示「有东西在等你处理」，因此必须等通知**真正弹出过**
 * 之后才显示，否则会出现「横幅还没弹、角标先亮了」的倒置。
 * 由 `noticeShown` 从通知队列状态推导。
 */
const chatBadge = computed(() => {
  if (props.showInviteNotice && props.noticeShown) return '1'
  if (isPendingPayment(props.level, props.state.node) || outcome.value) return '!'
  return ''
})

/** 应用角标取值（Dock 与网格区共用同一函数，保证样式与逻辑一致）。 */
function badgeOf(id: string): string {
  if (id === 'chat') return chatBadge.value
  const count = props.notifications?.filter(n => {
    if (n.read) return false
    if (id === 'directory') return Object.prototype.hasOwnProperty.call(directory, n.title)
    if (id === 'manual') return n.kind === 'antifraud' && props.noticeShown
    if (id === 'wallet') return n.target === 'order'
    return id === 'sms' && n.target === 'sms'
  }).length
  return count ? String(count) : ''
}

function badgeAria(id: string, badge: string): string {
  return id === 'notifications' ? `有 ${badge} 条通知` : `有 ${badge} 条待处理`
}
</script>

<template>
  <section @touchstart="beginPage" @touchmove="swipe" @touchend="release()" @touchcancel="release(true)" class="home"  aria-label="手机桌面">
    <!-- 壁纸：与锁屏共用同一份（styles/wallpaper.css），白天/夜间两套自动切换 -->
    <div class="wall" aria-hidden="true">
      <div class="wall__sky"></div>
      <div class="wall__hills"></div>
      <div class="wall__glow"></div>
    </div>

    <section v-if="overview" aria-label="桌面分页" class="home-pages">
      <button v-for="(name,index) in ['主屏幕','生活服务']" :key="name" @click="page=index;overview=false">
        <span><AppIcon v-for="id in (index ? ['wallet','phone','shop','photos'] as const : ['chat','sms','music','settings'] as const)" :id="id" :key="id" :size="36"/></span>{{name}}
      </button>
    </section>
    <div v-show="!overview" :data-page="page" ref="slider" class="home__scroll">
      <!-- Widget 控件区：左侧时钟、右侧钱包（真实手机的两列组件排布） -->
      <div class="widgets" :inert="!!tools?.tool || undefined">
        <button class="widget widget--clock" aria-label="打开时钟" @click="page=1; nextTick(()=>tools?.openClock())">
          <p class="clock__time">{{ clockTime }}</p>
          <p class="clock__date">{{ clockDate }}</p>
        </button>

        <button class="widget widget--wallet" aria-label="查看支付宝余额" @click="emit('open-wallet')">
          <p class="walletcard__label">{{ BRAND.wallet }}</p>
          <p class="walletcard__amount">{{ state.balance }} <span>元</span></p>
          <p v-if="pendingAmount(level,state.node)" class="walletcard__note">还有一笔 {{pendingAmount(level,state.node)}} 元待确认</p>
          <p class="walletcard__note">
            {{ level.copy.balanceLabel }} {{ level.initialBalance }} 元<span v-if="state.paidTotal > 0"> · {{ level.copy.spentLabel }} {{ state.paidTotal }} 元</span>
          </p>
        </button>
      </div>

      <div class="page-grids">
      <ul v-if="!page||adjacent" :inert="page===1||undefined" class="apps" :style="{'--side':page?-1:0}">
        <li v-for="app in gridApps" :key="app.id">
          <button
            type="button"
            class="app"
            :aria-label="brands[app.id] ?? app.hint"
            @click="onAppClick(app.id)"
          >
            <AppIcon :id="app.id" :size="60" />
            <span class="app__label">{{ brands[app.id] ?? app.label }}</span>
            <span
              v-if="badgeOf(app.id)"
              class="app__badge"
              :aria-label="badgeAria(app.id, badgeOf(app.id))"
            >
              {{ badgeOf(app.id) }}
            </span>
          </button>
        </li>
        <li><button class="folder-btn" @click="emit('launch','directory')"><span><img decoding="async" loading="lazy" :src="iconFile('directory')" width="60" height="60" alt=""/></span>校园生活
          <b v-if="badgeOf('directory')" class="app__badge" :aria-label="badgeAria('directory',badgeOf('directory'))">{{ badgeOf('directory') }}</b>
        </button></li>
        <li v-for="item in services.slice(0,9)" :key="item.title">
          <button class="app" @click="item.title in booking?emit('launch',item.title as BookingId):emit('buy',{provider:item.title,title:item.title+' · '+item.detail,amount:item.amount})">
            <img decoding="async" loading="lazy" class="shortcut" :src="iconFile(item.title)" alt=""><span class="app__label">{{item.title}}</span>
          </button>
        </li>
      </ul>

      <ul v-if="page||adjacent" :inert="!page||undefined" class="apps" :style="{'--side':page?0:1}">
        <li :inert="(!!tools?.tool) || undefined" v-for="item in services" :key="item.title"><button class="app" @click="item.title in booking?emit('launch',item.title as BookingId):emit('buy',{provider:item.title,title:item.title+' · '+item.detail,amount:item.amount})">
          <img decoding="async" loading="lazy" class="service" :src="iconFile(item.title)" alt="">
          <span class="app__label">{{item.title}}</span></button></li>
        <Utilities ref="tools" :state="state" @update="emit('update',$event)" @buy="emit('buy',$event)" @album="emit('open-app','photos')" />
      </ul>
      </div>
    </div>
      <button v-show="!overview" :inert="(!!tools?.tool) || undefined" class="switch" :aria-label="page?'返回主页':'生活服务'"   @click="page=1-page"><span aria-hidden="true"><i :class="{lit:!page}"></i><i :class="{lit:page}"></i></span></button>

    <!-- 程序坞：磨砂玻璃，固定在滚动区之外（模仿真实手机 Dock） -->
    <nav v-show="!overview" :inert="(!!tools?.tool) || undefined" class="dock" aria-label="常用应用">
      <ul class="dock__list">
        <li v-for="app in dockApps" :key="app.id">
          <button
            type="button"
            class="app dock__app"
            :aria-label="brands[app.id] ?? app.hint"
            @click="onAppClick(app.id)"
          >
            <AppIcon :id="app.id" :size="60" />
            <span class="app__label">{{ brands[app.id] ?? app.label }}</span>
            <span
              v-if="badgeOf(app.id)"
              class="app__badge"
              :aria-label="badgeAria(app.id, badgeOf(app.id))"
            >
              {{ badgeOf(app.id) }}
            </span>
          </button>
        </li>
      </ul>
    </nav>
  </section>
</template>

<style scoped>
.page-grids {display:grid;grid-template-columns:minmax(0,1fr);align-items:start}
.page-grids .apps {grid-area:1/1;transform:translateX(calc(var(--travel,0px) + var(--side) * (100% + 32px)))}
.home__scroll {overflow-x:clip}

.home-pages {position:relative;display:flex;flex:1;align-items:center;justify-content:center;gap:16px}
.home-pages button {padding:16px;border-radius:22px;background:var(--tone-182943b8);color:var(--tone-white);backdrop-filter:blur(20px)}
.home-pages span {display:grid;grid-template-columns:repeat(2,36px);gap:14px;margin-bottom:18px}

.folder-btn{border:0;color:inherit;font-size:12px;background:none;display:grid;justify-items:center;gap:6px;width:23%;padding:0}
.folder-btn span{display:block;overflow:hidden;aspect-ratio:1}
.service{width:min(58px,15vw);aspect-ratio:1;border-radius:23%;box-shadow:inset 0 2px 4px var(--tone-fff6),0 4px 8px var(--tone-0003)}
.switch{align-self:center;background:var(--tone-11213366);color:var(--tone-white);border:0;border-radius:22px;padding:8px 15px;margin:12px auto}
@media(max-width:380px){.home .app :deep(.app__glyph){--glyph-size:54px!important}}
@media(max-width:330px){.home .apps{grid-template-columns:repeat(3,1fr)}.home .app :deep(.app__glyph){--glyph-size:46px!important}}
.home {
  position: relative;
  display: flex;
  flex-direction: column;
  flex: 1;
  min-height: 0;
  /* 压在壁纸上的内容统一用这套「on-wall」变量：白天壁纸浅、文字转深 */
  color: var(--c-on-wall);
  background: var(--c-desktop-2);
}

/*
 * 壁纸样式已移到共用的 styles/wallpaper.css：
 * 锁屏与桌面用同一份壁纸，解锁时背景不会跳；
 * 白天/夜间两套由 <html data-theme> 切换。
 * 这里只补一层暗角，让浅色应用页之外仍像一块屏幕。
 */
.home::after {
  content: '';
  position: absolute;
  inset: 0;
  background: radial-gradient(ellipse at 50% 40%, var(--tone-transparent) 58%, var(--wall-vignette));
  pointer-events: none;
}

.home__scroll {
  position: relative;
  display: flex;
  flex-direction: column;
  gap: var(--space-4);
  flex: 1;
  min-height: 0;
  padding: var(--space-4) var(--space-4) var(--space-3);
  overflow-y: auto;
  -webkit-overflow-scrolling: touch;
}

.home__scroll > * {
  flex: none;
}

/* ============ Widget 控件区 ============ */

/* 两列组件排布：左时钟、右钱包（真实手机桌面的常见布局） */
.widgets {
  display: grid;
  grid-template-columns: 1.06fr 1fr;
  /* 组件之间的缝隙比图标之间略大，两块磨砂玻璃才不会粘在一起 */
  gap: var(--space-3);
}

.widget {
  border: 1px solid var(--c-wall-border);
  border-radius: var(--radius-lg);
  /* 墨绿玻璃：比纯白磨砂更接近这台虚构手机的夜色 */
  background: var(--c-wall-surface);
  box-shadow: var(--shadow-on-wall);
  backdrop-filter: blur(18px);
  -webkit-backdrop-filter: blur(18px);
}

.widget--clock {
  display: flex;
  flex-direction: column;
  justify-content: center;
  gap: 2px;
  padding: var(--space-3);
}

.clock__time {
  font-family: var(--font-sans);
  font-size: 34px;
  font-weight: 600;
  line-height: 1.15;
  letter-spacing: -0.03em;
  font-variant-numeric: tabular-nums;
}

/* 日期是时钟组件的次要信息：比时间浅一档，字距略放开更透气 */
.clock__date {
  font-size: var(--font-xs);
  font-weight: 500;
  letter-spacing: 0.04em;
  color: var(--c-on-wall-soft);
  font-variant-numeric: tabular-nums;
}

.widget--wallet {
  display: flex;
  flex-direction: column;
  justify-content: center;
  gap: var(--space-1);
  padding: var(--space-3);
}

.walletcard__label {
  font-size: var(--font-xs);
  font-weight: 500;
  color: var(--c-on-wall-soft);
}

.walletcard__amount {
  font-family: var(--font-sans);
  font-size: 27px;
  font-weight: 600;
  line-height: 1.15;
  letter-spacing: -0.01em;
  font-variant-numeric: tabular-nums;
}

.walletcard__amount span {
  font-size: var(--font-xs);
  font-weight: 500;
}

/* 备注是辅助说明：最浅一档 */
.walletcard__note {
  font-size: var(--font-xs);
  font-weight: 400;
  color: var(--c-on-wall-dim);
}

.resume {
  display: flex;
  flex-direction: column;
  gap: 2px;
  width: 100%;
  padding: var(--space-3) var(--space-4);
  color: inherit;
  text-align: left;
  border: 1px solid var(--c-wall-border);
  border-left-width: 3px;
  border-left-color: var(--c-danger);
  background: var(--c-wall-surface);
  box-shadow: var(--shadow-on-wall);
}

.resume__label {
  font-size: var(--font-xs);
  font-weight: 500;
  color: var(--c-on-wall-soft);
}

.resume__text {
  font-size: var(--font-base);
  font-weight: 700;
}

.resume__amount {
  font-size: var(--font-xs);
  font-weight: 500;
  /* 待付金额用强调色：夜间暖黄、白天深琥珀，浅色壁纸上也读得出 */
  color: var(--c-on-wall-accent);
}

/* ============ 应用网格（无卡片，裸浮壁纸上） ============ */

.apps {
  display: grid;
  /* 七个网格入口：四列两行（商城/音乐/视频/相册 + 通知/设置/反诈） */
  grid-template-columns: repeat(4, 1fr);
  gap: var(--space-4) var(--space-2);
  margin: 0;
  padding: 0;
  list-style: none;
}

/*
 * 图标本体：不套卡片、无边框、无底色。
 * 真实手机桌面图标就是「彩色图标 + 下方小字」，没有任何容器框。
 */
.app {
  position: relative;
  display: flex;
  flex-direction: column;
  align-items: center;
  gap: 6px;
  width: 100%;
  padding: 0;
  border: none;
  background: var(--tone-transparent);
  color: inherit;
  font-size: var(--font-xs);
}

/*
 * 图标底板样式已移到共用组件 `components/AppIcon.vue`：
 * 桌面网格、程序坞、最近任务面板、通知中心共用同一份图标，
 * 避免同批图标在多个地方各画一遍导致风格漂移。
 * 组件根元素仍带 `app__glyph` / `app__glyph--{id}` 类名，
 * 因此基于类名的自动化断言继续有效。
 */

/*
 * 标签：真手机图标文字都带细微投影，避免被壁纸亮部吃掉。
 * 白天壁纸是浅色，投影改成白色描边式的浅影，否则会糊成一团灰。
 */
.app__label {
  font-size: 11px;
  font-weight: 500;
  line-height: 1.25;
  text-align: center;
  text-shadow: 0 1px 3px var(--tone-038493da);
}

[data-theme='day'] .app__label {
  text-shadow: 0 1px 2px var(--tone-60dccc44);
}

/* 全项目唯一的角标样式：数字徽标（不再有第二种圆点样式） */
.app__badge {
  position: absolute;
  top: -4px;
  right: 10px;
  min-width: 19px;
  height: 19px;
  padding: 0 5px;
  border: 1.5px solid var(--tone-0431f66a);
  border-radius: 999px;
  background: var(--c-danger-fill);
  color: var(--c-text-invert);
  font-size: 11px;
  font-weight: 700;
  line-height: 17px;
  text-align: center;
  box-shadow: 0 2px 6px var(--tone-0aaeed5d);
}

/* ============ 底部：重新开始（低存在感） ============ */

/*
 * 2026-10-17：改成**幽灵胶囊按钮**。
 *
 * 改之前它是一行裸文字直接压在壁纸上，既不像桌面图标也不像按钮，
 * 是整屏最违和的一处（截图核对时一眼就看到）。现在给它一个半透明的胶囊底
 * 与描边：仍然是桌面上的最低优先级操作（颜色比图标标签还浅一档），
 * 但看得出「这是一个可以点的东西」。
 *
 * 文案与元素类型不变 —— 多处测试按文本点击它。
 */
.home__foot {
  display: flex;
  flex-direction: column;
  align-items: center;
  gap: var(--space-1);
  margin-top: auto;
  padding: var(--space-3) 0 var(--space-2);
}

.home__actions {
  display: flex;
  flex-wrap: wrap;
  justify-content: center;
  gap: var(--space-1);
}

.home__restart {
  min-height: var(--tap-min);
  padding: 0 var(--space-5);
  border: 1px solid var(--tone-transparent);
  border-radius: var(--radius-sm);
  background: var(--tone-transparent);
  color: var(--c-on-wall-dim);
  font-size: var(--font-sm);
  font-weight: 500;
  letter-spacing: 0.02em;
  transition:
    background-color var(--dur-fast) ease,
    transform var(--dur-fast) ease;
}

.home__restart--hall {
  color: var(--c-danger);
}

.home__restart:active {
  transform: scale(0.985);
  background: var(--c-wall-dock);
}

.home__footnote {
  margin: 0;
  color: var(--c-on-wall-dim);
  font-size: var(--font-xs);
  line-height: 1.4;
  text-align: center;
}

/* ============ 程序坞（Dock） ============ */

/*
 * 磨砂玻璃 Dock：真实手机桌面的标配。
 * 放在滚动区之外（.home 是纵向 flex，dock 是最后一个子项，不随内容滚动）。
 *
 * `::before` 是 Dock 上方的一层渐隐遮罩：不这么做的话 Dock 像直接"贴"在壁纸上，
 * 图标与壁纸之间没有过渡。遮罩用纯伪元素，不动 DOM（图标数量与结构有断言守着）。
 */
.dock {
  position: relative;
  flex: none;
  margin: 0 var(--space-3) calc(var(--space-3) + var(--safe-bottom, 0px));
  padding: var(--space-2) var(--space-2) calc(var(--space-2));
  border: 1px solid var(--c-wall-dock-border);
  border-radius: 22px;
  background: var(--c-wall-dock);
  backdrop-filter: blur(24px);
  -webkit-backdrop-filter: blur(24px);
  box-shadow: var(--shadow-dock);
}

.dock::before {
  content: '';
  position: absolute;
  left: -1px;
  right: -1px;
  bottom: calc(100% - 1px);
  height: 56px;
  background: linear-gradient(
    180deg,
    var(--tone-transparent),
    var(--wall-vignette)
  );
  pointer-events: none;
}

.dock__list {
  display: flex;
  align-items: center;
  justify-content: space-around;
  gap: var(--space-2);
  margin: 0;
  padding: 0;
  list-style: none;
}

.dock__app {
  width: auto;
}

.dock__app .app__label {
  /* 真手机 Dock 内图标不显示文字（iOS），这里保留小字以维持可读性 */
  font-size: 10px;
  /* 跟随壁纸主题：夜间用浅色字，白天壁纸浅 → 转深色字，否则看不见 */
  color: var(--c-on-wall-soft);
}
</style>
