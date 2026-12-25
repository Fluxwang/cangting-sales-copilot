import { createContext, useCallback, useContext, useEffect, useRef, useState, type ReactNode } from 'react'
import { useNavigate, useParams } from 'react-router'
import { useDraft, useSource } from '../api/hooks'
import type { Draft, SourceRef } from '../types/api'
import { Icon } from './icons'
import { Button, cx, Query, TagChip } from './ui'

/** 全局浮层：原文溯源气泡、话术弹窗、轻提示 */
interface Overlay {
  openSource: (id: string, anchor: DOMRect) => void
  openDraft: (id: string) => void
  copy: (text: string, message?: string) => Promise<void>
  toast: (message: string) => void
}

const OverlayContext = createContext<Overlay | null>(null)

export function useOverlay() {
  const value = useContext(OverlayContext)
  if (!value) throw new Error('useOverlay 需在 OverlayProvider 内使用')
  return value
}

export function OverlayProvider({ children }: { children: ReactNode }) {
  const [source, setSource] = useState<{ id: string; anchor: DOMRect } | null>(null)
  const [draftId, setDraftId] = useState<string | null>(null)
  const [message, setMessage] = useState('')
  const timer = useRef(0)

  const toast = useCallback((text: string) => {
    setMessage(text)
    window.clearTimeout(timer.current)
    timer.current = window.setTimeout(() => setMessage(''), 2400)
  }, [])

  const copy = useCallback(async (text: string, done = '已复制到剪贴板') => {
    try {
      await navigator.clipboard.writeText(text)
      toast(done)
    } catch {
      toast('复制失败，请手动选中文本复制')
    }
  }, [toast])

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.key !== 'Escape') return
      setSource(null)
      setDraftId(null)
    }
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [])

  const value: Overlay = {
    openSource: (id, anchor) => setSource({ id, anchor }),
    openDraft: (id) => { setSource(null); setDraftId(id) },
    copy,
    toast,
  }

  return (
    <OverlayContext value={value}>
      {children}
      {source && <SourcePopover key={source.id} {...source} onClose={() => setSource(null)} />}
      {draftId && <DraftModal key={draftId} id={draftId} onClose={() => setDraftId(null)} />}
      {message && (
        <div role="status" className="fixed top-16 left-1/2 z-50 -translate-x-1/2 rounded-md bg-ink px-4 py-2 text-on-solid shadow-lg">
          {message}
        </div>
      )}
    </OverlayContext>
  )
}

export function SourceChips({ sources }: { sources: SourceRef[] }) {
  const { openSource } = useOverlay()
  return sources.map((s) => (
    <button
      key={s.id}
      type="button"
      onClick={(e) => openSource(s.id, e.currentTarget.getBoundingClientRect())}
      className={cx(
        'shrink-0 rounded border px-1.5 py-px text-[10px]/[15px] font-medium whitespace-nowrap text-brand hover:border-brand',
        s.emphasis ? 'border-brand-line bg-brand-soft' : 'border-line-strong bg-card',
      )}
    >
      {s.label}
    </button>
  ))
}

const toSeconds = (time: string) => time.split(':').reduce((total, part) => total * 60 + Number(part), 0)

const POPOVER_WIDTH = 396
const POPOVER_HEIGHT = 220

function SourcePopover({ id, anchor, onClose }: { id: string; anchor: DOMRect; onClose: () => void }) {
  const query = useSource(id)
  const navigate = useNavigate()
  const { projectId } = useParams()
  const below = anchor.bottom + 8 + POPOVER_HEIGHT < window.innerHeight

  return (
    <>
      <div className="fixed inset-0 z-30" onClick={onClose} />
      <div
        role="dialog"
        aria-label="原文溯源预览"
        className="fixed z-40 rounded-[10px] border border-line-strong bg-card px-3.5 py-3 shadow-[0_8px_24px_#15262a24]"
        style={{
          width: POPOVER_WIDTH,
          left: Math.max(16, Math.min(anchor.left, window.innerWidth - POPOVER_WIDTH - 16)),
          ...(below ? { top: anchor.bottom + 8 } : { bottom: window.innerHeight - anchor.top + 8 }),
        }}
      >
        <Query query={query}>
          {(s) => (
            <div className="space-y-2">
              <div className="flex items-center justify-between gap-2">
                <p className="flex min-w-0 items-center gap-1.5">
                  {s.location && <Icon name={s.location.category === 'wechat' ? 'chat' : 'mic'} />}
                  <b className="shrink-0">{s.title}</b>
                  <span className="truncate text-[11px] text-mute">{s.fileLabel}</span>
                </p>
                <button type="button" aria-label="关闭" className="text-mute" onClick={onClose}>✕</button>
              </div>
              <div className="rounded-md bg-brand-soft px-2.5 py-2">
                <p className="mb-1 text-[11px] font-bold">
                  <span className="mr-1.5 text-brand">[{s.time}]</span>
                  {s.speaker}
                  {s.flag && <span className="ml-1.5 text-[10px] font-normal text-mute">[{s.flag}]</span>}
                </p>
                <p>「{s.quote}」</p>
              </div>
              <div className="flex justify-between">
                {s.audioUrl ? (
                  <Button onClick={() => void new Audio(`${s.audioUrl}#t=${toSeconds(s.time)}`).play()}>▶ 试听原声 ({s.time})</Button>
                ) : (
                  <Button disabled title="暂无音频文件">▶ 试听原声 ({s.time})</Button>
                )}
                {s.location && (
                  <Button
                    variant="primary"
                    onClick={() => {
                      const { category, segmentId, lineId } = s.location!
                      const search = new URLSearchParams({ line: lineId, ...(segmentId && { segment: segmentId }) })
                      navigate(`/projects/${projectId}/materials/${category}?${search}`, { state: { fromSource: true } })
                      onClose()
                    }}
                  >
                    在「项目资料」查看全文 →
                  </Button>
                )}
              </div>
            </div>
          )}
        </Query>
      </div>
    </>
  )
}

function DraftModal({ id, onClose }: { id: string; onClose: () => void }) {
  const query = useDraft(id)
  return (
    <div className="fixed inset-0 z-40 flex items-center justify-center bg-ink/30 p-6" onClick={onClose}>
      <div
        role="dialog"
        aria-modal="true"
        aria-label="话术预览"
        className="max-h-full w-[520px] overflow-y-auto rounded-xl border border-line bg-card px-5 py-4.5 shadow-[0_12px_32px_#15262a1f]"
        onClick={(e) => e.stopPropagation()}
      >
        <Query query={query}>{(draft) => <DraftForm draft={draft} onClose={onClose} />}</Query>
      </div>
    </div>
  )
}

function DraftForm({ draft, onClose }: { draft: Draft; onClose: () => void }) {
  const { copy } = useOverlay()
  const [content, setContent] = useState(draft.content)
  const isCheck = draft.kind === 'check'

  return (
    <div className="space-y-3.5">
      <div className="flex items-center justify-between">
        <div className="flex items-center gap-2">
          <h2 className="text-[15px]/[23px] font-bold">{draft.title}</h2>
          <TagChip tag={draft.badge} />
        </div>
        <button type="button" aria-label="关闭" className="text-[13px] text-mute" onClick={onClose}>✕</button>
      </div>
      <div className={cx('space-y-1.5 rounded-lg px-3 py-2.5', isCheck ? 'bg-success-soft' : 'bg-soft')}>
        <p className={cx('text-[11px] font-bold', isCheck && 'text-success')}>{draft.checksTitle}</p>
        {draft.checks.map((c) => <p key={c}><span className="text-success">✓</span> {c}</p>)}
      </div>
      <label className="block">
        <span className="mb-1.5 block text-[11px] font-bold text-sub">AI 已生成草稿（可直接编辑微调）</span>
        <textarea
          autoFocus
          value={content}
          onChange={(e) => setContent(e.target.value)}
          className="field-sizing-content block w-full resize-none rounded-lg border border-line-strong bg-card px-3 py-2.5 text-xs/5 outline-brand"
        />
      </label>
      <div className="flex items-center justify-between gap-3">
        <span className="text-[11px] text-mute">{draft.footnote}</span>
        <div className="flex gap-2">
          <Button size="md" onClick={onClose}>取消</Button>
          <Button size="md" variant="primary" onClick={() => void copy(content).then(onClose)}><Icon name="copy" />{draft.confirmLabel}</Button>
        </div>
      </div>
    </div>
  )
}
