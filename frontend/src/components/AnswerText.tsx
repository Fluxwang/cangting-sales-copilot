import type { ReactNode } from 'react'
import type { SourceRef } from '../types/api'
import { SourceChips } from './overlay'

const ID = String.raw`(?:wx|memo|card|rec\d+)-[\w-]+`
/** 正文里的 **加粗** 和 [wx-1349]，后者也可能写成【】或一个括号里放多个编号 */
const TOKEN = new RegExp(String.raw`(\*\*[^*\n]+\*\*|[\[【]\s*${ID}(?:\s*[,，、;；]\s*${ID})*\s*[\]】])`)

/** 把回答里的原话编号换成原位置上的可点击出处；正文没引用到的出处列在末尾 */
export function AnswerText({ text, sources }: { text: string; sources: SourceRef[] }) {
  const byId = new Map(sources.map((s) => [s.id, s]))
  const cited = new Set<string>()

  const render = (value: string): ReactNode[] => value.split(TOKEN).map((part, index) => {
    if (index % 2 === 0) return part
    if (part.startsWith('**')) return <strong key={index}>{render(part.slice(2, -2))}</strong>
    // 资料里不存在的编号直接去掉，不把内部编号露给用户
    const found = (part.match(new RegExp(ID, 'g')) ?? []).flatMap((id) => byId.get(id) ?? [])
    found.forEach((s) => cited.add(s.id))
    return found.length === 0 ? null : (
      <span key={index} className="mx-0.5 inline-flex flex-wrap gap-1 align-baseline">
        <SourceChips sources={found} />
      </span>
    )
  })

  const body = render(text)
  const rest = sources.filter((s) => !cited.has(s.id))

  return (
    <>
      <p className="whitespace-pre-wrap [overflow-wrap:anywhere]">{body}</p>
      {rest.length > 0 && (
        <div className="mt-2 flex flex-wrap gap-1.5">
          <SourceChips sources={rest} />
        </div>
      )}
    </>
  )
}
