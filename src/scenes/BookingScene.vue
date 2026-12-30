<script setup lang="ts">
import {iconFile} from "@/data/icons"
import { formatBeijingTime,deviceStamp } from '@/app/clock'
import {device,online} from "@/app/device"
import { fare,serviceTime } from '@/game/rail'
import AfterSale from "@/components/AfterSale.vue"
import { computed, ref, watch, onUnmounted } from 'vue'
import { booking, type BookingId } from '@/data/market'
import type { Offer } from '@/data/services'
import type { GameState } from '@/game/types'
import { bookedOrders,orderState, dispatchTrack, unavailable } from '@/game/orders'
const props = defineProps<{ app: BookingId; state: GameState; order?: string }>()
const emit = defineEmits<{ back: []; buy: [value: Offer]; service: [action: import('@/game/ledger').Action] }>()
const cfg = booking[props.app],
  food = props.app === '美团',
  train = props.app === '铁路12306'
const screen = ref<'home' | 'list' | 'detail' | 'orders' | 'ticket'>(
  props.order ? 'ticket' : 'home',
)
const id = ref(props.order)
const from = ref(device.location || train ? 0 : -1),
  to = ref(1),
  day = ref(train ? 1 : 0),
  index = ref(0),
  option = ref(0),
  qty = ref(1),
  seat = ref('')
import { meals } from '@/data/catalog'
import { remaining, availableCars } from '@/game/orders'
const sku = computed(() => 'meal-'+index.value+'-'+option.value)
const stock = computed(() => remaining(sku.value,props.state.ledger))
const dish = computed(() => meals[index.value]![option.value]!)
const dates = Array.from({ length: 5 }, (_, i) =>
  new Date(Date.now() + 86400000 * i).toLocaleDateString('sv-SE', { timeZone: 'Asia/Shanghai' }),
)
const product = computed(() => cfg.products[index.value]!)
const orders = computed(()=>bookedOrders(props.state.ledger,props.app))
const ticket = computed(() => orders.value.find((x) => x.id === id.value))
const now = ref(Date.now())
const vehicle = computed(() => booking.滴滴出行.products[index.value]?.id + "-" + option.value)
const cars = computed(() => availableCars(vehicle.value, props.state.ledger, now.value))
const timer = setInterval(() => (now.value = Date.now()), 1000)
onUnmounted(() => clearInterval(timer))
const distance = computed(() => from.value<0 ? 0 : (food ? 1 : Math.abs(to.value - from.value)))
const total = computed(() => product.value.prices[option.value]! * qty.value * distance.value)
const route = computed(() =>
  from.value<0 ? '请选择出发地' : food ? cfg.locations[from.value] : cfg.locations[from.value] + ' → ' + cfg.locations[to.value],
)
const seats = computed(() =>
  option.value === 0
    ? ['A', 'B', 'C', 'D', 'F']
    : option.value === 1
      ? ['A', 'C', 'D', 'F']
      : ['A', 'C', 'F'],
)
const description = computed(() =>
  [
    props.app,
    route.value,
    train ? dates[day.value] : '',
    product.value.name,
    train ? product.value.hint : '',
    product.value.options[option.value],
    food ? '×' + qty.value : seat.value,
  ]
    .filter(Boolean)
    .join(' · '),
)
function departure(i: number) {
  return serviceTime(dates[day.value]!,booking.铁路12306.products[i]!.name)
}
function offer(chosen = seat.value): Offer {
  return {
    provider: props.app,
    ...(!food && !train ? {vehicle: vehicle.value} : {}),
    ...(food ? {sku:sku.value, units:qty.value} : {}),
    title: description.value,
    amount: total.value,
    route: [cfg.locations[from.value]!, cfg.locations[to.value]!],
    ...(train
      ? {
          rail: {
            train: product.value.name,
            departure: departure(index.value),
            seat: chosen,
            cabin: option.value,
          },
        }
      : {}),
  }
}
function blocked(s: string) {
  return unavailable(offer(s), props.state.ledger, now.value)
}
const stateOfTicket = computed(() =>
  ticket.value ? orderState(ticket.value, props.state.ledger, now.value) : null,
)
const query = ref(''),
  sort = ref(false)
// Local catalog search can be interrupted while the query is pending.
const searchState = ref<'ready'|'loading'|'offline'>('ready')
let request: ReturnType<typeof setTimeout> | undefined
function searchCatalog() {
  clearTimeout(request)
  searchState.value = 'loading'
  request = setTimeout(() => { searchState.value = online.value ? 'ready' : 'offline' }, 160)
}
watch(query,searchCatalog)
onUnmounted(()=>clearTimeout(request))
const choices = computed(() => {
  const results = cfg.products
    .map((p, i) => ({ p, i }))
    .filter(({ p }) => [p.name, ...p.options].join('').includes(query.value.trim()))
  return sort.value
    ? results.sort((a, b) => Math.min(...a.p.prices) - Math.min(...b.p.prices))
    : results
})
function show(i: number) {
  index.value = i
  option.value = 0
  qty.value = 1
  seat.value = ''
  screen.value = 'detail'
}
function back() {
  if (screen.value === 'home') return false
  screen.value =
    screen.value === 'ticket' ? 'orders' : screen.value === 'detail' && !food ? 'list' : 'home'
  return true
}
defineExpose({ handleBack: back })
watch(
  () => orders.value.length,
  () => {
    now.value = Date.now()
    if (orders.value[0]) {
      id.value = orders.value[0].id
      screen.value = 'ticket'
    }
  },
)
</script>
<template>
  <section :data-provider="app" class="booking" :style="{ '--brand': cfg.accent }">
    <header>
      <button aria-label="返回" @click="back() || emit('back')">‹</button><img class="row-icon" :src="iconFile(app)" loading="lazy" decoding="async" alt=""/>{{ app
      }}<span>{{ cfg.icon }}</span>
    </header>
    <main :key="screen">
      <template v-if="screen === 'home'">
        <h2>{{ cfg.heading }}</h2>
        <div v-if="!food && !train" class="map">
          <strong>{{ route }}</strong
          ><svg viewBox="0 0 300 90">
            <path d="M24 65H110L138 23H272" stroke="#2484f4" stroke-width="6" fill="none" />
            <circle cx="24" cy="65" r="8" fill="#12b77b" />
            <circle cx="272" cy="23" r="8" fill="#ff6816" />
          </svg>
        </div>
        <article>
          <label
            >{{ food ? '收货地址' : '出发地'
            }}<select v-model="from"><option v-if="from<0" disabled :value="-1">定位已关闭，手动选址</option>
              <option v-for="(name, i) in cfg.locations" :key="name" :value="i">{{ name }}</option>
            </select></label
          >
          <label v-if="!food"
            >目的地<select v-model="to">
              <option v-for="(name, i) in cfg.locations" :key="name" :value="i">{{ name }}</option>
            </select></label
          >
          <label v-if="train"
            >乘车日期<select v-model="day">
              <option v-for="(date, i) in dates" :key="date" :value="i">{{ date }}</option>
            </select></label
          >
          <button v-if="!food" class="cta" :disabled="!distance" @click="screen = 'list'">
            {{ !distance ? '起终点不能相同' : train ? '查询车次' : '选择车型' }}
          </button>
        </article>
      </template>
      <template v-if="screen === 'list' || (food && screen === 'home' && from>=0)">
        <h3 v-if="!food">{{ route }} {{ train ? dates[day] : '' }}</h3>
        <label class="filters"
          ><input
            type="search"
            v-model="query"
            :placeholder="food ? '搜索商家或菜品' : train ? '搜索车次' : '搜索车型'"
          /><button :aria-pressed="sort" @click="sort = !sort">
            {{ sort ? '恢复默认' : '价格升序' }}
          </button></label
        >
        <p v-if="searchState==='loading'" role="status">正在查询{{food?'商家':train?'余票':'附近车辆'}}…</p>
        <div v-else-if="searchState==='offline'" role="alert">网络已断开<button @click="searchCatalog">重新查询</button></div>
        <template v-else>
        <p v-if="!choices.length">暂无匹配结果</p>
        <button
          v-for="{ p, i } in choices"
          :key="p.name"
          class="row"
          :disabled="train && departure(i) <= now"
          @click="show(i)"
        >
          <span class="provider-card">
            <strong>{{ p.name }}</strong
            ><small>{{ p.hint }} {{ train && departure(i) <= now ? '已发车' : '' }}</small></span
          ><b>¥{{ Math.min(...p.prices) * distance }} 起　›</b>
        </button>
        </template>
      </template>
      <template v-if="screen === 'detail'">
        <h2>{{ product.name }}</h2>
        <p v-if="!food && !train">{{ cars > 0 ? "附近可用 " + cars + " 辆" : "暂无可用车辆，请更换车型" }} · 行程开始前可取消</p>
        <p v-if="train" class="ticket-info">{{ dates[day] }} · {{ product.name }} · {{ product.options[option] }}<br>发车前可申请退改，按剩余时间计费</p>
        <p v-if="food">{{ dish[0] }} · 剩 {{ stock }} 份 · 食客评价「{{ dish[3] }}」</p>
        <p>{{ route }}　{{ product.hint }}</p>
        <article>
          <label v-for="(name, i) in product.options" :key="name"
            ><input v-model="option" type="radio" :value="i" @change="seat = ''" />{{ name
            }}<b>¥{{ product.prices[i]! * distance }}</b></label
          >
        </article>
        <article v-if="train">
          <b>{{ dates[day] }}　03 车厢</b>
          <p>窗　　过道　　窗</p>
          <div v-for="r in 4" :key="r" class="seats">
            <button
              v-for="s in seats"
              :key="s"
              :disabled="!!blocked(r + s)"
              :aria-pressed="seat === r + s"
              @click="seat = seat===r+s?'':r+s"
            >
              {{ r }}{{ s }}
            </button>
          </div>
        </article>
        <article v-if="food">
          <label
            >份数 <button :disabled="qty <= 1" @click="qty--">−</button>{{ qty
            }}<button :disabled="qty >= Math.min(10,stock)" @click="qty++">＋</button></label
          >
        </article>
        <p v-if="train && seat && blocked(seat)" role="alert">{{ blocked(seat) }}</p>
        <button class="cta" :disabled="food ? qty > stock : train ? !!blocked(seat) : cars <= 0" @click="emit('buy', offer())">
          {{ train && !seat ? '请选择座位' : '提交订单　¥' + total }}
        </button>
      </template>
      <template v-if="screen === 'orders'"
        ><h2>我的订单</h2>
        <p v-if="!orders.length">暂无订单</p>
        <button
          v-for="o in orders"
          :data-order="o.id"
          :key="o.id"
          class="row"
          @click="id = o.id; screen = 'ticket'"
        >
          {{ o.title }}　¥{{ fare(o) }}　›
        </button></template
      >
      <article v-if="screen === 'ticket' && ticket" :data-ticket="ticket.id">
        <h2>{{ orderState(ticket, state.ledger, now).status }}</h2>
        <h3>{{ train ? '电子客票' : food ? '外卖订单' : '行程单' }}</h3>
        <p>{{ ticket.title }}</p>
        <template v-if="stateOfTicket && stateOfTicket.status !== '已退款'">
          <section v-if="!train && !food" class="track">
            <svg viewBox="0 0 300 104" class="route-line" aria-label="行程轨迹">
              <rect width="300" height="104" rx="15" fill="#e2efed" />
              <path d="M0 10L300 90M90 0V104M245 0V104M0 65H300" stroke="#fff" stroke-width="10" />
              <path
                d="M18 80H108L152 24H282"
                fill="none"
                stroke="#94b0bf"
                stroke-width="6"
                stroke-linejoin="round"
              />
              <path
                d="M18 80H108L152 24H282"
                fill="none"
                stroke="#187adb"
                pathLength="1"
                :stroke-dasharray="stateOfTicket.progress + ' 1'"
                stroke-width="6"
                stroke-linecap="round"
              />
              <circle cx="18" cy="80" r="7" fill="#08ab81" />
              <circle cx="282" cy="24" r="7" fill="#fa7739" /></svg
            ><b>行程进度 {{ Math.round(stateOfTicket.progress * 100) }}%</b>
            <p
              v-for="[seconds, label] in dispatchTrack(ticket)"
              :key="seconds"
              :class="{ future: now < ticket.time + seconds * 1000 }"
            >
              {{ formatBeijingTime(new Date(ticket.time + seconds * 1000)) }}　{{ label }}
            </p>
          </section>
          <p>
            {{
              stateOfTicket.refundable
                ? '可取消至 ' + deviceStamp(stateOfTicket.cutoff)
                : '已过取消时限'
            }}
          </p>
        </template>
        <hr />
        <p>订单号 {{ ticket.time }}</p>
        <p>{{ deviceStamp(ticket.time) }}</p>
        <strong>¥{{ fare(ticket) }}</strong>
        <AfterSale :balance="state.balance" :key="ticket.id" :row="ticket" :rows="state.ledger" :now="now" @service="emit('service', $event)"/>
      </article>
    </main>
    <footer>
      <button :disabled="screen === 'home'" @click="screen = 'home'">{{ cfg.icon }}</button
      ><button :disabled="screen === 'orders'" @click="screen = 'orders'">我的订单</button>
    </footer>
  </section>
</template>
<style scoped>
.filters input {
  width: 65%;
  padding: 10px;
  border: 0;
  border-radius: 20px;
}
.filters {
  display: flex;
  justify-content: space-between;
}
.track progress {
  width: 100%;
  accent-color: var(--brand);
}
.future {
  color: var(--tone-52647b);
}

.booking {
  height: 100%;
  display: flex;
  flex-direction: column;
  background: var(--tone-f4f6fa);
  color: var(--tone-182338);
  font-size: 15px;
}
header,
footer,
.row,
label,
.seats {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 9px;
}
header,
footer {
  padding: 10px 18px;
  background: var(--tone-white);
  font-weight: 700;
}
header {
  border-top: 5px solid var(--brand);
}
header button {
  font-size: 28px;
}
header span,
small {
  font-size: 12px;
  color: var(--tone-50617b);
}
main {
  overflow: auto;
  padding: 16px;
  flex: 1;
  background: linear-gradient(color-mix(in srgb, var(--brand) 26%, var(--tone-white)), var(--tone-transparent) 175px);
}
article,
.row,
.map {
  padding: 17px;
  background: var(--tone-white);
  border-radius: 18px;
  margin: 12px 0;
  width: 100%;
  text-align: left;
}
.row {
  line-height: 1.55;
}
.row b {
  color: var(--tone-b33709);
  white-space: nowrap;
}
small {
  display: block;
  margin-top: 6px;
}
label,
p {
  padding: 10px 0;
}
label b {
  margin-left: auto;
}
button,
select {
  border: 0;
  background: var(--tone-transparent);
  color: inherit;
  padding: 9px;
  font-weight: 600;
}
select,
.seats button {
  background: var(--tone-edf2fa);
  border-radius: 10px;
}
.seats button {
  flex: 1;
  padding: 11px 3px;
  margin: 4px 0;
}
.cta,
button[aria-pressed='true'] {
  background: var(--brand);
  border-radius: 15px;
  color: var(--tone-101929);
}
.cta {
  width: 100%;
  padding: 15px;
  margin-top: 14px;
}
.booking[style*='1975dc'] .cta,
.booking[style*='1975dc'] button[aria-pressed='true'] {
  color: var(--tone-white);
}
button:disabled {
  opacity: 0.42;
}
footer button {
  flex: 1;
}
.map {
  background: repeating-linear-gradient(32deg, var(--tone-d7eae2) 0 25px, var(--tone-fff) 25px 30px);
}

.booking[data-provider="铁路12306"] header {
  background: var(--tone-076cc7);
  color: var(--tone-white);
  border: 0;
}
.booking[data-provider="铁路12306"] header span {color: var(--tone-white)}
.booking[data-provider="铁路12306"] .row {
  border-radius: 6px;
  border-bottom: 1px dashed var(--tone-b0c5df);
  margin: 0;
  font-variant-numeric: tabular-nums;
}
.ticket-info {color:var(--tone-134979); line-height:1.65}
.booking[data-provider="美团"] .row {box-shadow:0 3px 13px var(--tone-5840040d)}
.booking[data-provider="美团"] .row small {color:var(--tone-855300)}
.booking[data-provider="滴滴出行"] .row {border-left: 4px solid var(--tone-ff872c)}
.provider-card {min-width:0;overflow-wrap:anywhere}
.provider-card strong {font-size:17px}
</style>
