<script setup lang="ts">
import ActionImage from "@/components/ActionImage.vue"
/**
 * 底部系统导航栏（Android 三大金刚键）：返回 / 主页 / 最近任务。
 *
 * 为什么不再是「桌面/返回/反诈」：桌面程序坞里已经有「国家反诈中心」，
 * 底部再来一个等于同一个应用出现两个图标；换成真机的三大金刚键后
 * 既去掉重复，也更像一台真机。
 *
 * 三键始终可点（真机主页键不会变灰）；在桌面按主页/返回为空操作，
 * 不会把玩家带出游戏。真正的「回上一层」判定在 AppShell 里。
 *
 * 注意：`aria-label` 的措辞被自动化验证用来定位按钮
 * （`回到桌面` / `返回上一层`），改动前请同步检查测试与 verify 脚本。
 */
defineProps<{
  /** 浅色应用内使用浅色导航栏；桌面与锁屏使用深色。 */
  tone?: 'dark' | 'light'
}>()

const emit = defineEmits<{
  (e: 'home'): void
  (e: 'back'): void
  (e: 'recents'): void
}>()
</script>

<template>
  <nav class="nav" :class="`nav--${tone ?? 'dark'}`" aria-label="手机导航键">
    <button type="button" class="nav__btn" aria-label="最近任务" @click="emit('recents')">
      <ActionImage name="recent" :size="20" />
    </button>
    <button type="button" class="nav__btn" aria-label="回到桌面" @click="emit('home')">
      <ActionImage name="home" :size="20" />
    </button>
    <!-- 返回 -->
    <button type="button" class="nav__btn" aria-label="返回上一层" @click="emit('back')">
      <ActionImage name="back" :size="22" />
    </button>
  </nav>
</template>

<style scoped>
.nav {
  display: grid;
  grid-template-columns: repeat(3, 1fr);
  flex: none;
  padding-bottom: var(--safe-bottom);
  border-top: 1px solid var(--tone-transparent);
  transition: background-color var(--dur-fast) ease;
}

.nav--dark {
  background: var(--tone-48a20162);
  backdrop-filter: blur(20px);
  -webkit-backdrop-filter: blur(20px);
  border-top-color: var(--tone-07311888);
  color: var(--c-text-invert);
}

.nav--light {
  background: var(--c-surface);
  backdrop-filter: blur(20px);
  -webkit-backdrop-filter: blur(20px);
  border-top-color: var(--c-line);
  color: var(--c-text);
}

.nav__btn {
  display: flex;
  align-items: center;
  justify-content: center;
  /* 44px 以上热区，键盘可达 */
  min-height: var(--tap-min);
  border: 0;
  background: var(--tone-transparent);
  color: inherit;
}

.nav__btn:active {
  opacity: 0.6;
}

@media (prefers-reduced-motion: reduce) {
  .nav {
    transition: none;
  }
}
</style>
