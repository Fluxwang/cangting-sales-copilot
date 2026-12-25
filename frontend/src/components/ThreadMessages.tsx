import type { AssistantMessage } from '../types/api'
import { AnswerText } from './AnswerText'
import { cx } from './ui'

/** 对话气泡，桌面侧栏与手机端共用。assistantClass 用来适配两处不同的页面底色 */
export function ThreadMessages({ messages, assistantClass = 'bg-soft' }: {
  messages: AssistantMessage[]
  assistantClass?: string
}) {
  return messages.map((message) => (
    <div key={message.id} className={cx(
      'animate-message-in rounded-[10px] p-3',
      message.role === 'user' ? 'ml-auto max-w-[290px] origin-bottom-right bg-brand-soft' : cx('origin-bottom-left', assistantClass),
    )}>
      {message.role === 'user'
        ? <p className="whitespace-pre-wrap [overflow-wrap:anywhere]">{message.text}</p>
        : <AnswerText text={message.text} sources={message.sources} />}
    </div>
  ))
}
