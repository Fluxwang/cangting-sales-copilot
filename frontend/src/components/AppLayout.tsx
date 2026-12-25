import { useCallback, useEffect, useRef, useState, type RefObject } from 'react'
import { NavLink, Outlet, useParams } from 'react-router'
import { useMe, useProjects, useResetDemo } from '../api/hooks'
import panelOpenIcon from '../assets/panel-right-open.svg'
import sparkleIcon from '../assets/sparkle-chrome-sm.svg'
import { AssistantSidebar } from './AssistantSidebar'
import { OverlayProvider, useOverlay } from './overlay'
import { Button, cx } from './ui'

const DOCKED_QUERY = '(min-width: 1360px)'

export function AppLayout() {
  const { projectId = '' } = useParams()
  const [isDocked, setIsDocked] = useState(() => window.matchMedia(DOCKED_QUERY).matches)
  const [assistantOpen, setAssistantOpen] = useState(() => window.matchMedia(DOCKED_QUERY).matches)
  const expandBtnRef = useRef<HTMLButtonElement>(null)

  useEffect(() => {
    const mq = window.matchMedia(DOCKED_QUERY)
    const onChange = (e: MediaQueryListEvent) => {
      setIsDocked(e.matches)
      if (!e.matches) setAssistantOpen(false)
    }
    mq.addEventListener('change', onChange)
    return () => mq.removeEventListener('change', onChange)
  }, [])

  const handleCollapse = useCallback(() => {
    setAssistantOpen(false)
    requestAnimationFrame(() => expandBtnRef.current?.focus())
  }, [])

  return (
    <OverlayProvider onLocate={() => { if (!isDocked) setAssistantOpen(false) }}>
      <div className="flex min-h-screen flex-col items-center justify-center gap-2 bg-card px-6 text-center lg:hidden">
        <h1 className="text-lg font-bold">请用电脑访问</h1>
        <p className="text-sub">澜析的演示需要更宽的屏幕。</p>
      </div>
      <div className="hidden h-screen overflow-hidden lg:flex">
        <div className="flex min-w-0 flex-1 flex-col">
          <Header
            projectId={projectId}
            assistantOpen={assistantOpen}
            expandBtnRef={expandBtnRef}
            onExpandAssistant={() => setAssistantOpen(true)}
          />
          <main className="@container/main min-h-0 flex-1 overflow-y-auto">
            <Outlet />
          </main>
          <ResumeBar />
        </div>
        <AssistantSidebar
          projectId={projectId}
          open={assistantOpen}
          docked={isDocked}
          onCollapse={handleCollapse}
        />
      </div>
    </OverlayProvider>
  )
}

/** 占自己的一行，不浮在页面上，避免盖住助手的发送按钮 */
function ResumeBar() {
  const { resumeEditor } = useOverlay()
  if (!resumeEditor) return null
  return (
    <div className="flex shrink-0 items-center justify-end gap-3 border-t border-line bg-card px-6 py-2">
      <span className="text-sub">外发内容还没关闭</span>
      <Button size="md" variant="primary" onClick={resumeEditor}>返回外发内容</Button>
    </div>
  )
}

const time = new Intl.DateTimeFormat('en-US', {
  month: '2-digit', day: '2-digit', hour: '2-digit', minute: '2-digit', hourCycle: 'h23', timeZone: 'Asia/Shanghai',
})
const formatCutoff = (value: string) => time.format(new Date(value)).replace(',', '')

function Header({ projectId, assistantOpen, expandBtnRef, onExpandAssistant }: {
  projectId: string
  assistantOpen: boolean
  expandBtnRef: RefObject<HTMLButtonElement | null>
  onExpandAssistant: () => void
}) {
  const projects = useProjects()
  const me = useMe()
  const reset = useResetDemo()
  const { toast } = useOverlay()
  const project = projects.data?.find((p) => p.id === projectId)

  const tabs = [
    ['follow-up', '项目跟进'],
    ['people', project ? `关键人物 (${project.peopleCount})` : '关键人物'],
    ['materials', project ? `项目资料 (${project.materialCount})` : '项目资料'],
  ] as const

  return (
    <header className="@container/header flex h-14 shrink-0 items-center justify-between gap-3 bg-chrome pr-5 pl-6">
      <div className="flex h-full min-w-0 items-center gap-3.5 @[1060px]/header:gap-5">
        <div className="flex shrink-0 items-center gap-2 whitespace-nowrap">
          <span className="size-6 rounded-md bg-chrome-accent" />
          <span className="text-[15px] font-bold text-chrome-text">澜析</span>
        </div>
        <span className="h-[18px] w-px shrink-0 bg-chrome-raised" />
        {project && <span className="shrink-0 rounded-md bg-chrome-raised px-2.5 py-1.5 text-[13px]/5 font-bold whitespace-nowrap text-chrome-text">{project.name}</span>}
        <nav className="flex h-full shrink-0 gap-4 @[1060px]/header:gap-6">
          {tabs.map(([path, label]) => (
            <NavLink
              key={path}
              to={`/projects/${projectId}/${path}`}
              className={({ isActive }) =>
                cx('flex items-center border-b-2 pt-0.5 text-sm whitespace-nowrap', isActive ? 'border-chrome-accent font-bold text-chrome-text' : 'border-transparent font-medium text-chrome-sub hover:text-chrome-text')
              }
            >
              {label}
            </NavLink>
          ))}
        </nav>
      </div>
      <div className="flex shrink-0 items-center gap-2.5 @[1060px]/header:gap-3">
        {project && (
          <span className="hidden shrink-0 px-2 py-0.5 text-[11px]/4 font-medium whitespace-nowrap text-chrome-sub @[900px]/header:inline">
            <span className="text-chrome-online">●</span> 资料截至 {formatCutoff(project.materialsAsOf)}
          </span>
        )}
        {me.data && (
          <span className="hidden shrink-0 rounded-[14px] bg-chrome-raised px-2.5 py-1 font-medium whitespace-nowrap text-chrome-text @[880px]/header:inline">{me.data.name} · {me.data.role}</span>
        )}
        <button
          type="button"
          disabled={reset.isPending}
          onClick={() => {
            if (window.confirm('重置当前访客的待办、线索、说话人和对话？')) {
              reset.mutate(undefined, { onSuccess: () => toast('已重置演示'), onError: (e) => toast(e.message) })
            }
          }}
          className="shrink-0 rounded-md bg-chrome-raised px-2.5 py-1 whitespace-nowrap text-chrome-text hover:bg-brand"
        >
          重置演示
        </button>
        {!assistantOpen && (
          <button
            ref={expandBtnRef}
            type="button"
            aria-expanded={false}
            onClick={onExpandAssistant}
            className="flex h-7 shrink-0 items-center gap-1.5 rounded-md bg-chrome-raised px-2.5 text-xs/[17px] font-medium whitespace-nowrap text-chrome-text hover:bg-brand"
          >
            <img src={sparkleIcon} alt="" className="shrink-0" />
            展开 AI 助手
            <img src={panelOpenIcon} alt="" className="shrink-0" />
          </button>
        )}
      </div>
    </header>
  )
}
