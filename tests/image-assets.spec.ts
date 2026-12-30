import { expect, it } from 'vitest'
import { mount } from '@vue/test-utils'
import { iconFile, portrait } from '@/data/icons'
import { directory } from '@/data/directory'
import { services } from '@/data/services'
import AppIcon, {type IconId} from '@/components/AppIcon.vue'
import ChatAvatar from '@/components/ChatAvatar.vue'
import { existsSync } from 'node:fs'

it('应用、服务、文件夹和控制中心使用本地位图', () => {
  const ids: IconId[] = ['chat','wallet','manual','settings','photos','music','video','shop','phone','sms','levels','notifications']
  for (const id of ids) {
    const w=mount(AppIcon,{props:{id}})
    expect(w.get('img').attributes('src')).toEqual(iconFile(id))
    expect(w.find('svg').exists()).toBe(false)
    w.unmount()
  }
  const keys = [...ids,...Object.keys(directory),...services.map(x=>x.title),'directory','时钟','日历','应用商店','相机','计算器','备忘录',...Array.from({length:12},(_,i)=>'control'+i)]
  for(const key of keys)expect(existsSync(key==='manual'?'src/assets/antifraud-logo.png':'public/icons/'+key+'.webp'),key).toBe(true)
})
it('联系人和群聊不显示首字，跨页引用同一张图片',()=>{
  for(const name of ['我','妈妈','辅导员','班级通知群','群成员 A','群成员 B','自称“学姐”的林某']){
    const w=mount(ChatAvatar,{props:{name}})
    expect(w.text()).toBe('')
    expect(w.get('img').attributes('src')).toEqual(portrait(name))
    expect(w.get('img').attributes('loading')).toBe('lazy')
    w.unmount()
  }
  expect(portrait('青屏市公安局？')).toEqual(portrait('青屏市公安局·陈警官'))
  expect(portrait('班级通知群',true)).not.toBe(portrait('兼职群',true))
  expect(portrait('支付宝')).toEqual(iconFile('wallet'))
  expect(portrait('https://invalid.example')).toMatch(/icons\/face\d+\.webp$/)
})

it('反诈入口、通知和服务身份沿用原版 PNG', async()=>{
  const {noticeIcon}=await import('@/data/icons')
  const logo=(await import('@/assets/antifraud-logo.png')).default
  expect(iconFile('manual')).toBe(logo)
  expect(portrait('96110')).toBe(logo)
  expect(noticeIcon('antifraud','提示')).toBe(logo)
  expect(noticeIcon('message','电话')).toBe(iconFile('phone'))
  expect(noticeIcon('message','时钟')).toBe(iconFile('时钟'))
  expect(noticeIcon('message','支付宝','sms')).toBe(iconFile('sms'))
  expect(noticeIcon('message','支付宝','order')).toBe(iconFile('wallet'))
})
