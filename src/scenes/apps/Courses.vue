<script setup lang="ts">
import { ref, computed } from 'vue'
import { posts } from '@/data/directory'
import { useApp } from './context'
const { values, remember } = useApp()
const course = ref(-1),
  lesson = ref(-1),
  answer = ref(-1)
const courses = ['校园安全与防范', '网络安全与法治']
const done = computed(() => values('completed'))
function back() {
  if (answer.value >= 0) {
    answer.value = -1
    return true
  }
  if (lesson.value >= 0) {
    lesson.value = -1
    return true
  }
  if (course.value >= 0) {
    course.value = -1
    return true
  }
  return false
}
function submit(i: number) {
  answer.value = i
  if (i === lesson.value % 2) remember('completed', String(lesson.value))
}
defineExpose({ back })
</script>
<template>
  <main>
    <template v-if="course < 0"
      ><h2>我的课程</h2>
      <aside>学习进度　{{done.length}} / {{courses.length*2}} 节
      <progress :value="done.length" :max="courses.length*2"></progress></aside>
      <button v-for="(c, i) in courses" :key="c" class="card course" @click="course = i">
        <b>{{ c }}</b
        ><small>公共必修课 · 第 {{ i + 1 }} 班</small
        ><progress
          max="2"
          :value="done.filter((x) => Math.floor(+x / 2) === i).length"
        ></progress></button
    ></template>
    <template v-else-if="lesson < 0"
      ><h2>{{ courses[course] }}</h2>
      <h3>章节</h3>
      <button v-for="i in [course * 2, course * 2 + 1]" :key="i" class="card" @click="lesson = i">
        {{ (i % 2) + 1 }}. {{ posts[i]![0]
        }}<small>{{ done.includes(String(i)) ? '已完成' : '待学习' }}</small>
      </button></template
    >
    <template v-else
      ><h3>{{ posts[lesson]![0] }}</h3>
      <article class="card">{{ posts[lesson]![1] }}</article>
      <b>章节测验 · 单选题</b>
      <p>遇到可疑的资金请求，下一步怎么做？</p>
      <button v-for="i in [0, 1]" :key="i" class="card" :disabled="answer >= 0" @click="submit(i)">
        {{ i === lesson % 2 ? '暂停操作，联系官方渠道核实' : '按对方提供的号码核实' }}
      </button>
      <p v-if="answer >= 0" role="status">
        {{ answer === lesson % 2 ? '回答正确，已完成本节' : '回答错误，核实渠道应独立获取' }}
      </p>
      <button
        v-if="answer >= 0"
        class="primary"
        @click="answer === lesson % 2 && (lesson = -1); answer = -1"
      >
        {{ answer === lesson % 2 ? '回到章节' : '重新作答' }}
      </button></template
    >
  </main>
</template>
<style scoped>
.course {
  border-left: 6px solid var(--tone-ff6245);
}
.course progress {
  accent-color: var(--tone-ff6245);
  width: 100%;
}
</style>

<style scoped>

aside{background:linear-gradient(125deg,var(--tone-f1532c),var(--tone-ff9650));border-radius:16px;padding:18px;color:var(--tone-white)}
aside progress{display:block;width:100%;margin-top:10px;accent-color:var(--tone-ffcc65)}
main .course.card{border-radius:8px;padding:18px;border-left:5px solid var(--tone-ff6739)}main .course small{display:block;margin:7px 0;color:var(--tone-526475)}
main .course:nth-of-type(even){border-color:var(--tone-367fea)}

</style>
