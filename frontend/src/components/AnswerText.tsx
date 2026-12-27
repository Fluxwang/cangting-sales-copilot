import type { ReactNode } from 'react'
import type { SourceRef } from '../types/api'
import { useOverlay } from './overlay'
import { cx } from './ui'

const ID = String.raw`(?:wx|memo|card|product|rec\d+)-[\w-]+`
/** 正文里的 **加粗**、[图片] 和 [wx-1349]，后者也可能写成【】或一个括号里放多个编号 */
const TOKEN = new RegExp(String.raw`(\*\*[^*\n]+\*\*|[\[【]\s*(?:图片|${ID})(?:\s*[,，、;；]\s*(?:图片|${ID}))*\s*[\]】])`)
/** 行首的列点符号；捕获组是序号。点号后面不能接数字，避免把“6.8 万”当成序号 */
const BULLET = /^\s*(?:[-•*]\s+|(\d+)(?:[.．](?!\d)|[、)）])\s*)/

/** 把回答里的原话编号换成可点的小数字，列表行排成要点；正文没引用到的出处列在末尾 */
export function AnswerText({ text, sources }: { text: string; sources: SourceRef[] }) {
  const byId = new Map(sources.map((s) => [s.id, s]))
  /** 按在正文里第一次出现的顺序编号 */
  const numbers = new Map<string, number>()

  const marker = (source: SourceRef) => {
    if (!numbers.has(source.id)) numbers.set(source.id, numbers.size + 1)
    return <Marker key={source.id} source={source} number={numbers.get(source.id)!} />
  }

  const render = (value: string): ReactNode[] => value.split(TOKEN).map((part, index) => {
    if (index % 2 === 0) return part
    if (part.startsWith('**')) return <strong key={index}>{render(part.slice(2, -2))}</strong>
    // 资料里不存在的编号直接去掉，不把内部编号露给用户
    const found = (part.match(new RegExp(ID, 'g')) ?? []).flatMap((id) => byId.get(id) ?? [])
    return (
      <span key={index}>
        {part.includes('图片') && <span className="ml-0.5 rounded bg-fill px-1 text-[10px] text-sub">图片</span>}
        {found.map(marker)}
      </span>
    )
  })

  const lines = text.split('\n').filter((line) => line.trim()).map((line, index) => {
    const bullet = BULLET.exec(line)
    return (
      <p key={index} className={cx('[overflow-wrap:anywhere]', bullet && 'flex gap-1.5')}>
        {bullet && <span className="min-w-3 shrink-0 text-mute tabular-nums">{bullet[1] ? `${bullet[1]}.` : '•'}</span>}
        <span className="min-w-0">{render(bullet ? line.slice(bullet[0].length) : line)}</span>
      </p>
    )
  })
  const rest = sources.filter((s) => !numbers.has(s.id))

  return (
    <div className="space-y-1.5">
      {lines}
      {rest.length > 0 && <p className="text-mute">其他依据 {rest.map(marker)}</p>}
      {sources.length > 0 && <p className="text-[11px]/4 text-mute">点数字看原话</p>}
    </div>
  )
}

function Marker({ source, number }: { source: SourceRef; number: number }) {
  const { openSource } = useOverlay()
  const label = source.label.replace('↗ ', '')
  return (
    <button
      type="button"
      title={label}
      aria-label={`查看原话 ${number}：${label}`}
      onClick={(e) => openSource(source.id, e.currentTarget.getBoundingClientRect())}
      // after 伪元素把可点范围扩大到数字周围
      // leading-none：继承正文行高时，这套中文字体的数字会偏下约 1px
      className="relative ml-0.5 inline-flex h-4 min-w-4 items-center justify-center rounded-full bg-brand-soft px-1 align-text-top text-[10px]/none font-bold text-brand transition-[background-color,color,transform] duration-150 ease-smooth after:absolute after:-inset-x-px after:-inset-y-1.5 hover:scale-110 hover:bg-brand hover:text-on-solid active:scale-95"
    >
      {number}
    </button>
  )
}
