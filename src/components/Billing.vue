<script setup lang="ts">
import { deviceStamp } from '@/app/clock'
import {online} from "@/app/device"
import AfterSale from "@/components/AfterSale.vue"
import { optionsFor } from '@/data/catalog'
import { unavailable, remaining } from '@/game/orders'
import { computed, ref, onUnmounted, watch } from 'vue'
import OverlaySheet from './OverlaySheet.vue'
import type { GameState } from '@/game/types'
import type { Action } from '@/game/ledger'
import type { Offer } from '@/data/services'
import { receipt, orderState } from '@/game/ledger'
const props = defineProps<{ target?: string; state: GameState; offer: Offer | null }>()
const emit = defineEmits<{ close: []; commit: [action: Action] }>()
const query = ref(''),
  scope = ref('全部'),
  selected = ref(props.target)
const filtered = computed(() =>
  [...props.state.ledger]
    .reverse()
    .filter((r) =>
      selected.value
        ? r.id === selected.value
        : r.title.includes(query.value) &&
          (scope.value === '全部' || (scope.value === '支出' ? r.amount > 0 : r.amount < 0)),
    ),
)
const now = ref(Date.now())
watch(()=>props.state.ledger,()=>{now.value=Date.now()})
const timer = setInterval(() => (now.value = Date.now()), 1000)
onUnmounted(() => clearInterval(timer))
const id = Date.now() + '-' + Math.random()
const choices = computed(()=>optionsFor(props.offer?.provider))
const sku = ref('')
watch(()=>props.offer,()=>{sku.value=''})
const purchase = computed<Offer|null>(()=>{
  const list = choices.value
  const option = list.find(x=>x.sku===sku.value) ?? list[0]
  if (!option) return props.offer
  const {sku:id,provider,title,amount}=option
  return {sku:id,provider,title,amount}
})
const error = computed(() =>
  purchase.value ? unavailable(purchase.value, props.state.ledger, now.value) : '',
)
function pay() {
  if (!online.value || !purchase.value || error.value || props.state.balance < purchase.value.amount) return
  emit('commit', { type: 'pay', id, ...purchase.value })
}
</script>
<template>
  <OverlaySheet :persistent="!!offer" :title="offer ? '确认付款' : '账单与订单'" @close="emit('close')">
    <div v-if="!online" class="pay" role="alert">无网络连接，无法办理交易<button class="btn btn--secondary" @click="emit('close')">取消</button></div>
    <div v-else-if="purchase" class="pay">
      <select v-if="choices.length" aria-label="选择服务规格" :value="purchase.sku" @change="sku=($event.target as HTMLSelectElement).value">
        <option v-for="item in choices" :key="item.sku" :value="item.sku" :disabled="!remaining(item.sku,state.ledger)">{{ item.title }} ¥{{ item.amount }} · 余{{ remaining(item.sku,state.ledger) }}</option>
      </select>
      <p>{{ purchase.title }}</p>
      <h2>¥ {{ purchase.amount }}.00</h2>
      <p>余额支付　可用 ¥{{ state.balance }}</p>
      <p v-if="error" role="alert">{{ error }}</p>
      <button v-else-if="state.balance >= purchase.amount" class="btn btn--primary" @click="pay">
        确认支付
      </button>
      <p v-else role="alert">余额不足</p>
      <button class="btn btn--secondary" @click="emit('close')">取消</button>
    </div>
    <template v-else>
      <strong>可用余额 ¥{{ state.balance }}　诈骗损失 ¥{{ state.paidTotal }}</strong>
      <button v-if="selected" class="local-tab" @click="selected = undefined">全部账单</button>
      <template v-else
        ><input v-model="query" type="search" class="local-search" placeholder="搜索账单" />
        <div>
          <button
            v-for="k in ['全部', '支出', '收入']"
            :key="k"
            class="local-tab"
            :disabled="scope === k"
            @click="scope = k"
          >
            {{ k }}
          </button>
        </div></template
      >
      <p v-if="!filtered.length">暂无日常交易</p>
      <article v-for="row in filtered" :key="row.id">
        <b>{{ receipt(row) }}</b>
        <button v-if="!selected" @click="selected = row.id">查看详情</button>
        <template v-else
          ><p>交易单号 {{ row.id }}</p>
          <p>
            {{ row.provider ?? '微信' }} ·
            {{ row.refundOf ? '原路退回' : row.amount > 0 ? '余额支付' : '已收款' }}
          </p>
          <small v-if="orderState(row, state.ledger, now).refundable"
            >可取消至
            {{ deviceStamp(orderState(row,state.ledger,now).cutoff) }}</small
          ></template
        >
        <small>{{ deviceStamp(row.time) }} · {{ row.id.split('-')[0] }}</small>
        <template v-if="row.amount > 0">
          <span>{{ orderState(row, state.ledger, now).status }}</span>
          <AfterSale :balance="state.balance" :key="row.id" :row="row" :rows="state.ledger" :now="now" @service="emit('commit', $event)"/>
        </template>
      </article>
    </template>
  </OverlaySheet>
</template>
<style scoped>
.pay {
  display: grid;
  gap: 16px;
  text-align: center;
  padding: 14px;
}
.pay select {width:100%;max-width:100%;border:1px solid var(--tone-8885);border-radius:12px;background:var(--c-surface);color:inherit;padding:8px}
.pay h2 {
  font-size: 36px;
}
article {
  padding: 16px 0;
  border-bottom: 1px solid var(--tone-8884);
  line-height: 1.7;
}
small {
  display: block;
  opacity: 0.7;
}
article button {
  display: block;
  margin: 6px 0 6px auto;
  background: var(--tone-1376db);
  color: var(--tone-white);
  border: 0;
  border-radius: 18px;
  padding: 5px 12px;
}
</style>
