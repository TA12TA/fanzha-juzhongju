<script setup lang="ts">
import { portrait } from "@/data/icons"
import { ref, computed } from 'vue'
import { useApp } from './context'
const { messages, send, values, toggle } = useApp()
const users = [
  ['室友小陈', '周末去图书馆吗？', '好友'],
  ['班级群', '有人在群里冒充老师，大家注意核实。', '群聊'],
] as const
const thread = ref(''),
  profile = ref(false),
  q = ref(''),
  draft = ref(''),
  contacts = ref(false)
const rows = computed(() =>
  users
    .map((u, i) => ({ u, id: String(i) }))
    .filter(({ u,id }) => u[0].includes(q.value)||u[1].includes(q.value)||messages(id).some(m=>m.text.includes(q.value)))
    .sort((a, b) => Number(values('pin').includes(b.id)) - Number(values('pin').includes(a.id))),
)
const friend = computed(() => users[+thread.value]!)
function back() {
  if (profile.value) {
    profile.value = false
    return true
  }
  if (!thread.value) return false
  thread.value = ''
  draft.value = ''
  return true
}
defineExpose({ back })
</script>
<template>
  <main v-if="!thread">
    <input v-model="q" type="search" placeholder="搜索好友、群聊和聊天记录" />
    <h3>{{ contacts ? '我的联系人' : '消息' }}</h3>
    <p v-if="!rows.length">暂无联系人</p>
    <button
      v-for="{ u, id } in rows"
      :key="id"
      class="card person" :class="{pinned:values('pin').includes(id)}"
      @click="thread = id; profile = contacts"
    >
      <span><img decoding="async" loading="lazy" class="identity-picture" :src="portrait(u[0])" alt="" /></span
      ><b>{{ u[0] }}</b> {{ values('pin').includes(id) ? '· 置顶' : ''
      }}<small>{{ contacts ? u[2] : (messages(id).slice(-1)[0]?.text ?? u[1]) }}</small>
    </button>
  </main>
  <main v-else-if="profile">
    <img decoding="async" loading="lazy" class="profile-portrait" :src="portrait(friend[0])" alt=""/><h2>{{ friend[0] }}</h2>
    <small>{{ friend[2] }}</small
    ><button
      class="card"
      :aria-pressed="values('pin').includes(thread)"
      @click="toggle('pin', thread)"
    >
      置顶聊天　{{ values('pin').includes(thread) ? '已开启' : '已关闭' }}</button
    ><button class="primary" @click="profile = false">发消息</button>
  </main>
  <template v-else>
    <nav>
      <button @click="profile = true">{{ friend[0] }}　›</button>
    </nav>
    <main class="conversation">
      <p>{{ friend[1] }}</p>
      <p v-for="(m, i) in messages(thread)" :key="i">{{ m.text }}</p>
    </main>
    <form
      @submit.prevent="send(thread, draft); draft = ''"
    >
      <input v-model="draft" maxlength="200" placeholder="输入消息" /><button
        class="primary"
        :disabled="!draft.trim()"
      >
        发送
      </button>
    </form>
  </template>
  <nav v-if="!thread">
    <button :disabled="!contacts" @click="contacts = false">消息</button
    ><button :disabled="contacts" @click="contacts = true">联系人</button>
  </nav>
</template>
<style scoped>
.person span {
  float: left;
  display: grid;
  place-items: center;
  margin-right: 12px;
  width: 46px;
  height: 46px;
  border-radius: 50%;
  background: var(--tone-1166b9);
  color: var(--tone-white);
}
.person:nth-child(even) span {
  background: var(--tone-e19e3f);
}
.conversation p {
  max-width: 80%;
  width: fit-content;
  background: var(--tone-139aff);
  color: var(--tone-white);
  border-radius: 16px;
  padding: 10px 16px;
  margin: 12px 0 12px auto;
}
.conversation p:first-child {
  margin-left: 0;
  background: var(--c-surface);
  color: inherit;
}
</style>

<style scoped>

main .person.card{border-bottom:1px solid var(--c-line);border-radius:0;margin:0;padding:15px 9px}main .person.pinned{background:var(--tone-3499ff14)}main .person:nth-of-type(even) span{background:linear-gradient(145deg,var(--tone-ffc161),var(--tone-ee7942))}
main .person small{white-space:nowrap;overflow:hidden;text-overflow:ellipsis}main h3{color:var(--tone-536476);font-size:13px}

</style>
