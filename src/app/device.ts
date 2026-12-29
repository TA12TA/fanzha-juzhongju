import { computed, reactive, watch, onUnmounted, ref } from 'vue'
import { safeStorage } from '@/game/storage'
const key = 'fj:device:1'
const store = safeStorage()
export const device = reactive({
  keepScreen:false, vibrate: true, flash: false,
  airplane: false,
  restoreWifi: true,
  restoreData: true,
  torch: false,
  location: true,
  largeText: false,
  ocean: false,
  wifi: true,
  data: true,
  bluetooth: false,
  quiet: false,
  charging: false,
  brightness: 100,
  volume: 80,
  battery: 78,
  updated: Date.now(),
})
try {
  const saved = JSON.parse(store?.getItem(key) ?? 'null')
  for (const [k, v] of Object.entries(device)) {
    if (
      typeof saved?.[k] === typeof v &&
      (typeof v === 'boolean' ||
        (Number.isFinite(saved[k]) && saved[k] >= 0 && (k === 'updated' || saved[k] <= 100)))
    )
      Object.assign(device, { [k]: saved[k] })
  }
} catch {
  /* 使用默认设备状态 */
}
watch(device, () => {
  try {
    store?.setItem(key, JSON.stringify(device))
  } catch {
    /* 私密浏览 */
  }
})
export const switches = {
  wifi: 'Wi-Fi',
  data: '移动数据',
  airplane: '飞行模式',
  bluetooth: '蓝牙',
  quiet: '勿扰',
  charging: '充电',
  torch: '手电筒',
  location: '定位',
  largeText: '大字体',
  ocean: '海洋壁纸',
}
export function toggle(key: keyof typeof switches) {
  if (key === 'charging' || key === 'torch') updateBattery(Date.now())
  if (key === 'airplane') {
    if (device.airplane) {
      device.wifi = device.restoreWifi
      device.data = device.restoreData
    } else {
      device.restoreWifi = device.wifi
      device.restoreData = device.data
      device.wifi = device.data = false
    }
    device.airplane = !device.airplane
    return
  }
  device[key] = !device[key]
  if ((key === 'wifi' || key === 'data') && device[key]) device.airplane = false
}
function updateBattery(now:number) {
  const elapsed = Math.max(0, now-device.updated)
  const interval = device.charging ? 30000 : device.torch ? -60000 : -180000
  device.battery = Math.min(100, Math.max(0,device.battery + elapsed/interval))
  device.updated = now
}
export function useDeviceClock() {
  const now = ref(Date.now())
  function tick() {
    now.value = Date.now()
    updateBattery(now.value)
  }
  tick()
  const id = setInterval(tick, 15000)
  onUnmounted(() => clearInterval(id))
  return now
}

export const online = computed(() => !hardware.offline && !device.airplane && (device.wifi || device.data))
export function networkError(view: string, directory?: string) {
  if (view === "phone" || view === "sms")
    return device.airplane ? '飞行模式下无法拨打电话或收发短信' : hardware.offline ? "无网络连接" : ''
  if (online.value || (view === 'directory' && (!directory || directory === '文件'))) return ''
  return ['chat','wallet','shop','booking','directory','payment'].includes(view)
    ? '无网络连接，请检查 Wi-Fi 或移动数据' : ''
}

// Device observations stay in memory and never overwrite the saved phone battery.
export const hardware = reactive({ offline:false, network:'', level:null as number|null, plugged:false })
export const battery = computed(()=>hardware.level ?? device.battery)
export const charging = computed(()=>hardware.level===null ? device.charging : hardware.plugged)
