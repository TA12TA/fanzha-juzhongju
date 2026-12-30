<script setup lang="ts">
import {exitFrame} from '@/app/motion'
import {useSheetMotion} from '@/app/sheetMotion'
const {grab,slide,release}=useSheetMotion(()=>{entered.value=0;stage.value='quit'},()=>true)
import { services,type Offer } from '@/data/services'
import { iconFile } from '@/data/icons'
import { deviceStamp } from '@/app/clock'
import { computed, ref, watch } from 'vue'
import AppHeader from '@/components/AppHeader.vue'
import { BRAND } from '@/data/levels/shared'
import { pendingRequestOf } from '@/app/navigation'
import type { PlayableLevel } from '@/game/level'
import type { GameState, OptionId } from '@/game/types'

/**
 * S4/S7 支付宝：同一组件按当前节点的待确认请求参数化。
 *
 * 金额扣减只来自剧情引擎：本组件仅 emit 选项 ID，绝不自行改余额。
 * 非待确认节点只展示余额与记录，不能绕过剧情发起付款。
 *
 * 金额、按钮文案、收支记录、平台数字说明全部由关卡提供，
 * 因此新增关卡不用改本组件。
 */
const walletBody=ref<HTMLElement>()
function locate(selector:string){
 walletBody.value?.querySelector(selector)?.scrollIntoView?.({behavior:'smooth',block:'start'})
}
const stage=ref<'summary'|'pin'|'quit'>('summary')
const keys=ref<HTMLElement>()
watch(stage,(next,prev)=>{
 if(prev==='pin' && keys.value && next==='summary')
   exitFrame(keys.value,[{transform:'translateY(0)',opacity:1},{transform:'translateY(100%)',opacity:0}],240)
})

const method=ref('支付宝余额')
const entered=ref(0)
function verify(){
 const r=request.value
 if(!r||stage.value!=='pin'||entered.value>=6||props.submitting||props.state.balance<r.amount)return
 if(++entered.value===6)emit('choose',r.confirm)
}
function handleBack(){
 if(stage.value==='summary')return false
 stage.value='summary';entered.value=0
 return true
}
defineExpose({handleBack})
const search=ref('')
const props = defineProps<{
  state: GameState
  level: PlayableLevel
  /** 提交后立即禁用按钮，防止连点二次扣款。 */
  submitting: boolean
}>()

const emit = defineEmits<{
  (e:'buy',offer:Offer):void
  (e:'orders'):void
  (e: 'choose', optionId: OptionId): void
  (e: 'back'): void
}>()

/** 当前节点的待确认请求（金额 + 确认/取消选项），没有则为 null。 */
const request = computed(() => pendingRequestOf(props.level, props.state.node))

/** 确认/取消按钮文案直接取选项的 label，保证与引擎声明永远一致。 */
const confirmLabel = computed(() =>
  request.value ? props.level.options[request.value.confirm]?.label : undefined,
)
const cancelLabel = computed(() =>
  request.value ? props.level.options[request.value.cancel]?.label : undefined,
)

/** 模拟收支记录：完全由关卡 + 状态推导，不单独存储。 */
const records = computed(() => props.level.walletRecords(props.state))
const entries=computed(()=>props.state.ledger.filter(r=>
 [r.title,r.provider,String(Math.abs(r.amount))].some(v=>v?.includes(search.value.trim()))
).reverse())
</script>

<template>
  <section class="wallet" aria-label="支付宝">
    <AppHeader :title="BRAND.wallet" show-back @back="handleBack() || emit('back')"><template #action><button class="bill-link" @click="emit('orders')">账单与订单</button></template></AppHeader>

    <div ref="walletBody" class="wallet__body">
      <div v-if="!request" class="pay-home">
        <input v-model="search" type="search" placeholder="搜索收支记录" aria-label="搜索收支记录" @keydown.enter="locate('.records')" />
        <nav>
          <button v-for="(label,i) in ['余额','安全','收支','订单']" :key="label" @click="i===3?emit('orders'):locate(['.balance','.account','.records'][i]!)">
            <img decoding="async" loading="lazy" width="32" height="32" class="wallet-icon" alt="" :src="iconFile(['balance','secure','pie','receipt'][i]!)"/>{{label}}
          </button>
        </nav>
      </div>
      <p v-if="request && state.balance < request.amount" role="alert">余额不足，请取消付款或返回账单办理退款。</p>
      <section v-if="request" class="request" aria-label="待确认的付款">
        <p class="request__title" @pointerdown="grab" @pointermove="slide" @pointerup="release" @pointercancel="release">收款方 · {{request.recipient??request.title}}</p>
        <p class="order-ref">订单号 {{request.orderNo??state.node}}</p>
        <p v-if="stage==='pin'">请输入任意六位数字，请勿输入真实密码</p>
        <template v-if="stage==='summary'">
        <p class="sr-only">{{ request.title }}</p>
        <p class="request__amount">{{ request.amount }} <span>元</span></p>
        <label class="pay-method">付款方式<select v-model="method"><option>支付宝余额</option><option>微信钱包</option></select></label>
        <p class="pay-safe">共用余额　¥{{state.balance}}</p>
        <p class="pay-safe">请核实收款方及金额，谨防诈骗</p>
        <div class="request__actions">
          <button
            type="button"
            class="btn btn--primary request__confirm"
            :disabled="submitting || state.balance < request.amount"
            @click="stage='pin';entered=0"
          >
            {{ confirmLabel }}
          </button>
          <button
            type="button"
            class="btn btn--secondary abandon"
            :disabled="submitting"
            @click="stage='quit'"
          >
            {{ cancelLabel }}
          </button>
        </div>
        </template>
        <div v-else-if="stage==='pin'" class="pin">
          <p>{{method}} · ¥{{request.amount}}</p>
          <div class="dots" aria-live="polite"><span v-for="i in 6" :key="i">{{i<=entered?'●':''}}</span></div>
          <div class="keys" ref="keys">
            <button v-for="n in 9" :key="n" class="pin-digit" @click="verify">{{n}}</button>
            <button @click="stage='summary';entered=0">取消</button><button class="pin-digit" @click="verify">0</button>
            <button aria-label="退格" :disabled="!entered" @click="entered--">⌫</button>
          </div>
        </div>
        <div v-else class="quit-pay"><h3>确定放弃本次付款？</h3><button class="btn btn--primary" @click="stage='summary'">返回付款</button>
          <button class="btn abandon-final" @click="emit('choose',request.cancel)">确认放弃</button></div>
      </section>
      <nav v-if="!request" class="pay-services" aria-label="生活服务">
        <button v-for="item in services.slice(3,8)" :key="item.title" @click="emit('buy',{provider:item.title,title:item.title+' · '+item.detail,amount:item.amount})">
          <img decoding="async" loading="lazy" :src="iconFile(item.title)" alt=""/>{{item.title}}
        </button>
      </nav>
      <div class="balance">
        <p class="balance__label">可用余额</p>
        <p class="balance__amount" aria-live="polite">
          {{ state.balance }} <span>元</span>
        </p>
        <p class="balance__note">
          {{ level.copy.spentLabel }} {{ state.paidTotal }} 元，共 {{ state.paidCount }} 笔
        </p>
      </div>

      <div v-if="state.platformDisplayed > 0" class="platform">
        <p class="platform__label">{{ level.copy.platformLabel }}</p>
        <p class="platform__amount">{{ state.platformDisplayed }} <span>元</span></p>
        <p class="platform__note">{{ level.copy.platformWalletNote }}</p>
      </div>

      <!--
        账户信息：骗子常常先要「银行卡、余额、验证码」再实施转账。
        这里把玩家在钱包里能看到的（虚构）账户信息集中展示，
        让「核对账户」和「把信息交给谁」成为两个可区分的动作。
      -->
      <section class="account" aria-label="账户与安全">
        <div class="account__head">
          <h2>账户与安全</h2>
          <span>本机</span>
        </div>
        <dl class="account__rows">
          <div>
            <dt>绑定银行卡</dt>
            <dd>青屏银行 · 储蓄卡（尾号 0427）</dd>
          </div>
          <div>
            <dt>账户状态</dt>
            <dd>正常</dd>
          </div>
          <div>
            <dt>登录设备</dt>
            <dd>本机 · 1 台</dd>
          </div>
          <div>
            <dt>支付验证码</dt>
            <dd>发送到本机通知</dd>
          </div>
        </dl>
      </section>




      <section v-if="!request" class="norequest" aria-label="当前没有待处理请求">
        <p class="norequest__title">没有待处理的钱</p>
      </section>

      <section class="records" aria-label="收支记录">
        <h2 class="records__title">记录</h2>
        <input v-if="state.ledger.length && request" v-model="search" class="local-search" type="search" placeholder="搜索商户、商品或金额" aria-label="搜索收支记录"/>
        <p v-if="search && !entries.length && !records.some(r=>r.label.includes(search.trim()))" role="status">没有匹配的交易</p>
        <ul class="records__list">
          <li v-for="record in records.filter(r=>r.label.includes(search.trim()))" :key="record.label">
            <span>{{ record.label }}</span>
            <span :class="{ 'records__minus': record.amount < 0 }">
              {{ record.amount > 0 ? '+' : '' }}{{ record.amount }} 元
            </span>
          </li>
          <li v-for="item in entries" :key="item.id">
            <span>{{item.title}}<small>{{deviceStamp(item.time)}} · {{item.refundOf?'退款':item.changeOf?'改签':item.amount>0?'支出':'收入'}}</small></span>
            <span :class="{'records__minus':item.amount>0}">{{item.amount>0?'−':'+'}}{{Math.abs(item.amount)}} 元</span>
          </li>
        </ul>
      </section>
    </div>
  </section>
</template>

<style scoped>
.records small {display:block;color:var(--muted);margin-top:5px;font-size:12px}
.records__list li span:last-child {white-space:nowrap;font-variant-numeric:tabular-nums}
.wallet {
  display: flex;
  flex-direction: column;
  flex: 1;
  min-height: 0;
  background: var(--c-wallet-bg);
}

.wallet__body {
  display: flex;
  flex-direction: column;
  /* 三块卡（余额 / 待确认 / 记录）之间留出等距节奏，避免挤成一摞 */
  gap: var(--space-4);
  flex: 1;
  min-height: 0;
  padding: var(--space-4) var(--space-3);
  overflow-y: auto;
  -webkit-overflow-scrolling: touch;
}

.balance {
  display: flex;
  flex-direction: column;
  gap: var(--space-1);
  padding: var(--space-4) 0 var(--space-3);
  border: 0;
  border-bottom: 1px solid var(--c-line);
  border-radius: 0;
  background: var(--tone-transparent);
  color: var(--c-text);
  box-shadow: none;
}

.balance__label {
  font-size: var(--font-xs);
  color: var(--c-text-soft);
}

.balance__amount {
  font-family: var(--font-sans);
  font-size: 40px;
  font-weight: 600;
  line-height: 1.15;
  letter-spacing: -0.02em;
  font-variant-numeric: tabular-nums;
}

.balance__amount span {
  font-size: var(--font-base);
  font-weight: 500;
}

.balance__note {
  font-size: var(--font-xs);
  color: var(--c-text-soft);
}

.platform {
  padding: var(--space-3);
  border: 1px dashed var(--c-warn-line);
  border-radius: var(--radius-md);
  background: var(--c-warn-bg);
  color: var(--c-warn-text);
}

.platform__label {
  font-size: var(--font-xs);
  font-weight: 700;
}

.platform__amount {
  font-size: 22px;
  font-weight: 700;
  font-variant-numeric: tabular-nums;
}

.platform__amount span {
  font-size: var(--font-xs);
  font-weight: 500;
}

.platform__note {
  font-size: var(--font-xs);
  line-height: 1.55;
}

.request {
  display: flex;
  flex-direction: column;
  gap: var(--space-3);
  padding: var(--space-4);
  border: 1px solid var(--c-line);
  border-radius: var(--radius-md);
  background: var(--c-surface);
  box-shadow: var(--shadow-card);
}

.request__title {
  font-size: var(--font-sm);
  font-weight: 700;
  color: var(--c-text-soft);
}

.request__amount {
  font-size: 30px;
  font-weight: 700;
  font-variant-numeric: tabular-nums;
}

.request__amount span {
  font-size: var(--font-base);
  font-weight: 500;
}

/* ============ 账户与安全 ============ */

.account {
  padding: var(--space-3) 0;
  border: 0;
  border-bottom: 1px solid var(--c-line);
  border-radius: 0;
  background: var(--tone-transparent);
  box-shadow: none;
}

.account__head {
  display: flex;
  align-items: baseline;
  justify-content: space-between;
  gap: var(--space-2);
  padding-bottom: var(--space-2);
  border-bottom: 1px solid var(--c-line);
}

.account__head h2 {
  font-family: var(--font-display);
  font-size: 15px;
  font-weight: 700;
  letter-spacing: 0.03em;
}

.account__head span {
  font-size: var(--font-xs);
  color: var(--c-accent);
}

.account__rows {
  display: flex;
  flex-direction: column;
  gap: 7px;
  margin: 0;
  padding: var(--space-2) 0;
}

.account__rows div {
  display: flex;
  justify-content: space-between;
  gap: var(--space-3);
  font-size: var(--font-xs);
}

.account__rows dt {
  flex: none;
  color: var(--c-text-soft);
}

.account__rows dd {
  margin: 0;
  text-align: right;
}

.request__actions {
  display: flex;
  flex-direction: column;
  gap: var(--space-2);
  margin-top: var(--space-1);
}

.request__confirm {
  min-height: 50px;
}

.norequest {
  padding: var(--space-2) 0;
  border: 0;
  border-radius: 0;
  background: var(--tone-transparent);
  box-shadow: none;
}

.norequest__title {
  font-size: var(--font-base);
  font-weight: 700;
}

.records {
  padding: var(--space-3) 0;
  border: 0;
  border-top: 1px solid var(--c-line);
  border-radius: 0;
  background: var(--tone-transparent);
  box-shadow: none;
}

.records__title {
  margin-bottom: var(--space-2);
  font-size: var(--font-base);
  font-weight: 700;
}

.records__list {
  display: flex;
  flex-direction: column;
  gap: var(--space-2);
  margin: 0;
  padding: 0;
  list-style: none;
  font-size: var(--font-sm);
}

.records__list li {
  display: flex;
  align-items: baseline;
  justify-content: space-between;
  gap: var(--space-2);
}

.records__minus {
  color: var(--c-danger);
  font-weight: 600;
}

.records__note {
  margin-top: var(--space-2);
  font-size: var(--font-xs);
  color: var(--c-text-soft);
}
</style>
