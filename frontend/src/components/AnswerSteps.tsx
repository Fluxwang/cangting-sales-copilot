import type { ReactNode } from 'react'
import { Icon } from './icons'
import { cx, Spinner } from './ui'

type StepState = 'running' | 'done' | 'none'

/** 回答过程的一行。fresh 表示刚刚完成：先用品牌色，随后褪成灰色 */
export function AnswerStep({ state, fresh = false, children }: { state: StepState; fresh?: boolean; children: ReactNode }) {
  return (
    <li className="flex items-center gap-2 text-mute">
      <span
        aria-hidden="true"
        className={cx(
          'flex size-4 shrink-0 items-center justify-center rounded-full',
          state === 'running' ? 'bg-brand-soft text-brand' : 'bg-line text-mute',
          fresh && 'animate-step-settle',
        )}
      >
        {state === 'running' && <Spinner className="size-3" />}
        {state === 'done' && <Icon name="check" className={cx('size-2.5', fresh && 'animate-check-pop')} />}
        {state === 'none' && <span className="h-0.5 w-1.5 rounded-full bg-current" />}
      </span>
      <span className="min-w-0 flex-1">{children}</span>
    </li>
  )
}

/** 回答上方保留的过程。依据数量取自后端核对过编号的出处，不另编步骤 */
export function AnswerSteps({ sourceCount, usesImage, fresh }: { sourceCount: number; usesImage?: boolean; fresh: boolean }) {
  return (
    <ol className="mb-2.5 space-y-1.5">
      <AnswerStep state="done">思考完成</AnswerStep>
      {usesImage && <AnswerStep state="done" fresh={fresh}>参考了你上传的图片</AnswerStep>}
      {sourceCount > 0
        ? <AnswerStep state="done" fresh={fresh}>找到 {sourceCount} 处原话依据</AnswerStep>
        : <AnswerStep state="none">没有找到原话依据</AnswerStep>}
    </ol>
  )
}
