import originalLogo from '@/assets/antifraud-logo.png'
// Local artwork. Only resolve packaged keys, never request a user-supplied URL.
export const iconFile = (key: string) =>
  key==='manual' ? originalLogo : import.meta.env.BASE_URL + 'icons/' + encodeURIComponent(key) + '.webp'

const portraits: Record<string,string> = {
  '路灯下的小周':'face9','海盐汽水':'face11','阿满的厨房':'face7','地下二层':'face15','在路上的老陈':'face13','青禾摄影':'face12',
  '我':'face14','妈妈':'face1','班长':'face3','同学':'face9','群成员 A':'face7',
  '群成员 B':'face12','室友小陈':'face15','二手书交易':'books','辅导员':'face10',
  '支付宝':'wallet','淘宝':'shop','抖音':'video','网易云音乐':'music',
  '校园卡':'校园卡','校园通知':'campus','青屏通信':'handset','青屏天气':'天气',
  '青屏影城':'电影票','青食外卖':'takeout','青屏图书馆':'books',
  '校园服务中心':'headset','辅导员办公室':'face10','快递驿站':'face6',
  '国家反诈中心':'manual','班级通知群':'face2','班级群':'face2',
  '110':'police','122':'police','96110':'manual','120':'aid','119':'fire','12345':'gov',
}
export function portrait(name:string, group=false):string {
  if (Object.prototype.hasOwnProperty.call(portraits,name)) return iconFile(portraits[name]!)
  if (group) return iconFile('face8')
  if (/林某|学姐/.test(name)) return iconFile('face0')
  if (/派单|群主/.test(name)) return iconFile('face3')
  if (/陈警官|公安局|陌生|未知号码/.test(name)) return iconFile('face5')
  if (/客服|售后|10086|10010|10000/.test(name)) return iconFile('face4')
  if (/急救/.test(name)) return iconFile('aid')
  if (/消防|火警/.test(name)) return iconFile('fire')
  if (/交警|报警|公安/.test(name)) return iconFile('police')
  if (/政务/.test(name)) return iconFile('gov')
  if (/反诈/.test(name)) return iconFile('manual')
  if (/^\+?[\d -]+$/.test(name)) return iconFile('handset')
  const ids = [11,13,15,9,7,12]
  const index = Array.from(name).reduce((n,c)=>(n*31+c.charCodeAt(0))%ids.length,0)
  return iconFile('face'+ids[index])
}

/** Banners and notification history must always identify the same source. */
export function noticeIcon(kind:string,title:string,target?:string) {
  if(kind==='antifraud'||title.includes('国家反诈中心'))return iconFile('manual')
  if(target==='clock'||title==='时钟')return iconFile('时钟')
  if(target==='phone'||title==='电话')return iconFile('phone')
  if(target==='sms'||title.includes('短信'))return iconFile('sms')
  if(target==='order'||title.includes('支付宝'))return iconFile('wallet')
  return iconFile('chat')
}
