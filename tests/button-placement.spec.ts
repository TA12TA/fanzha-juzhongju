import { mount } from '@vue/test-utils'
import { afterEach, beforeEach, expect, it, vi } from 'vitest'
import Phone from '@/app/PhoneShell.vue'
import { playableLevels } from '@/data/levels'
import { useSettings } from '@/app/settings'
import { device } from '@/app/device'
import { nextTick } from 'vue'

beforeEach(() => {
  localStorage.clear()
  vi.useFakeTimers()
  vi.spyOn(HTMLMediaElement.prototype,'play').mockResolvedValue()
  Object.assign(device,{airplane:false,wifi:true,data:true})
  useSettings().reset()
})
afterEach(() => { vi.clearAllTimers(); vi.useRealTimers(); vi.restoreAllMocks() })

async function open() {
  const w=mount(Phone,{props:{level:playableLevels()[0]!,theme:'day'},attachTo:document.body})
  await w.get('.lock__surface').trigger('click')
  return w
}
it('桌面只有手机入口，控制中心齿轮进设置，设置不放媒体控制',async()=>{
  const w=await open()
  try{
    expect(w.find('.home__restart,.home .resume,.app__glyph--notifications').exists()).toBe(false)
    expect(w.findAll('.dock .app')).toHaveLength(4)
    await w.get('.statusbar__right').trigger('click')
    expect(w.find('.center .media').exists()).toBe(true)
    await w.get('.open-settings').trigger('click')
    expect(w.find('.center,.settings .media').exists()).toBe(false)
    expect(w.get('.settings').text()).toContain('重新开始本局')
  }finally{w.unmount()}
})
it('朋友圈点赞跨页面保留，群聊只显示群，微信根页不放付款操作',async()=>{
  const w=await open()
  try{
    await w.get('.app__glyph--chat').trigger('click')
    expect(w.find('.cash,.family-gift').exists()).toBe(false)
    await w.get('.wx-tabs button:nth-child(2)').trigger('click')
    await w.get('.recipient').trigger('click')
    expect(w.get('.session').text()).toContain('班级通知群')
    expect(w.find('.session[aria-label*=妈妈]').exists()).toBe(false)
    await w.get('.appbar__back').trigger('click')
    await w.get('.wx-tabs button:nth-child(3)').trigger('click')
    await w.get('.cash button').trigger('click')
    await w.get('.wx-moments button').trigger('click')
    await w.get('.appbar__back').trigger('click')
    await w.get('.cash button').trigger('click')
    expect(w.get('.wx-moments button').attributes('aria-pressed')).toBe('true')
  }finally{w.unmount()}
})
it('购物车可移除，支付取消保留商品，成功才清除并扣款',async()=>{
  const w=await open()
  try{
    await w.get('.app__glyph--shop').trigger('click')
    const add=async()=>{
      await w.get('.product').trigger('click')
      await w.get('.cart-add').trigger('click')
      await w.get('.detail__back').trigger('click')
      await w.get('.shop__tabs button:last-child').trigger('click')
    }
    await add()
    await w.get('.cart article button:nth-child(2)').trigger('click')
    expect(w.get('.cart').text()).toContain('还是空的')
    await w.get('.shop__tabs button').trigger('click')
    await add()
    await w.get('.cart-buy').trigger('click')
    await w.get('.pay .btn--secondary').trigger('click')
    expect(w.find('.cart-buy').exists()).toBe(true)
    await w.get('.cart-buy').trigger('click')
    await w.get('.pay .btn--primary').trigger('click')
    await nextTick()
    expect(w.get('[data-billing]').text()).toContain('601')
    expect(w.get('.cart').text()).toContain('还是空的')
  }finally{w.unmount()}
})
it('短信新建选收件人，电话从联系人进详情再逐层退回拨号盘',async()=>{
  const w=await open()
  try{
    await w.get('.app__glyph--sms').trigger('click')
    await w.get('.sms-new').trigger('click')
    await w.get('.sms .recipient').trigger('click')
    expect(w.find('.sms__thread .composer__input').exists()).toBe(true)
    await w.get('.nav [aria-label=回到桌面]').trigger('click')
    await w.get('.app__glyph--phone').trigger('click')
    await w.get('.number-tabs button:last-child').trigger('click')
    await w.get('.recent').trigger('click')
    expect(w.get('.phone__body').text()).toContain('拨打电话')
    await w.get('.phone .appbar__back').trigger('click')
    expect(w.find('.dial').exists()).toBe(false)
    await w.get('.phone .appbar__back').trigger('click')
    expect(w.find('.dial').exists()).toBe(true)
  }finally{w.unmount()}
})

it('锁屏不透露剧情，相机键直达取景而不发起授权',async()=>{
  const w=mount(Phone,{props:{level:playableLevels()[0]!,theme:'day'},attachTo:document.body})
  try {
    expect(w.get('.lock').text()).not.toMatch(/第一关|反诈局中局|刷单返利/)
    await w.get('.camera-key').trigger('click')
    // Unlock mounts Home, then the second page, then the teleported viewfinder.
    for(let tick=0;tick<5;tick++) await nextTick()
    expect(document.querySelector('.camera-mode')?.textContent).toContain('本地取景')
    expect(w.find('.lock,.incoming,.banner').exists()).toBe(false)
  }finally{w.unmount()}
})
it('桌面服务快捷方式和支付宝服务使用同一账本，取消不扣款',async()=>{
  const w=await open()
  try {
    await w.get('.apps .shortcut').trigger('click')
    expect(w.get('.booking').text()).toContain('美团')
    await w.get('.nav [aria-label=回到桌面]').trigger('click')
    expect(w.find('.folder-btn').exists()).toBe(true)
    await w.get('.app__glyph--wallet').trigger('click')
    await w.get('.pay-services button').trigger('click')
    expect(w.get('.pay').text()).toContain('话费')
    await w.get('.pay .btn--secondary').trigger('click')
    expect(w.get('.balance__amount').text()).toContain('800')
  }finally{w.unmount()}
})
it('微信顶栏选择联系人，表情写入草稿但不自动发送',async()=>{
  const w=await open()
  try {
    await w.get('.app__glyph--chat').trigger('click')
    await w.get('.wx-head button:last-child').trigger('click')
    expect(w.get('.wx-tabs [aria-current]').text()).toContain('通讯录')
    await w.get('.session').trigger('click')
    await w.get('.face-key').trigger('click')
    const previous=w.findAll('.msg').length
    await w.get('.wx-face button').trigger('click')
    expect((w.get('.composer input').element as HTMLInputElement).value).toBe('🙂')
    expect(w.findAll('.msg')).toHaveLength(previous)
    expect(w.get('.send-key').attributes('disabled')).toBeUndefined()
  }finally{w.unmount()}
})

it('淘宝十入口、加价规格与数量跟随购物车进入账本',async()=>{
 const w=await open()
 try{
  await w.get('.app__glyph--shop').trigger('click')
  expect(w.findAll('.shop-quick button')).toHaveLength(10)
  await w.get('.shop-quick button').trigger('click')
  await w.get('.variants div:nth-child(1) button:last-child').trigger('click')
  await w.get('.variants div:nth-child(2) button:last-child').trigger('click')
  await w.get('[aria-label="增加数量"]').trigger('click')
  expect(w.get('.detail__price').text()).toContain('418')
  await w.get('.cart-add').trigger('click')
  await w.get('.detail__back').trigger('click')
  await w.get('.shop__tabs button:last-child').trigger('click')
  expect(w.get('.cart').text()).toContain('雾蓝色 · 43 码 × 2')
  await w.get('.cart-buy').trigger('click')
  expect(w.get('.pay').text()).toContain('418')
  await w.get('.pay .btn--primary').trigger('click')
  await nextTick()
  expect(w.find('.cart-buy').exists()).toBe(false)
  expect(w.get('[data-billing]').text()).toContain('可用余额 ¥382')
  expect(w.get('.cart').text()).toContain('还是空的')
 }finally{w.unmount()}
})
it('按住松开发送语音，向上拖动取消，不读取麦克风',async()=>{
 const w=await open()
 try{
  await w.get('.app__glyph--chat').trigger('click')
  await w.get('.session').trigger('click')
  await w.get('.voice-key').trigger('click')
  const key=w.get('.hold-key')
  key.element.dispatchEvent(new MouseEvent('pointerdown',{clientY:400,bubbles:true}))
  await nextTick()
  key.element.dispatchEvent(new MouseEvent('pointermove',{clientY:250,bubbles:true}))
  await nextTick()
  expect(w.get('.holding').text()).toContain('取消')
  await key.trigger('pointerup')
  expect(w.find('.voice-bubble').exists()).toBe(false)
  key.element.dispatchEvent(new MouseEvent('pointerdown',{clientY:400,bubbles:true}))
  await nextTick()
  vi.advanceTimersByTime(2050)
  await key.trigger('pointerup')
  await nextTick()
  expect(w.get('.voice-bubble').text()).toContain('2″')
 }finally{w.unmount()}
})
