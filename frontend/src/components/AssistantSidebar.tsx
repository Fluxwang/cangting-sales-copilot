import { useEffect, useRef, useState } from 'react'
import { useSendMessage, useThread } from '../api/hooks'
import panelCloseIcon from '../assets/panel-right-close.svg'
import sparkleIcon from '../assets/sparkle-chrome.svg'
import { SourceChips, useOverlay } from './overlay'
import { Button, cx, Query } from './ui'

const SHORTCUTS = [
  { label: '起草找闫姐重算话术', draft: 'pricing' },
  { label: '核对周一样页红线', draft: 'sample' },
  { label: '提醒贺旭上次诉求' },
  { label: '对比 12/14 旧项目卡' },
]

export function AssistantSidebar({ projectId, open, docked, onCollapse }: {
  projectId: string
  open: boolean
  docked: boolean
  onCollapse: () => void
}) {
  const thread = useThread(projectId)
  const send = useSendMessage(projectId)
  const { openDraft, hasActiveModal } = useOverlay()
  const [text, setText] = useState('')
  const list = useRef<HTMLDivElement>(null)
  const count = thread.data?.messages.length

  useEffect(() => {
    list.current?.scrollTo({ top: list.current.scrollHeight })
  }, [count, open])

  useEffect(() => {
    if (docked || !open || hasActiveModal) return
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onCollapse()
    }
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [docked, open, hasActiveModal, onCollapse])

  const submit = (value: string, fromInput = false) => {
    if (!value.trim() || send.isPending) return
    send.mutate(value.trim(), {
      onSuccess: () => {
        if (fromInput) setText((current) => current === value ? '' : current)
      },
    })
  }

  return (
    <>
      {!docked && (
        <div
          aria-hidden="true"
          onClick={onCollapse}
          className={cx(
            'fixed inset-0 z-20 bg-ink/25 transition-opacity duration-200 motion-reduce:transition-none',
            open ? 'opacity-100' : 'pointer-events-none opacity-0',
          )}
        />
      )}
      <aside
        inert={!open || undefined}
        aria-hidden={!open || undefined}
        className={docked
          ? cx(
            'h-full shrink-0 overflow-hidden transition-[width] duration-200 ease-out motion-reduce:transition-none',
            open ? 'w-[350px] min-[1440px]:w-[380px]' : 'w-0',
          )
          : cx(
            'fixed inset-y-0 right-0 z-30 w-[360px] max-w-[calc(100vw-32px)] overflow-hidden bg-card shadow-[-8px_0_24px_#15262a24] transition-transform duration-200 ease-out motion-reduce:transition-none',
            open ? 'translate-x-0' : 'translate-x-full',
          )}
      >
        <div className={docked ? 'flex h-full w-[350px] flex-col bg-card min-[1440px]:w-[380px]' : 'flex h-full w-full flex-col bg-card'}>
          <header className="flex h-14 shrink-0 items-center justify-between bg-chrome pr-5 pl-4">
            <h2 className="flex items-center gap-1.5 text-sm/5 font-bold text-chrome-text"><img src={sparkleIcon} alt="" />AI 销售助手</h2>
            <button
              type="button"
              aria-expanded
              aria-label="收起 AI 助手"
              onClick={onCollapse}
              className="flex h-6 items-center gap-[5px] rounded-[5px] bg-chrome-raised px-2 text-[11px]/4 font-medium text-chrome-text hover:bg-brand"
            >
              <img src={panelCloseIcon} alt="" />收起
            </button>
          </header>

          <div ref={list} className="min-h-0 flex-1 space-y-3.5 overflow-y-auto border-l border-line p-4" aria-live="polite">
            <Query query={thread}>
              {({ messages }) => (
                <>
                  <section className="space-y-2 rounded-lg border border-line bg-soft p-3">
                    <h3 className="font-bold text-sub">快捷指令</h3>
                    <div className="grid grid-cols-2 gap-2">
                      {SHORTCUTS.map(({ label, draft }) => (
                        <Button
                          key={label}
                          className="justify-start"
                          disabled={!draft && send.isPending}
                          onClick={() => draft ? openDraft(draft) : submit(label)}
                        >
                          {label}
                        </Button>
                      ))}
                    </div>
                  </section>
                  {messages.map((message) => (
                    <div key={message.id} className={cx(
                      'rounded-[10px] p-3',
                      message.role === 'user' ? 'ml-auto max-w-[290px] bg-brand-soft' : 'bg-soft',
                    )}>
                      <p className="whitespace-pre-wrap [overflow-wrap:anywhere]">{message.text}</p>
                      {message.sources.length > 0 && (
                        <div className="mt-2 flex flex-wrap gap-1.5">
                          <SourceChips sources={message.sources} />
                        </div>
                      )}
                    </div>
                  ))}
                </>
              )}
            </Query>
            {send.isPending && <p role="status" className="text-mute">正在查看资料…</p>}
          </div>

          <footer className="border-t border-l border-line px-3.5 pt-3 pb-3.5">
            {send.error && <p role="alert" className="mb-2 text-danger">{send.error.message}</p>}
            <form
              className="rounded-lg border border-line-strong px-3 py-2.5 focus-within:border-brand"
              onSubmit={(e) => { e.preventDefault(); submit(text, true) }}
            >
              <textarea
                rows={1}
                value={text}
                aria-label="给 AI 助手发消息"
                placeholder="问问这次拜访的资料…"
                onChange={(e) => setText(e.target.value)}
                onKeyDown={(e) => {
                  if (e.key === 'Enter' && !e.shiftKey && !e.nativeEvent.isComposing) {
                    e.preventDefault()
                    e.currentTarget.form?.requestSubmit()
                  }
                }}
                className="field-sizing-content mb-2.5 block max-h-32 w-full resize-none outline-none placeholder:text-mute"
              />
              <div className="flex justify-end">
                <Button type="submit" variant="primary" disabled={send.isPending || !text.trim()}>发送</Button>
              </div>
            </form>
          </footer>
        </div>
      </aside>
    </>
  )
}
