import { useRef, useState, type ReactNode } from 'react'
import { useProjects } from '../../api/hooks'
import boardIcon from '../../assets/tab-board.svg'
import assistantIcon from '../../assets/tab-assistant.svg'
import { cx } from '../../components/ui'
import { timeParts } from '../../lib/time'
import { AssistantTab } from './AssistantTab'
import { BoardTab } from './BoardTab'

const TABS = [
  ['board', '看板', boardIcon],
  ['assistant', 'AI 助手', assistantIcon],
] as const

type TabId = (typeof TABS)[number][0]

/** 手机端只有「看板」和「AI 助手」两个 Tab。两个页面都保持挂载，切换时不丢输入和滚动位置 */
export function MobileShell({ projectId, resumeBar }: { projectId: string; resumeBar: ReactNode }) {
  const project = useProjects().data?.find((p) => p.id === projectId)
  const [tab, setTab] = useState<TabId>('board')
  const [restOpen, setRestOpen] = useState(false)
  const board = useRef<HTMLElement>(null)
  const asOf = project && timeParts(project.materialsAsOf)

  const showRestTodos = () => {
    setRestOpen(true)
    setTab('board')
    requestAnimationFrame(() => board.current?.scrollTo({ top: 0 }))
  }

  return (
    <div className="flex h-dvh flex-col overflow-hidden">
      <header className="flex shrink-0 items-center justify-between gap-2 border-b border-line bg-card px-4 pt-[calc(env(safe-area-inset-top)+12px)] pb-2.5">
        <div className="flex min-w-0 items-center gap-2">
          <span className="size-[22px] shrink-0 rounded-[5px] bg-brand" />
          {project && <h1 className="truncate rounded-md border border-line bg-canvas px-2 py-1 text-[13px]/[19px] font-bold">{project.name}</h1>}
        </div>
        {asOf && (
          <span className="shrink-0 rounded-[5px] bg-fill px-2 py-0.5 text-[11px]/4 font-medium text-sub">
            <span className="text-success">●</span> 资料截至 {asOf.hour}:{asOf.minute}
          </span>
        )}
      </header>

      <main ref={board} className={cx('min-h-0 flex-1 overflow-y-auto', tab === 'board' ? 'animate-tab-in' : 'hidden')}>
        <BoardTab projectId={projectId} restOpen={restOpen} onToggleRest={() => setRestOpen((v) => !v)} />
      </main>
      <AssistantTab
        projectId={projectId}
        active={tab === 'assistant'}
        onShowBoard={() => setTab('board')}
        onShowRestTodos={showRestTodos}
      />

      {resumeBar}
      <nav className="shrink-0 border-t border-line bg-card px-4 pt-2 pb-[calc(env(safe-area-inset-bottom)+8px)]">
        <div className="mx-auto flex max-w-[560px] gap-3">
          {TABS.map(([id, label, icon]) => (
            <button
              key={id}
              type="button"
              aria-current={tab === id ? 'page' : undefined}
              onClick={() => setTab(id)}
              className={cx(
                'relative flex min-h-11 flex-1 flex-col items-center justify-center gap-[3px] text-[11px]/[14px] transition-[color,transform] duration-150 ease-smooth active:scale-95',
                tab === id ? 'font-bold text-brand' : 'font-medium text-mute',
              )}
            >
              <span
                aria-hidden="true"
                className={cx(
                  'pointer-events-none absolute top-0 h-0.5 w-8 rounded-full bg-brand transition-[transform,opacity] duration-200 ease-smooth',
                  tab === id ? 'scale-x-100 opacity-100' : 'scale-x-0 opacity-0',
                )}
              />
              <span
                aria-hidden="true"
                className={cx('size-[18px] bg-current transition-transform duration-150 ease-smooth', tab === id && 'scale-105')}
                style={{ maskImage: `url("${icon}")`, WebkitMaskImage: `url("${icon}")`, maskSize: '100% 100%', WebkitMaskSize: '100% 100%' }}
              />
              {label}
            </button>
          ))}
        </div>
      </nav>
    </div>
  )
}
