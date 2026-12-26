import { createContext, useCallback, useContext, useEffect, useRef, useState, type ReactNode } from 'react'
import { useNavigate, useParams } from 'react-router'
import { useCheck, useDraft, useGenerate, useSource } from '../api/hooks'
import { usePresence, useRetainedValue } from '../lib/motion'
import type { CheckIssue, CheckResult, Draft, OutboundRoute, SourceRef } from '../types/api'
import { Icon } from './icons'
import { Field, Modal, Notice } from './Modal'
import { Select } from './Select'
import { Button, Chip, cx, Query, Spinner, TagChip } from './ui'

type Editor = { id: string } | { route: OutboundRoute; content: string }

const ROUTES = [
  ['to_hexu', '发给贺旭本人'],
  ['via_hexu', '经贺旭转给袁工'],
  ['direct_yuan', '直接发给袁工'],
] as const satisfies readonly (readonly [OutboundRoute, string])[]
const ROUTE_OPTIONS = ROUTES.map(([value, label]) => ({ value, label }))

/** 试一试把关：取自后端评测用例 backend/eval/cases.json */
const EXAMPLES: { label: string; route: OutboundRoute; content: string }[] = [
  { label: '夹带公司名', route: 'via_hexu', content: '这是沧汀做的望桐桥样例，请贺工转给袁工。' },
  { label: '换说法提进场', route: 'via_hexu', content: '22 号我们机器就过来，您留一下桥底作业位置。' },
  { label: '否定句别误拦', route: 'via_hexu', content: '这份样例用于演示索引，表头无病害等级。' },
  { label: '报价发给贺旭', route: 'to_hexu', content: '贺工，汐眼 S2 购机报价 12 万元，抬头开沅砺。' },
]
interface Overlay {
  openSource: (id: string, anchor: DOMRect) => void
  openDraft: (id: string) => void
  compose: (route?: OutboundRoute, content?: string) => void
  /** 外发内容被收起时非 null，调用后回到原来的编辑界面 */
  resumeEditor: (() => void) | null
  /** 存在活跃弹窗或溯源浮窗时为 true，供 AI 抽屉避让 Escape 键 */
  hasActiveModal: boolean
  copy: (text: string, message?: string) => Promise<void>
  toast: (message: string) => void
}

const OverlayContext = createContext<Overlay | null>(null)

export function useOverlay() {
  const value = useContext(OverlayContext)
  if (!value) throw new Error('useOverlay 需在 OverlayProvider 内使用')
  return value
}

export function OverlayProvider({ children, onLocate }: { children: ReactNode; onLocate?: () => void }) {
  const [source, setSource] = useState<{ id: string; anchor: DOMRect } | null>(null)
  const [editor, setEditor] = useState<Editor | null>(null)
  const [suspended, setSuspended] = useState(false)
  // 作为弹窗的 key：每次新开外发内容都换一个，避免沿用上一份的文字和去向
  const [session, setSession] = useState(0)
  const [toastState, setToastState] = useState<{ id: number; text: string } | null>(null)
  const toastId = useRef(0)
  const timer = useRef(0)

  const editorPresence = usePresence(Boolean(editor), 160)
  const activeEditor = useRetainedValue(editor)
  const sourcePresence = usePresence(Boolean(source), 140)
  const activeSource = useRetainedValue(source)
  const toastPresence = usePresence(Boolean(toastState), 160)
  const activeToast = useRetainedValue(toastState)

  useEffect(() => () => window.clearTimeout(timer.current), [])

  const toast = useCallback((text: string) => {
    toastId.current += 1
    setToastState({ id: toastId.current, text })
    window.clearTimeout(timer.current)
    timer.current = window.setTimeout(() => setToastState(null), 2400)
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
    hasActiveModal: Boolean(source || (editor && !suspended)),
    copy,
    toast,
  }

  return (
    <OverlayContext value={value}>
      {children}
      {editorPresence.mounted && activeEditor && (
        <DraftModal
          key={session}
          editor={activeEditor}
          open={Boolean(editor)}
          hidden={suspended}
          onClose={() => setEditor(null)}
        />
      )}
      {sourcePresence.mounted && activeSource && (
        <SourcePopover
          key={activeSource.id}
          {...activeSource}
          open={Boolean(source)}
          onClose={() => setSource(null)}
          onLocate={() => { if (editor) setSuspended(true); onLocate?.() }}
        />
      )}
      {toastPresence.mounted && activeToast && (
        <div className="pointer-events-none fixed inset-x-0 top-16 z-50 flex justify-center px-4">
          <div
            key={activeToast.id}
            role="status"
            className={cx(
              'rounded-md bg-ink px-4 py-2 text-on-solid shadow-lg',
              toastPresence.state === 'open' ? 'animate-toast-in' : 'animate-toast-out',
            )}
          >
            {activeToast.text}
          </div>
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
        'shrink-0 rounded border px-1.5 py-px text-[10px]/[15px] font-medium whitespace-nowrap text-brand transition-[background-color,border-color,color,transform,box-shadow] duration-150 ease-smooth hover:-translate-y-px hover:border-brand hover:shadow-[0_1px_3px_#0366751a] active:translate-y-0 active:scale-[0.97]',
        s.emphasis ? 'border-brand-line bg-brand-soft' : 'border-line-strong bg-card hover:bg-brand-soft/60',
      )}
    >
      {s.label}
    </button>
  ))
}

/** 嵌在句子里的出处，点开同样显示原话 */
function SourceLink({ source }: { source: SourceRef }) {
  const { openSource } = useOverlay()
  return (
    <button
      type="button"
      onClick={(e) => openSource(source.id, e.currentTarget.getBoundingClientRect())}
      className="text-brand underline decoration-brand-line underline-offset-2 transition-colors duration-150 hover:decoration-brand"
    >
      {source.label}
    </button>
  )
}

const toSeconds = (time: string) => time.split(':').reduce((total, part) => total * 60 + Number(part), 0)

const POPOVER_WIDTH = 396
const POPOVER_HEIGHT = 220

function SourcePopover({ id, anchor, open, onClose, onLocate }: {
  id: string; anchor: DOMRect; open: boolean; onClose: () => void; onLocate: () => void
}) {
  const query = useSource(id)
  const navigate = useNavigate()
  const { projectId } = useParams()
  const width = Math.min(POPOVER_WIDTH, window.innerWidth - 32)
  const below = anchor.bottom + 8 + POPOVER_HEIGHT < window.innerHeight
  const left = Math.max(16, Math.min(anchor.left, window.innerWidth - width - 16))
  const originX = Math.max(12, Math.min(width - 12, anchor.left + anchor.width / 2 - left))

  useEffect(() => {
    if (!open) return
    const onResize = () => onClose()
    window.addEventListener('resize', onResize)
    return () => window.removeEventListener('resize', onResize)
  }, [open, onClose])

  return (
    <>
      <div className={cx('fixed inset-0 z-50', !open && 'pointer-events-none')} onClick={onClose} />
      <div
        role="dialog"
        aria-label="原文溯源预览"
        aria-hidden={!open || undefined}
        className={cx(
          'fixed z-[51] max-h-[65vh] overflow-y-auto rounded-[10px] border border-line-strong bg-card px-3.5 py-3 shadow-[0_8px_24px_#15262a24]',
          !open && 'pointer-events-none',
          below
            ? (open ? 'animate-popover-in-down' : 'animate-popover-out-down')
            : (open ? 'animate-popover-in-up' : 'animate-popover-out-up'),
        )}
        style={{
          width,
          left,
          transformOrigin: `${originX}px ${below ? '0px' : '100%'}`,
          ...(below ? { top: anchor.bottom + 8 } : { bottom: window.innerHeight - anchor.top + 8 }),
        }}
      >
        {query.data ? (() => {
          const s = query.data
          return (
            <div className="animate-fade-in space-y-2">
              <div className="flex items-center justify-between gap-2">
                <p className="flex min-w-0 items-center gap-1.5">
                  {s.location && <Icon name={({ wechat: 'chat', recording: 'mic', memo: 'note', card: 'folder', product: 'file' } as const)[s.location.category]} />}
                  <b className="shrink-0">{s.title}</b>
                  <span className="truncate text-[11px] text-mute">{s.fileLabel}</span>
                </p>
                <button
                  type="button"
                  aria-label="关闭"
                  className="rounded p-0.5 text-mute transition-colors duration-150 hover:bg-soft hover:text-ink active:scale-95"
                  onClick={onClose}
                >
                  ✕
                </button>
              </div>
              <div className="rounded-md bg-brand-soft px-2.5 py-2">
                <p className="mb-1 text-[11px] font-bold">
                  {s.time && <span className="mr-1.5 text-brand">[{s.time}]</span>}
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
                    className="max-lg:hidden"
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
          )
        })() : query.error ? (
          <p role="alert" className="animate-fade-in py-2 text-center text-danger">{query.error.message}</p>
        ) : (
          <div role="status" aria-label="加载原文中" className="animate-pulse space-y-2 py-0.5 motion-reduce:animate-none">
            <div className="flex items-center justify-between gap-2">
              <div className="h-3.5 w-36 rounded bg-fill" />
              <div className="size-4 rounded bg-fill" />
            </div>
            <div className="space-y-1.5 rounded-md bg-soft px-2.5 py-2">
              <div className="h-3 w-24 rounded bg-fill" />
              <div className="h-3 w-full rounded bg-fill" />
              <div className="h-3 w-4/5 rounded bg-fill" />
            </div>
          </div>
        )}
      </div>
    </>
  )
}

function DraftModal({ editor, ...shell }: { editor: Editor; open: boolean; hidden: boolean; onClose: () => void }) {
  return 'id' in editor
    ? <SavedDraft id={editor.id} {...shell} />
    : <DraftForm draft={{ id: '', title: '写外发内容', badge: null, context: [], ...editor }} {...shell} />
}

function SavedDraft({ id, open, hidden, onClose }: { id: string; open: boolean; hidden: boolean; onClose: () => void }) {
  const query = useDraft(id)
  if (query.data) return <DraftForm draft={query.data} open={open} hidden={hidden} onClose={onClose} />
  return (
    <Modal label="外发内容" title="草稿" open={open} hidden={hidden} onClose={onClose}>
      <Query query={query}>{() => null}</Query>
    </Modal>
  )
}

const control = 'block w-full rounded-lg border border-line-strong bg-card px-3 text-xs/5 transition-[border-color,box-shadow,background-color] duration-150 focus:border-brand focus:ring-2 focus:ring-brand-soft focus:outline-none'

const levels = { block: '拦截', reminder: '提醒', confirm: '待人工确认' }
const bases = { red_line: '红线', commitment: '林可的承诺', inference: '推断', keyword: '关键词' }

function HighlightedText({ text, issues }: { text: string; issues: CheckIssue[] }) {
  const chars = Array.from(text)
  const boundaries = [...new Set([0, chars.length, ...issues.flatMap((item) => [item.start, item.end])])].sort((a, b) => a - b)
  return (
    <p aria-label="已标注的外发内容" className="rounded-md bg-card px-2.5 py-2 whitespace-pre-wrap [overflow-wrap:anywhere]">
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

function CheckReport({ report, text, onAdopt }: { report: CheckResult; text: string; onAdopt: (item: CheckIssue) => void }) {
  const { status, issues, reason, routingReminder } = report
  const blocks = issues.filter((item) => item.level === 'block').length
  const [tone, title] = status === 'keywords' ? ['warn', 'AI 语义检查未完成，以下仅为关键词结果'] as const
    : blocks ? ['danger', `发送前把关（拦截 ${blocks} 项）`] as const
    : issues.length ? ['warn', `发送前把关（提醒 ${issues.length} 项）`] as const
    : ['success', '发送前把关'] as const

  return (
    <div aria-live="polite" className="animate-surface-in">
      <Notice tone={tone} title={title}>
        {status === 'keywords' && reason && <p>{reason}</p>}
        {status === 'complete' && issues.length === 0 && (
          <p>
            <span className="animate-check-pop inline-block text-success">✓</span> 未发现问题
          </p>
        )}
        {routingReminder && (
          <div className="flex flex-wrap items-center gap-2">
            <Chip tone="warn" raised>推断</Chip>
            <p>{routingReminder.reason}</p>
            <SourceChips sources={routingReminder.sources} />
          </div>
        )}
        {issues.length > 0 && <HighlightedText text={text} issues={issues} />}
        {issues.map((item, index) => (
          <div
            key={`${item.ruleId}-${item.start}-${item.end}-${item.level}`}
            style={{ animationDelay: `${Math.min(index, 4) * 45}ms` }}
            className="animate-card-in space-y-1.5 rounded-md bg-card px-2.5 py-2"
          >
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
                <Button onClick={() => onAdopt(item)}>采用改法</Button>
              </div>
            )}
          </div>
        ))}
      </Notice>
    </div>
  )
}

function DraftForm({ draft, open, hidden, onClose }: { draft: Draft; open: boolean; hidden: boolean; onClose: () => void }) {
  const { projectId = '' } = useParams()
  const { copy, toast } = useOverlay()
  const check = useCheck(projectId)
  const generate = useGenerate(projectId)
  const [content, setContent] = useState(draft.content)
  const [route, setRoute] = useState(draft.route)
  const [purpose, setPurpose] = useState('')
  const [generated, setGenerated] = useState(false)
  const [flashing, setFlashing] = useState(false)
  const flashTimer = useRef(0)
  const latestPurpose = useRef(purpose)
  const [result, setResult] = useState<{ version: number; report: CheckResult } | null>(null)
  const version = useRef(0)
  const busy = check.isPending || generate.isPending
  const valid = result?.version === version.current
  const report = valid ? result.report : null
  const blocked = report?.issues.some((item) => item.level === 'block')

  useEffect(() => () => window.clearTimeout(flashTimer.current), [])

  const triggerFlash = () => {
    setFlashing(false)
    window.clearTimeout(flashTimer.current)
    requestAnimationFrame(() => {
      setFlashing(true)
      flashTimer.current = window.setTimeout(() => setFlashing(false), 680)
    })
  }

  const changeText = (text: string) => {
    version.current += 1
    setContent(text)
  }

  const fillExample = (example: (typeof EXAMPLES)[number]) => {
    const own = content.trim() && !EXAMPLES.some((item) => item.content === content)
    if (own && !window.confirm('用示例替换当前内容？')) return
    changeText(example.content)
    setRoute(example.route)
    setResult(null)
    triggerFlash()
  }

  const adopt = (item: CheckIssue) => {
    if (!valid || item.replacement === null) return
    const chars = Array.from(content)
    changeText(chars.slice(0, item.start).join('') + item.replacement + chars.slice(item.end).join(''))
    triggerFlash()
  }

  const runCheck = () => {
    if (!route || busy) return
    const checkedVersion = version.current
    check.mutate({ route, text: content }, {
      onSuccess: (report) => setResult({ report, version: checkedVersion }),
    })
  }

  const runGeneration = () => {
    if (!route || busy || !purpose.trim()) return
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
        triggerFlash()
      },
    })
  }

  const contentLabel = generated ? 'AI 已生成草稿（可直接编辑微调）'
    : draft.id ? '预先整理的草稿（可直接编辑微调）' : '外发内容'

  return (
    <Modal
      label="外发内容"
      title={draft.title}
      open={open}
      hidden={hidden}
      onClose={onClose}
      badge={route
        ? <Chip tone="private">{ROUTES.find(([value]) => value === route)![1]}</Chip>
        : draft.badge && <TagChip tag={draft.badge} />}
      footnote={route ? '确认无误后复制发送' : '复制后直接粘贴发送即可'}
      actions={(
        <>
          <Button size="md" onClick={onClose}>取消</Button>
          {route && (
            <Button size="md" onClick={runCheck} disabled={busy || !content.trim()}>
              {check.isPending ? <><Spinner className="size-3" />检查中…</> : '检查'}
            </Button>
          )}
          <Button size="md" variant="primary" disabled={!content.trim()} onClick={() => void copy(content)}>
            <Icon name="copy" className="size-[13px]" />
            {blocked ? '仍要复制' : route ? '复制话术' : '一键复制话术'}
          </Button>
        </>
      )}
    >
      {route && (
        <form className="flex shrink-0 flex-wrap items-end gap-2" onSubmit={(e) => { e.preventDefault(); runGeneration() }}>
          <Field label="去向" className="w-[156px]">
            <Select
              size="md"
              ariaLabel="去向"
              value={route}
              options={ROUTE_OPTIONS}
              onChange={(next) => {
                version.current += 1
                setRoute(next)
              }}
              className="w-full"
            />
          </Field>
          <Field label="沟通目的" className="min-w-[180px] flex-1">
            <input className={cx(control, 'h-8')} value={purpose} onChange={(e) => {
              latestPurpose.current = e.target.value
              setPurpose(e.target.value)
            }} />
          </Field>
          <Button size="md" type="submit" className="h-8" disabled={busy || !purpose.trim()}>
            {generate.isPending ? <><Spinner className="size-3" />起草中…</> : 'AI 起草'}
          </Button>
        </form>
      )}
      {!draft.id && (
        <div className="flex shrink-0 flex-wrap items-center gap-1.5">
          <span className="text-mute">填入示例</span>
          {EXAMPLES.map((example) => (
            <Button key={example.label} onClick={() => fillExample(example)}>{example.label}</Button>
          ))}
          <p className="w-full text-[11px]/4 text-mute">填入后点「检查」。报价那条把去向改成经贺旭转给袁工，可对比结果。</p>
        </div>
      )}
      {generate.error && <p role="alert" className="animate-fade-in text-danger">{generate.error.message}</p>}
      {draft.context.length > 0 && (
        <Notice title="已附带上下文（预先整理）">
          {draft.context.map((item) => (
            <p key={item.source.id}>
              <span className="text-success">✓</span> {item.lead}{' '}
              <SourceLink source={item.source} />
              {item.text}
            </p>
          ))}
        </Notice>
      )}
      {check.error && <p role="alert" className="animate-fade-in text-danger">{check.error.message}</p>}
      {result && !valid && <p role="status" className="animate-surface-in shrink-0 rounded-lg bg-warn-soft px-3 py-2">内容或去向已更改，旧结果已失效。请重新检查。</p>}
      {report && <CheckReport report={report} text={content} onAdopt={adopt} />}
      {route && !result && (
        <Notice title="发送前把关">
          <p className="flex items-center gap-1.5 text-mute">
            {check.isPending
              ? <><Spinner className="size-3 text-brand" /><span className="animate-thinking-pulse">正在对照红线…</span></>
              : '尚未检查。点「检查」后在这里显示结果。'}
          </p>
        </Notice>
      )}
      <Field label={contentLabel}>
        <textarea
          autoFocus={!draft.content}
          value={content}
          onChange={(e) => changeText(e.target.value)}
          className={cx(control, 'field-sizing-content max-h-64 min-h-[102px] resize-none py-2.5', flashing && 'animate-field-flash')}
        />
      </Field>
    </Modal>
  )
}
