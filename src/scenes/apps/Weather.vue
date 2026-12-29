<script setup lang="ts">
import { computed, ref } from 'vue'
import { cities } from '@/data/directory'
import { useApp } from './context'
const { values, put } = useApp()
const city = computed(() => cities.find((c) => c[0] === values('city')[0]) ?? cities[0])
const managing = ref(false),
  day = ref(-1)
function change(name: string) {
  put('city', [name])
  managing.value = false
}
function back() {
  if (day.value >= 0) {
    day.value = -1
    return true
  }
  if (managing.value) {
    managing.value = false
    return true
  }
  return false
}
defineExpose({ back })
const date = (i: number) =>
  new Date(Date.now() + i * 86400000).toLocaleDateString('zh-CN', {
    weekday: 'short',
    day: 'numeric',
  })
const temp = (i: number) => city.value[1] + Math.round(3 * Math.sin(i))
</script>
<template>
  <main class="weather">
    <template v-if="managing"
      ><h2>城市管理</h2>
      <button v-for="c in cities" :key="c[0]" class="card" @click="change(c[0])">
        {{ c[0] }}　{{ c[2] }}　{{ c[1] }}° {{ city === c ? ' · 当前' : '' }}
      </button></template
    >
    <template v-else-if="day >= 0"
      ><h2>{{ city[0] }} · {{ date(day) }}</h2>
      <p>{{ city[3] }}　{{ city[2] }}</p>
      <article class="card">
        <b>逐小时预报</b>
        <p v-for="i in 8" :key="i">{{ (i - 1) * 3 }} 时　{{ temp(day + i) }}°　{{ city[2] }}</p>
      </article></template
    >
    <template v-else
      ><button @click="managing = true">{{ city[0] }}　⌄</button>
      <h1>{{ city[1] }}°</h1>
      {{ city[2] }} · {{ city[3] }}
      <aside class="hours" aria-label="未来六小时">
        <span v-for="n in 6" :key="n">{{n===1?'现在':(new Date().getHours()+n-1)%24+'时'}}<b>{{n===1?city[1]:temp((n-1)/3)}}°</b></span>
      </aside><section>
        <b>7 日天气预报</b
        ><button v-for="i in 7" :key="i" @click="day = i - 1">
          <span>{{ i === 1 ? '今天' : date(i - 1) }}</span
          >{{ city[2] }}<span>{{ temp(i) - 6 }}° — {{ temp(i) + 3 }}°　›</span>
        </button>
      </section></template
    >
  </main>
</template>
<style scoped>
.weather {
  color: var(--tone-white);
  background: linear-gradient(var(--tone-2977c9), var(--tone-79b1dc));
  text-align: center;
}
.weather h1 {
  font-size: 76px;
  font-weight: 300;
  margin: 6px;
}
.weather section,
.weather .card {
  background: var(--tone-10396250);
  border-radius: 20px;
  margin-top: 18px;
  padding: 14px;
}
.weather section button {
  width: 100%;
  display: flex;
  justify-content: space-between;
  border-bottom: 1px solid var(--tone-ffffff40);
}
</style>

<style scoped>
.hours{display:flex;justify-content:space-between;gap:6px;padding:12px;border-radius:17px;background:var(--tone-09376844);margin:15px 0;font-size:12px}.hours b{display:block;margin-top:7px;font-size:16px}
main.weather{background:radial-gradient(circle at 78% 17%,var(--tone-ffedba55),var(--tone-transparent) 22%),linear-gradient(var(--tone-205e99),var(--tone-3775ac) 55%,var(--tone-305f90))}
.weather article.card{color:var(--tone-17354e);background:var(--tone-f4f9ff);text-align:center}
main.weather button.card {color:var(--tone-17354e);background:var(--tone-fff)}
</style>
