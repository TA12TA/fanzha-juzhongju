import type {OrderInfo} from '@/game/orders'
export interface Offer extends OrderInfo {
  title: string
  amount: number
}
export const services = [
  {
    title: '美团',
    detail: '校园餐厅 · 鸡腿饭',
    amount: 18,
    color: '#ffd127',
    path: 'M4 14a8 8 0 0116 0H4M2 17h20M12 4V2',
  },
  {
    title: '铁路12306',
    detail: '北京南 → 天津 · 二等座',
    amount: 55,
    color: '#db383b',
    path: 'M5 5Q5 2 12 2T19 5V17H5ZM5 11H19M8 17L4 22M16 17L20 22M9 14h.1M15 14h.1',
  },
  {
    title: '滴滴出行',
    detail: '学校南门 → 火车站',
    amount: 24,
    color: '#ff8524',
    path: 'M3 6H21V12A9 8 0 013 12Z',
  },
  {
    title: '话费',
    detail: '本机充值',
    amount: 50,
    color: '#16a49c',
    path: 'M6 2H18V22H6ZM11 18H13',
  },
  {
    title: '生活缴费',
    detail: '宿舍水电',
    amount: 30,
    color: '#187def',
    path: 'M12 2Q-4 21 12 21T12 2Z',
  },
  {
    title: '校园卡',
    detail: '食堂账户充值',
    amount: 100,
    color: '#435ae5',
    path: 'M2 5H22V19H2ZM2 10H22M6 15H10',
  },
  {
    title: '公交卡',
    detail: '交通账户充值',
    amount: 20,
    color: '#0e9765',
    path: 'M4 4H20V18H4ZM4 12H20M7 18V21M17 18V21',
  },
  {
    title: '电影票',
    detail: '校园影院 · 19:30 · 6排8座',
    amount: 35,
    color: '#e45178',
    path: 'M2 5H22V19H2ZM7 5V19M11 9L16 12L11 15Z',
  },
  {
    title: '公益',
    detail: '爱心助学捐款',
    amount: 10,
    color: '#f15549',
    path: 'M12 21L3 12C-2 4 8 1 12 7C16 1 26 4 21 12Z',
  },
  {
    title: '会员',
    detail: '视频月卡',
    amount: 25,
    color: '#8864cf',
    path: 'M3 6L8 11L12 4L16 11L21 6L19 18H5Z',
  },
]
