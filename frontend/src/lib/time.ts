const format = new Intl.DateTimeFormat('zh-CN', {
  month: 'numeric', day: 'numeric', weekday: 'short', hour: '2-digit', minute: '2-digit', hourCycle: 'h23', timeZone: 'Asia/Shanghai',
})

/** 按北京时间拆出日期各部分 */
export function timeParts(value: string) {
  const parts = Object.fromEntries(format.formatToParts(new Date(value)).map((p) => [p.type, p.value]))
  return parts as Record<'month' | 'day' | 'weekday' | 'hour' | 'minute', string>
}
