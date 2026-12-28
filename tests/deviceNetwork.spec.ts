import {afterEach,expect,it} from 'vitest'
import {device,networkError,online,toggle} from '@/app/device'
const original={...device}
afterEach(()=>{Object.assign(device,original)})
for(const wifi of [true,false])for(const data of [true,false]){
 it('飞行前后恢复 Wi-Fi '+wifi+' 移动数据 '+data,()=>{
  Object.assign(device,{wifi,data,airplane:false})
  toggle('airplane')
  expect([device.wifi,device.data,online.value]).toEqual([false,false,false])
  for(const app of ['chat','shop','wallet','payment','booking','phone','sms'])
   expect(networkError(app)).toBeTruthy()
  expect(networkError('directory','浏览器')).toBeTruthy()
  for(const app of ['home','settings','photos','music'])expect(networkError(app)).toBe('')
  expect(networkError('directory','文件')).toBe('')
  toggle('airplane')
  expect([device.wifi,device.data,online.value]).toEqual([wifi,data,wifi||data])
  expect(networkError('phone')).toBe('')
  expect(networkError('sms')).toBe('')
  expect(!networkError('payment')).toBe(wifi||data)
 })
}
import {nextAlarm} from '@/app/clock'
it('北京时间跨日闹钟与宿主时区无关',()=>{
 const now=Date.parse('2026-12-28T23:59:00+08:00')
 expect(nextAlarm('00:01',now)).toBe(now+120000)
 expect(nextAlarm('23:59',now)).toBe(now+86400000)
 expect(nextAlarm('25:00',now)).toBeUndefined()
})

it('五种有效网络状态与七个独立设备开关的全部组合互不干扰',()=>{
  const flags=['bluetooth','quiet','charging','torch','location','largeText','ocean'] as const
  const views=['chat','shop','wallet','payment','booking','directory','phone','sms','home','settings','music','photos']
  let cases=0
  for(let mask=0;mask<128;mask++){
    flags.forEach((key,i)=>{device[key]=!!(mask & (1<<i))})
    for(let mode=0;mode<5;mode++){
      device.airplane=mode===4
      device.wifi=!!(mode&1)
      device.data=!!(mode&2)
      for(const view of views){
        const expected = ['phone','sms'].includes(view) ? mode===4 :
          ['chat','shop','wallet','payment','booking','directory'].includes(view) && (mode===0||mode===4)
        expect(!!networkError(view,'浏览器'),mask+'/'+mode+'/'+view).toBe(expected)
        cases++
      }
    }
  }
  expect(cases).toBe(7680)
})
