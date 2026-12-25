import { createContext, useCallback, useContext, useEffect, useRef, useState, type ReactNode } from 'react'
import { useNavigate, useParams } from 'react-router'
import { useCheck, useDraft, useGenerate, useSource } from '../api/hooks'
import type { CheckIssue, CheckResult, Draft, OutboundRoute, SourceRef } from '../types/api'
import { Icon } from './icons'
import { Button, Chip, cx, Query, TagChip } from './ui'

type Editor = { id: string } | { route: OutboundRoute; content: string }

const ROUTES = [
  ['to_hexu', '发给贺旭本人'],
  ['via_hexu', '经贺旭转给袁工'],
  ['direct_yuan', '直接发给袁工'],
] as const satisfies readonly (readonly [OutboundRoute, string])[]
interface Overlay {
  openSource: (id: string, anchor: DOMRect) => void
  openDraft: (id: string) => void
  compose: (route?: OutboundRoute, content?: string) => void
  /** 外发内容被收起时非 null，调用后回到原来的编辑界面 */
  resumeEditor: (() => void) | null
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
  const [editor, setEditor] = useState<Editor | null>(null)
  const [suspended, setSuspended] = useState(false)
  // 作为弹窗的 key：每次新开外发内容都换一个，避免沿用上一份的文字和去向
  const [session, setSession] = useState(0)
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
      if (source) {
        setSource(null)
      } else if (!suspended) {
        setEditor(null)
      }
    }
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [source, suspended])

  const openEditor = (next: Editor) => {
    setSource(null)
    const resuming = editor && 'id' in editor && 'id' in next && editor.id === next.id
    if (!resuming) {
      if (editor && !window.confirm('放弃正在编辑的外发内容，重新开始？')) return
      setEditor(next)
      setSession((current) => current + 1)
    }
    setSuspended(false)
  }

  const value: Overlay = {
    openSource: (id, anchor) => setSource({ id, anchor }),
    openDraft: (id) => openEditor({ id }),
    compose: (route = 'via_hexu', content = '') => openEditor({ route, content }),
    resumeEditor: editor && suspended ? () => setSuspended(false) : null,
    copy,
    toast,
  }

  return (
    <OverlayContext value={value}>
      {children}
      {editor && (
        <DraftModal key={session} editor={editor} hidden={suspended} onClose={() => setEditor(null)} />
      )}
      {source && (
        <SourcePopover
          key={source.id}
          {...source}
          onClose={() => setSource(null)}
          onLocate={() => { if (editor) setSuspended(true) }}
        />
      )}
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

function SourcePopover({ id, anchor, onClose, onLocate }: {
  id: string; anchor: DOMRect; onClose: () => void; onLocate: () => void
}) {
  const query = useSource(id)
  const navigate = useNavigate()
  const { projectId } = useParams()
  const below = anchor.bottom + 8 + POPOVER_HEIGHT < window.innerHeight

  return (
    <>
      <div className="fixed inset-0 z-50" onClick={onClose} />
      <div
        role="dialog"
        aria-label="原文溯源预览"
        className="fixed z-[51] max-h-[65vh] overflow-y-auto rounded-[10px] border border-line-strong bg-card px-3.5 py-3 shadow-[0_8px_24px_#15262a24]"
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
                  {s.location && <Icon name={({ wechat: 'chat', recording: 'mic', memo: 'note', card: 'folder' } as const)[s.location.category]} />}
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
                <p className="whitespace-pre-wrap">「{s.quote}」</p>
              </div>
              <div className="flex justify-between">
                {s.audioUrl ? (
                  <Button onClick={() => void new Audio(`${s.audioUrl}#t=${toSeconds(s.time)}`).play()}>▶ 试听原声 ({s.time})</Button>
                ) : null}
                {s.location && (
                  <Button
                    variant="primary"
                    onClick={() => {
                      const { category, segmentId, lineId } = s.location!
                      const search = new URLSearchParams({ line: lineId, ...(segmentId && { segment: segmentId }) })
                      onLocate()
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

function DraftModal({ editor, hidden, onClose }: { editor: Editor; hidden: boolean; onClose: () => void }) {
  return (
    <div className={cx('fixed inset-0 z-40 items-center justify-center bg-ink/30 p-6', hidden ? 'hidden' : 'flex')} onClick={onClose}>
      <div
        role="dialog"
        aria-modal="true"
        aria-label="外发内容"
        className="max-h-full w-[620px] overflow-y-auto rounded-xl border border-line bg-card px-5 py-4.5 shadow-[0_12px_32px_#15262a1f]"
        onClick={(e) => e.stopPropagation()}
      >
        {'id' in editor ? (
          <SavedDraft id={editor.id} onClose={onClose} />
        ) : (
          <DraftForm draft={{ id: '', title: '写外发内容', badge: null, context: [], ...editor }} onClose={onClose} />
        )}
      </div>
    </div>
  )
}

function SavedDraft({ id, onClose }: { id: string; onClose: () => void }) {
  const query = useDraft(id)
  return <Query query={query}>{(draft) => <DraftForm draft={draft} onClose={onClose} />}</Query>
}

const control = 'block w-full rounded-lg border border-line-strong bg-card px-3 py-2.5 text-xs/5 outline-brand'

const levels = { block: '拦截', reminder: '提醒', confirm: '待人工确认' }
const bases = { red_line: '红线', commitment: '林可的承诺', inference: '推断', keyword: '关键词' }

function HighlightedText({ text, issues }: { text: string; issues: CheckIssue[] }) {
  const chars = Array.from(text)
  const boundaries = [...new Set([0, chars.length, ...issues.flatMap((item) => [item.start, item.end])])].sort((a, b) => a - b)
  return (
    <p aria-label="已标注的外发内容" className="rounded-md bg-soft px-3 py-2 whitespace-pre-wrap [overflow-wrap:anywhere]">
      {boundaries.slice(0, -1).map((start, index) => {
        const end = boundaries[index + 1]
        const quote = chars.slice(start, end).join('')
        const matching = issues.filter((item) => item.start <= start && item.end >= end)
        if (!matching.length) return <span key={start}>{quote}</span>
        return <mark key={start} className={matching.some((item) => item.level === 'block') ? 'bg-danger-soft text-danger-deep' : 'bg-warn-soft text-warn'}>{quote}</mark>
      })}
    </p>
  )
}

function DraftForm({ draft, onClose }: { draft: Draft; onClose: () => void }) {
  const { projectId = '' } = useParams()
  const { copy, toast } = useOverlay()
  const check = useCheck(projectId)
  const generate = useGenerate(projectId)
  const [content, setContent] = useState(draft.content)
  const [route, setRoute] = useState(draft.route)
  const [purpose, setPurpose] = useState('')
  const [generated, setGenerated] = useState(false)
  const latestPurpose = useRef(purpose)
  const [result, setResult] = useState<{ version: number; report: CheckResult } | null>(null)
  const version = useRef(0)
  const busy = check.isPending || generate.isPending
  const valid = result?.version === version.current
  const report = valid ? result.report : null
  const blocked = report?.issues.some((item) => item.level === 'block')

  const changeText = (text: string) => {
    version.current += 1
    setContent(text)
  }

  const adopt = (item: CheckIssue) => {
    if (!valid || item.replacement === null) return
    const chars = Array.from(content)
    changeText(chars.slice(0, item.start).join('') + item.replacement + chars.slice(item.end).join(''))
  }

  const runCheck = () => {
    if (!route || busy) return
    const checkedVersion = version.current
    check.mutate({ route, text: content }, {
      onSuccess: (report) => setResult({ report, version: checkedVersion }),
    })
  }

  const runGeneration = () => {
    if (!route || busy) return
    const requestedVersion = version.current
    generate.mutate({ route, purpose }, {
      onSuccess: (response) => {
        if (version.current !== requestedVersion || latestPurpose.current !== purpose) {
          toast('起草条件已变化，已保留你的输入')
          return
        }
        changeText(response.text)
        setGenerated(true)
        setResult({ report: response.check, version: version.current })
      },
    })
  }

  const contentLabel = generated ? 'AI 已生成草稿（可直接编辑微调）'
    : draft.id ? '预先整理的草稿（可直接编辑微调）' : '外发内容'

  return (
    <div className="space-y-3.5">
      <div className="flex items-center justify-between gap-2">
        <div className="flex flex-wrap items-center gap-2">
          <h2 className="text-[15px]/[23px] font-bold">{draft.title}</h2>
          {route ? (
            <Chip tone="private">{ROUTES.find(([value]) => value === route)![1]}</Chip>
          ) : draft.badge && <TagChip tag={draft.badge} />}
        </div>
        <button type="button" aria-label="关闭" className="text-[13px] text-mute" onClick={onClose}>✕</button>
      </div>
      {draft.context.length > 0 && (
        <section className="space-y-1.5 rounded-lg bg-soft px-3 py-2.5">
          <h3 className="text-[11px] font-bold">相关上下文 · 预先整理</h3>
          {draft.context.map((item) => (
            <div key={item.text} className="flex flex-wrap items-center gap-1.5">
              <p><span className="text-success">✓</span> {item.text}</p>
              <SourceChips sources={item.sources} />
            </div>
          ))}
        </section>
      )}
      {route && (
        <>
          <label className="block space-y-1">
            <span className="font-bold text-sub">去向</span>
            <select value={route} className={control} onChange={(e) => {
              version.current += 1
              setRoute(e.target.value as OutboundRoute)
            }}>
              {ROUTES.map(([value, label]) => <option key={value} value={value}>{label}</option>)}
            </select>
          </label>
          <form className="flex items-end gap-2" onSubmit={(e) => { e.preventDefault(); runGeneration() }}>
            <label className="flex-1 space-y-1">
              <span className="font-bold text-sub">沟通目的</span>
              <input className={control} value={purpose} onChange={(e) => {
                latestPurpose.current = e.target.value
                setPurpose(e.target.value)
              }} />
            </label>
            <Button size="md" type="submit" disabled={busy || !purpose.trim()}>
              {generate.isPending ? '起草中…' : 'AI 起草'}
            </Button>
          </form>
          {generate.error && <p role="alert" className="text-danger">{generate.error.message}</p>}
        </>
      )}
      <label className="block space-y-1">
        <span className="font-bold text-sub">{contentLabel}</span>
        <textarea
          autoFocus
          rows={5}
          value={content}
          onChange={(e) => changeText(e.target.value)}
          className={cx(control, 'min-h-28 resize-y')}
        />
      </label>
      <div className="flex flex-wrap items-center justify-end gap-2">
        <span className="mr-auto text-[11px] text-mute">{route ? '确认无误后复制发送' : '复制后直接粘贴发送即可'}</span>
        <Button size="md" onClick={onClose}>取消</Button>
        {route && (
          <Button size="md" onClick={runCheck} disabled={busy || !content.trim()}>
            {check.isPending ? '检查中…' : '检查'}
          </Button>
        )}
        <Button size="md" variant="primary" disabled={!content.trim()} onClick={() => void copy(content)}>
          <Icon name="copy" />{blocked ? '仍要复制' : '复制'}
        </Button>
      </div>
      {check.error && <p role="alert" className="text-danger">{check.error.message}</p>}
      {result && !valid && <p role="status" className="rounded-md bg-warn-soft px-3 py-2">内容或去向已更改，旧结果已失效。请重新检查。</p>}
      {report?.routingReminder && (
        <div className="flex flex-wrap items-center gap-2 rounded-md bg-soft px-3 py-2">
          <Chip tone="warn">推断</Chip>
          <p>{report.routingReminder.reason}</p>
          <SourceChips sources={report.routingReminder.sources} />
        </div>
      )}
      {report && (
        <section className="space-y-2" aria-label="检查结果" aria-live="polite">
          {report.status === 'keywords' && (
            <div className="rounded-md bg-warn-soft px-3 py-2">
              <p className="font-bold">AI 语义检查未完成，以下仅为关键词结果</p>
              {report.reason && <p className="mt-1">{report.reason}</p>}
            </div>
          )}
          {report.status === 'complete' && report.issues.length === 0 && <p className="rounded-md bg-soft px-3 py-2">未发现问题</p>}
          {report.issues.length > 0 && <HighlightedText text={content} issues={report.issues} />}
          {report.issues.map((item) => (
            <div key={`${item.ruleId}-${item.start}-${item.end}-${item.level}`} className="space-y-1.5 rounded-md border border-line px-3 py-2">
              <div className="flex flex-wrap items-center gap-2">
                <Chip tone={item.level === 'block' ? 'danger' : 'warn'}>{levels[item.level]}</Chip>
                <span className="text-mute">{bases[item.basis]}</span>
                <span className="font-bold [overflow-wrap:anywhere]">「{item.quote}」</span>
              </div>
              <p>{item.reason}</p>
              <div className="flex flex-wrap items-center gap-1.5"><SourceChips sources={item.sources} /></div>
              {item.replacement !== null && (
                <div className="flex flex-wrap items-center gap-2 rounded-md bg-soft px-2 py-1.5">
                  <p className="flex-1">{item.replacement || '删除这段文字'}</p>
                  <Button onClick={() => adopt(item)}>采用改法</Button>
                </div>
              )}
            </div>
          ))}
        </section>
      )}
    </div>
  )
}
