<script setup lang="ts">
import { ref, computed } from 'vue'
import { orderState, type Entry, type Action } from '@/game/ledger'
import { changes, fare, cancellationFee } from '@/game/rail'
import { unavailable } from '@/game/orders'
const props=defineProps<{row:Entry;rows:Entry[];now:number;balance:number}>()
const emit=defineEmits<{service:[action:Action]}>()
const open=ref(false)
const amount=ref(props.row.amount)
const reason=ref<'少件'|'取消'|'其他'>('取消')
const price = computed(()=>fare(props.row))
const fee = computed(()=>cancellationFee(props.row,props.now))
const options = computed(()=>changes(props.row).map(q=>({...q,
  error:unavailable({provider:props.row.provider,rail:q.next},props.rows,props.now) || (q.delta>props.balance?'余额不足':'')
})))
const phase = computed(()=>orderState(props.row,props.rows,props.now).phase)
const stamp=(ms:number)=>new Date(ms).toLocaleString('zh-CN',{timeZone:'Asia/Shanghai'})
function apply(){
 emit('service',{type:'apply',id:props.row.id,amount:props.row.rail?price.value:amount.value,reason:reason.value})
 open.value=false
}
</script>
<template>
<section class="after">
 <p v-if="row.rail">{{row.exchangedFrom ? '改签成功 · ' : ''}}{{stamp(row.rail.departure)}} 开　{{row.rail.seat}} 座</p>
 <p v-if="row.exchangeReview" role="status">改签 {{row.exchangeReview.train}} · {{row.exchangeReview.result || '审核中，原票暂时保留'}}</p>
 <p v-if="row.review" role="status">申请 ¥{{row.review.requested}} · {{phase==='拒绝'?'审核未通过，请补充具体原因':phase==='超时'?'审核超时，可重新申请':phase==='到账'?'已原路到账 ¥'+(row.review.requested-(row.review.fee??0)):phase==='已申请'?'已申请 · 审核中':phase}}</p>
 <template v-if="orderState(row,rows,now).refundable">
  <p v-if="row.rail">退票费 ¥{{fee}} · 预计到账 ¥{{price-fee}}</p>
  <button @click="amount=price;reason='取消';apply()">取消并退款</button>
  <button @click="open=!open">{{open?'收起售后':'申请售后'}}</button>
  <div v-if="open">
   <label>原因 <select v-model="reason"><option>取消</option><option v-if="!row.rail">少件</option><option>其他</option></select></label>
   <label v-if="!row.rail">退款金额 <input v-model.number="amount" type="number" min="1" :max="row.amount"></label>
   <button :disabled="!Number.isInteger(amount)||amount<1||amount>price" @click="apply">提交退款申请</button>
  </div>
  <template v-for="q in options" :key="q.next.train">
   <button :disabled="!!q.error" @click="emit('service',{type:'exchange',id:row.id,train:q.next.train})">
    改签 {{q.next.train}} · {{stamp(q.next.departure)}}<br>
    {{q.error || (q.delta===0?'免差价':(q.delta>0?'补款 ¥':'退回 ¥')+Math.abs(q.delta))}}
   </button>
  </template>
 </template>
</section>
</template>
<style scoped>
.after{display:grid;gap:8px;margin:10px 0;font-size:14px}
.after button{border:1px solid var(--tone-216aca);color:var(--tone-185bb5);background:var(--tone-white);border-radius:20px;padding:9px 14px}
.after button:disabled{opacity:.45}
.after label{display:block;margin:8px 0}
.after input,.after select{width:7em;padding:7px;border:1px solid var(--tone-8997ad);border-radius:8px}
</style>
