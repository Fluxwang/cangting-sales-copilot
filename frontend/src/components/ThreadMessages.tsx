import type { Ref } from 'react'
import { imageUrl } from '../api/client'
import type { AssistantMessage } from '../types/api'
import { AnswerSteps } from './AnswerSteps'
import { AnswerText } from './AnswerText'
import { cx } from './ui'

/**
 * 对话气泡，桌面侧栏与手机端共用。assistantClass 用来适配两处不同的页面底色。
 * 只有最新一条回答带过程，等待下一条时收起；freshId 是刚收到的回答，刷新后读出的历史不算。
 */
export function ThreadMessages({ messages, pending, freshId, assistantClass = 'bg-soft', scrollTargetRef }: {
  messages: AssistantMessage[]
  pending: boolean
  freshId?: string
  assistantClass?: string
  scrollTargetRef: Ref<HTMLDivElement>
}) {
  const latestId = pending ? undefined : messages.at(-1)?.id
  return messages.map((message) => (
    <div key={message.id} ref={message.id === latestId ? scrollTargetRef : undefined} className={cx(
      'animate-message-in rounded-[10px] p-3',
      message.role === 'user' ? 'ml-auto max-w-[290px] origin-bottom-right bg-brand-soft' : cx('origin-bottom-left', assistantClass),
    )}>
      {message.role === 'user'
        ? (
          <>
            {message.imageId && (
              <a href={imageUrl(message.imageId)} target="_blank" rel="noreferrer" title="查看原图">
                {/* 固定高度，图片加载前后不会顶动滚动位置 */}
                <img src={imageUrl(message.imageId)} alt="上传的图片" className="mb-2 h-40 max-w-full rounded-md object-contain" />
              </a>
            )}
            <p className="whitespace-pre-wrap [overflow-wrap:anywhere]">{message.text}</p>
          </>
        )
        : (
          <>
            {message.id === latestId && <AnswerSteps sourceCount={message.sources.length} usesImage={message.usesImage} fresh={message.id === freshId} />}
            <AnswerText text={message.text} sources={message.sources} />
            {message.imageText && (
              <details className="mt-2 text-[11px]/4 text-mute">
                <summary className="cursor-pointer">图片识别内容，请核对</summary>
                <p className="mt-1.5 whitespace-pre-wrap [overflow-wrap:anywhere]">{message.imageText}</p>
              </details>
            )}
          </>
        )}
    </div>
  ))
}
