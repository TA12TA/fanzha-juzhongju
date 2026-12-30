import {installNative} from './app/native'
import {installFeedback,primeNavigation} from './app/sound'
import {installDialogs} from './app/dialogs'
import { createApp } from 'vue'
import App from './App.vue'
import { setRandomSeed } from './app/random'
import './styles/tokens.css'
import './styles/palette.css'
import './styles/base.css'
import './styles/wallpaper.css'
import './styles/system.css'
import './styles/mobile.css'

/*
 * 用时间戳播种：班级通知群里的反诈通知每次打开都不一样。
 * 测试不走 `main.ts`，拿到的是固定默认种子 —— 断言不会随机变红。
 * 放在挂载之前，保证关卡数据第一次被读取时就已经播好种。
 */
setRandomSeed(Date.now())

createApp(App).mount('#app')

const root = document.getElementById('app')!
const disposeNative=installNative()
const stopDialogs = installDialogs(root)
const stopFeedback = installFeedback(root)
root.addEventListener('pointerdown',primeNavigation,{once:true,capture:true})
if (import.meta.hot) import.meta.hot.dispose(()=>{root.removeEventListener('pointerdown',primeNavigation,true);disposeNative();stopFeedback();stopDialogs()})
