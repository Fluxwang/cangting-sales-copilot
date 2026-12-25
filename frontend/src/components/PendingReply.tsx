import { useEffect, useState, type ReactNode } from 'react'
import { useMemoNote, useRecording, useWechat } from '../api/hooks'
import { Icon } from './icons'
import { cx, Spinner } from './ui'

const SLOW_AFTER_SECONDS = 15

/**
 * 等待回答时显示：先把问题放进对话，再列出正在发生的步骤。
 * 这里只写真实发生的事：后端每次把全部资料交给模型，没有分步的工具调用，所以不虚构进度。
 */
export function PendingReply({ projectId, question, assistantClass = 'bg-soft' }: {
  projectId: string
  question: string
  assistantClass?: string
}) {
  const recording = useRecording(projectId).data
  const wechat = useWechat(projectId).data
  const memo = useMemoNote(projectId).data
  const [seconds, setSeconds] = useState(0)

  useEffect(() => {
    const start = Date.now()
    const timer = window.setInterval(() => setSeconds(Math.floor((Date.now() - start) / 1000)), 1000)
    return () => window.clearInterval(timer)
  }, [])

  const materials = [
    recording && `录音转写 ${recording.segments.length} 段`,
    wechat && `微信 ${wechat.messages.length} 条`,
    memo && `便签 ${memo.items.length} 条`,
    '原项目卡',
  ].filter(Boolean).join(' · ')

  return (
    <>
      <div className="animate-message-in ml-auto max-w-[290px] origin-bottom-right rounded-[10px] bg-brand-soft p-3">
        <p className="whitespace-pre-wrap [overflow-wrap:anywhere]">{question}</p>
      </div>
      <div role="status" className={cx('animate-message-in origin-bottom-left rounded-[10px] p-3', assistantClass)}>
        <ol className="space-y-1.5">
          <Step state="done">带上本次资料：{materials}</Step>
          <Step state="running">
            <span className="animate-thinking-pulse">模型思考中</span>
            {/* 秒数不进读屏，避免每秒播报一次 */}
            <span aria-hidden="true" className="tabular-nums"> · {seconds} 秒</span>
          </Step>
          <Step state="waiting">给出回答，附上可点开的原话</Step>
        </ol>
        {seconds >= SLOW_AFTER_SECONDS && <p className="animate-fade-in mt-2 text-[11px]/4 text-mute">比平时久一些，仍在等模型回复。</p>}
      </div>
    </>
  )
}

function Step({ state, children }: { state: 'done' | 'running' | 'waiting'; children: ReactNode }) {
  return (
    <li className={cx('flex items-start gap-2', state === 'waiting' && 'text-mute', state === 'running' && 'font-bold')}>
      <span aria-hidden="true" className="flex h-[19px] w-3 shrink-0 items-center justify-center">
        {state === 'done' && <Icon name="check" className="size-3 text-success" />}
        {state === 'running' && <Spinner className="size-3 text-brand" />}
        {state === 'waiting' && <span className="size-1.5 rounded-full bg-line-strong" />}
      </span>
      <span className="min-w-0 flex-1">{children}</span>
    </li>
  )
}
