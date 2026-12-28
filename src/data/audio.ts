export const clips = {
  campus: {
    file: 'campus.mp3',
    caption: '你好，这里是校园服务中心。学校不会通过陌生链接收取学费。',
  },
  shop: { file: 'shop.mp3', caption: '你好，售后进度请在订单页面查看。退款不需要验证码。' },
  parcel: { file: 'parcel.mp3', caption: '你好，这里是快递驿站。包裹已经到了，记得带取件码。' },
  invalid: { file: 'invalid.mp3', caption: '您好，您拨打的号码是空号，请核对后再拨。' },
  unanswered: { file: 'unanswered.mp3', caption: '您好，您拨打的电话暂时无人接听，请稍后再拨。' },
  dial: { file: 'dial.wav', caption: '正在呼叫' },
  help: {
    file: 'help.mp3',
    caption: '反诈提醒。公检法不会要求转账。请立即挂断可疑电话，保护好验证码。',
  },
  screen: { file: 'screen.mp3', caption: '反诈演练，以下为骗子话术。你只需要把卡里的钱转到安全账户，核查资金来源合法后原路退回。这是证明你清白的流程。不要挂断，也不要拖延。你不配合的话，我们只能按程序处理。' },
  pressure: { file: 'pressure.mp3', caption: '反诈演练，以下为骗子话术。系统显示你还有涉案资金没有说明清楚，需要再交 300 元保证金办理取保候审，否则我们会上门。这是最后一步。处理完保证金，案件就能结案，前面的钱也会一起退。' },
  caller: { file: 'caller.mp3', caption: '反诈骗安全教育。下面模拟诈骗电话。你好，我是市公安局刑侦支队的陈明。你名下的一张银行卡涉嫌一起洗钱案件，需要你配合调查。不要告诉任何人，包括家人。这件事必须保密。请你现在打开屏幕共享，我来指导你操作。' },
  mom: { file: 'mom.mp3', caption: '喂，孩子，最近怎么样？陌生人让你转钱，记得先打电话问我。' },
  ring: { file: 'ring.wav', caption: '来电' },
  back: { file: 'back.wav', caption: '正在呼叫' },
  busy: { file: 'busy.wav', caption: '对方忙线中' },
  end: { file: 'end.wav', caption: '通话结束' },
}
export const audioURL = (file: string) => import.meta.env.BASE_URL + 'audio/' + file
export const keyFile = (digit: string) => 'key' + '123456789*0#'.indexOf(digit) + '.wav'
export const effects = {
  tap: 'tap',
  return: 'return',
  delete: 'delete',
  type: 'type',
  sms: 'sms',
  toggle: 'toggle',
  send: 'send',
  receive: 'receive',
  alert: 'alert',
  confirm: 'confirm',
  cancel: 'cancel',
  unlock: 'unlock',
  refund: 'refund',
  gift: 'gift',
  failure: 'failure',
  shutter: 'shutter',
  alarm: 'alarm',
  timer: 'timer',
  charge: 'charge',
  lock: 'lock',
}

export const contacts: Partial<Record<string, keyof typeof clips>> = {
  '110': 'help',
  '96110': 'help',
  '661': 'mom',
  '6600': 'campus',
  '6688': 'shop',
  '6622': 'parcel',
  '000': 'busy',
}
