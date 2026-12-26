import { useEffect, useState, type Ref } from 'react'
import { AnswerStep } from './AnswerSteps'
import { cx } from './ui'

const SLOW_AFTER_SECONDS = 15

/**
 * 等待回答时显示：先把问题放进对话，再显示正在进行的步骤。
 * 这里只写真实发生的事：后端每次把全部资料交给模型，没有单独的检索，所以只有一步。
 */
export function PendingReply({ question, assistantClass = 'bg-soft', scrollTargetRef }: {
  question: string
  assistantClass?: string
  scrollTargetRef: Ref<HTMLDivElement>
}) {
  const [seconds, setSeconds] = useState(0)

  useEffect(() => {
    const start = Date.now()
    const timer = window.setInterval(() => setSeconds(Math.floor((Date.now() - start) / 1000)), 1000)
    return () => window.clearInterval(timer)
  }, [])

  return (
    <>
      <div className="animate-message-in ml-auto max-w-[290px] origin-bottom-right rounded-[10px] bg-brand-soft p-3">
        <p className="whitespace-pre-wrap [overflow-wrap:anywhere]">{question}</p>
      </div>
      <div ref={scrollTargetRef} role="status" className={cx('animate-message-in origin-bottom-left rounded-[10px] p-3', assistantClass)}>
        <ol>
          <AnswerStep state="running">
            <span className="animate-thinking-pulse">正在查阅资料并思考…</span>
            {/* 秒数不进读屏，避免每秒播报一次 */}
            <span aria-hidden="true" className="tabular-nums"> {seconds} 秒</span>
          </AnswerStep>
        </ol>
        {seconds >= SLOW_AFTER_SECONDS && <p className="animate-fade-in mt-2 text-[11px]/4 text-mute">比平时久一些，仍在等模型回复。</p>}
      </div>
    </>
  )
}
