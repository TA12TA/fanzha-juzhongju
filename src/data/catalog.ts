// 单关共享的本地货架。金额以元计，库存以件计。
export const goods = {
  'casual-shoes': ['轻步运动旗舰店','米白 · 42 码',199,3,'4.8 · 前掌宽，通勤不磨脚'],
  'quiet-headphones': ['声岛数码','石墨黑 · 蓝牙 5.3',129,5,'4.7 · 自习室隔音好'],
  'travel-cup': ['木棉家居','燕麦白 · 450 mL',69,9,'4.9 · 放包里不漏水'],
  'light-backpack': ['远野箱包','雾蓝 · 18 L',159,4,'4.6 · 电脑夹层有缓冲'],
  'desk-lamp': ['清光照明','暖白 · 三档调光',89,6,'4.8 · 夹在床头很稳'],
  'sport-bottle': ['森氧户外','透明灰 · 700 mL',39,12,'4.9 · 单手就能开盖'],
} as const
export const meals = [
  [['去骨鸡腿 · 450g',18,8,'酱汁浓'],['慢炖牛腩 · 500g',26,5,'肉很软'],['现煮 · 大碗',12,12,'汤底鲜']],
  [['鲜榨 · 500mL',13,9,'酸甜清爽'],['半糖 · 650mL',16,7,'茶香足'],['少冰 · 450mL',12,4,'桂花味自然']],
  [['黄油可颂两只',19,6,'酥皮新鲜'],['全麦双层',23,3,'牛肉厚实'],['低糖 · 110g',11,11,'嚼劲好']],
] as const
export const inventory = new Map<string, readonly [number, number]>()
for (const [id,[,,price,count]] of Object.entries(goods)) inventory.set(id,[price,count])
meals.forEach((menu,i)=>menu.forEach(([,price,count],j)=>inventory.set('meal-'+i+'-'+j,[price,count])))

export interface PackageOption {
  sku: string
  provider: string
  title: string
  amount: number
  listed: boolean
}
const menus: Record<string, [string, number, number, boolean?][]> = {
  话费: [['本机充值',50,8],['小额快充',20,10],['月初充值',100,4],['假日充值',200,2,false]],
  生活缴费: [['宿舍水电',30,6],['宿舍电费',60,4],['热水账户',15,12]],
  校园卡: [['食堂账户充值',100,5],['校园餐费',25,12],['校园餐费',150,2]],
  公交卡: [['交通账户充值',20,10],['市内通勤',40,5],['城际交通',80,4]],
  电影票: [['校园影院 · 19:30 · 6排8座',35,1],['午场 · 13:40 · 3排5座',22,1],['巨幕厅 · 20:10 · 7排2座',49,1],['早场 · 09:00',16,0]],
  公益: [['爱心助学捐款',10,20],['乡村图书角',5,24],['校园急救包',30,6]],
  会员: [['视频月卡',25,4],['视频季卡',65,2],['视频年卡',198,1]],
}
export const packageStock = new Map<string, readonly [number, number]>()
export const packages = new Map<string,PackageOption>()
for (const [provider,items] of Object.entries(menus)) {
  for (const [title,amount,count,listed=true] of items) {
    const sku = provider+'-'+amount
    packages.set(sku,{sku,provider,title:provider+' · '+title,amount,listed})
    packageStock.set(sku,[amount,count])
  }
}
export function optionsFor(provider?:string) {
  return [...packages.values()].filter(x=>x.provider===provider && x.listed)
}
