import { useEffect, useRef, useState } from 'react'
import { useSendMessage, useThread } from '../api/hooks'
import panelCloseIcon from '../assets/panel-right-close.svg'
import sparkleIcon from '../assets/sparkle-chrome.svg'
import { toneText } from '../lib/tone'
import type { AssistantContext } from '../types/api'
import { Icon } from './icons'
import { useOverlay } from './overlay'
import { Button, cx, Query } from './ui'
import { useFileUpload } from './useFileUpload'

const TOOLS = [
  ['mic', '录音', 'audio/*'],
  ['image', '截图', 'image/*'],
  ['file', '文件', ''],
] as const

const toolClass = 'inline-flex items-center gap-1 rounded border border-line-strong bg-card px-2 py-0.5 text-[11px]/4 font-medium hover:bg-soft'

export function AssistantSidebar({ projectId, context, open, onCollapse }: {
  projectId: string
  context: AssistantContext
  open: boolean
  onCollapse: () => void
}) {
  const thread = useThread(projectId, context)
  const send = useSendMessage(projectId, context)
  const files = useFileUpload(projectId)
  const { openDraft, toast } = useOverlay()
  const [text, setText] = useState('')
  const list = useRef<HTMLDivElement>(null)

  const count = thread.data?.messages.length
  useEffect(() => {
    list.current?.scrollTo({ top: list.current.scrollHeight })
  }, [count, open])

  const submit = (value: string, onSuccess?: () => void) => {
    if (!value.trim() || send.isPending) return
    send.mutate(value.trim(), { onSuccess, onError: (e) => toast(e.message) })
  }

  return (
    // 收起时只隐藏不卸载，保留没发出的文字
    <aside className={cx('w-[380px] shrink-0 flex-col bg-card', open ? 'flex' : 'hidden')}>
      <header className="flex h-14 shrink-0 items-center justify-between bg-chrome pr-5 pl-4">
        <h2 className="flex items-center gap-1.5 text-sm/5 font-bold text-chrome-text"><img src={sparkleIcon} alt="" />AI 销售助手</h2>
        <div className="flex items-center gap-2.5">
          <span className="px-2 text-[11px]/4 font-medium text-chrome-sub">与手机飞书同源</span>
          <button
            type="button"
            aria-expanded
            aria-label="收起 AI 助手"
            onClick={onCollapse}
            className="flex h-6 items-center gap-[5px] rounded-[5px] bg-chrome-raised px-2 text-[11px]/4 font-medium text-chrome-text hover:bg-brand"
          >
            <img src={panelCloseIcon} alt="" />收起
          </button>
        </div>
      </header>

      <div ref={list} className="min-h-0 flex-1 space-y-3.5 overflow-y-auto border-l border-line p-4">
        <Query query={thread}>
          {({ notice, messages }) => (
            <>
              {notice && (
                <div className="rounded-lg bg-soft px-3 py-2.5">
                  <p className={cx('font-bold', toneText[notice.tone])}>{notice.title}</p>
                  <p className="mt-1 text-[11px]/[17px] text-sub">{notice.text}</p>
                </div>
              )}
              {messages.map((m) =>
                m.role === 'user' ? (
                  <div key={m.id} className="ml-auto w-[290px] rounded-[10px] bg-brand-soft px-3 py-2.5">
                    {m.attachmentName && (
                      <span className="mb-1.5 inline-flex items-center gap-1 rounded bg-card px-2 py-1 text-[11px] font-medium text-sub"><Icon name="table" />{m.attachmentName}</span>
                    )}
                    <p className="whitespace-pre-wrap">{m.text}</p>
                  </div>
                ) : (
                  <div key={m.id} className="rounded-[10px] bg-soft p-3">
                    <p className="whitespace-pre-wrap">{m.text}</p>
                    {m.actions && (
                      <div className="mt-2 flex gap-2">
                        {m.actions.map((a) => (
                          <Button key={a.id} variant={a.primary ? 'primary' : 'outline'} onClick={() => (a.draftId ? openDraft(a.draftId) : submit(a.label))}>
                            {a.label}
                          </Button>
                        ))}
                      </div>
                    )}
                  </div>
                ),
              )}
            </>
          )}
        </Query>
      </div>

      <footer className="space-y-2 border-t border-l border-line px-3.5 pt-3 pb-3.5">
        <button
          type="button"
          onClick={() => files.pick()}
          onDragOver={(e) => e.preventDefault()}
          onDrop={(e) => { e.preventDefault(); files.send(e.dataTransfer.files) }}
          className="w-full rounded-md border border-dashed border-line-strong bg-soft px-2.5 py-2 text-[11px]/[17px] text-mute hover:border-brand"
        >
          {thread.data?.dropHint ?? '拖入文件自动归档'}
        </button>
        <form
          className="rounded-lg border border-line-strong px-3 py-2.5 focus-within:border-brand"
          onSubmit={(e) => { e.preventDefault(); submit(text, () => setText('')) }}
        >
          <textarea
            rows={1}
            value={text}
            aria-label="给 AI 助手发消息"
            placeholder={thread.data?.inputPlaceholder}
            onChange={(e) => setText(e.target.value)}
            onKeyDown={(e) => {
              // 输入法组词时的回车不发送
              if (e.key === 'Enter' && !e.shiftKey && !e.nativeEvent.isComposing) {
                e.preventDefault()
                e.currentTarget.form?.requestSubmit()
              }
            }}
            className="field-sizing-content mb-2.5 block max-h-32 w-full resize-none outline-none placeholder:text-mute"
          />
          <div className="flex items-center justify-between">
            <div className="flex gap-1.5">
              {TOOLS.map(([icon, label, accept]) => (
                <button key={label} type="button" onClick={() => files.pick(accept)} className={toolClass}>
                  <Icon name={icon} />{label}
                </button>
              ))}
              <button type="button" onClick={() => toast('标签功能待设计')} className={toolClass}>
                <Icon name="tag" />标签
              </button>
            </div>
            <Button type="submit" variant="primary" disabled={send.isPending}>发送</Button>
          </div>
        </form>
        {files.input}
      </footer>
    </aside>
  )
}
