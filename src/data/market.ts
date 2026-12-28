export const booking = {
  美团: {
    accent: '#ffcc27',
    heading: '附近好店',
    icon: '外卖',
    locations: ['宿舍楼下', '图书馆东门', '教学楼南门'],
    products: [
      {
        name: '小满厨房',
        hint: '4.9 分 · 22 分钟',
        options: ['照烧鸡腿饭', '番茄牛腩饭', '香菇素面'],
        prices: [18, 26, 12],
      },
      {
        name: '青柠茶社',
        hint: '4.8 分 · 16 分钟',
        options: ['手打柠檬茶', '茉莉奶绿', '桂花乌龙'],
        prices: [13, 16, 12],
      },
      {
        name: '麦田烘焙',
        hint: '4.7 分 · 30 分钟',
        options: ['可颂套餐', '牛肉三明治', '海盐贝果'],
        prices: [19, 23, 11],
      },
    ],
  },
  滴滴出行: {
    accent: '#ff872c',
    heading: '你要去哪儿？',
    icon: '打车',
    locations: ['学校南门', '火车站', '市中心', '机场'],
    products: [
      { id: 'express', stock: [6, 2], name: '特惠快车', hint: '约 6 分钟接驾', options: ['普通', '优先叫车'], prices: [16, 19] },
      { id: 'premium', stock: [4, 1], name: '舒适专车', hint: '约 3 分钟接驾', options: ['五座', '七座'], prices: [29, 49] },
      { id: 'green', stock: [5, 3], name: '新能源快车', hint: '约 5 分钟接驾', options: ['标准续航', '长续航'], prices: [21, 28] },
    ],
  },
  铁路12306: {
    accent: '#1975dc',
    heading: '车票预订',
    icon: '火车票',
    locations: ['北京南', '天津', '济南西', '南京南'],
    products: [
      {
        name: 'G101',
        departure: '08:10', hint: '08:10 发车',
        options: ['二等座', '一等座', '商务座'],
        prices: [55, 91, 174],
      },
      {
        name: 'G125',
        departure: '12:40', hint: '12:40 发车',
        options: ['二等座', '一等座', '商务座'],
        prices: [59, 98, 185],
      },
      {
        name: 'G189',
        departure: '17:35', hint: '17:35 发车',
        options: ['二等座', '一等座', '商务座'],
        prices: [62, 102, 198],
      },
    ],
  },
}
export type BookingId = keyof typeof booking
export const stages: Record<string, [number, string][]> = {
  美团: [
    [0, '商家备餐'],
    [600, '骑手配送中'],
    [2100, '已送达'],
  ],
  滴滴出行: [
    [0, '正在叫车'],
    [60, '司机已接单'],
    [360, '行程中'],
    [1800, '已到达'],
  ],
  铁路12306: [
    [0, '出票中'],
    [10, '已出票'],
  ],
  淘宝: [
    [0, '待发货'],
    [3600, '运输中'],
    [172800, '已送达'],
  ],
  电影票: [
    [0, '出票中'],
    [10, '已出票'],
  ],
}

export const fleet = new Map(booking.滴滴出行.products.flatMap(car =>
  car.options.map((_, i) => [car.id + '-' + i, { price: car.prices[i]!, capacity: car.stock[i]! }] as const)
))
