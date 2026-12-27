import { useCallback, useEffect, useRef, useState, type RefObject } from 'react'
import { NavLink, Outlet, useLocation, useParams } from 'react-router'
import { useMe, useProjects, useResetDemo } from '../api/hooks'
import { useSlidingIndicator } from '../lib/motion'
import { useMediaQuery } from '../lib/useMediaQuery'
import { MobileShell } from '../pages/mobile/MobileShell'
import { BrandMark } from './BrandMark'
import { AssistantSidebar } from './AssistantSidebar'
import { AssistantToggle } from './AssistantToggle'
import { OverlayProvider, useOverlay } from './overlay'
import { Button, Collapsible, cx } from './ui'

const DESKTOP_QUERY = '(min-width: 1024px)'
const DOCKED_QUERY = '(min-width: 1360px)'

export function AppLayout() {
  const { projectId = '' } = useParams()
  const isDesktop = useMediaQuery(DESKTOP_QUERY)
  const [isDocked, setIsDocked] = useState(() => window.matchMedia(DOCKED_QUERY).matches)
  const [assistantOpen, setAssistantOpen] = useState(() => window.matchMedia(DOCKED_QUERY).matches)
  const expandBtnRef = useRef<HTMLButtonElement>(null)
  const collapseBtnRef = useRef<HTMLButtonElement>(null)

  useEffect(() => {
    const mq = window.matchMedia(DOCKED_QUERY)
    const onChange = (e: MediaQueryListEvent) => {
      setIsDocked(e.matches)
      if (!e.matches) setAssistantOpen(false)
    }
    mq.addEventListener('change', onChange)
    return () => mq.removeEventListener('change', onChange)
  }, [])

  // 展开和收起后把键盘焦点交给另一侧的同位置按钮
  const handleExpand = () => {
    setAssistantOpen(true)
    requestAnimationFrame(() => collapseBtnRef.current?.focus({ preventScroll: true }))
  }

  const handleCollapse = useCallback(() => {
    setAssistantOpen(false)
    requestAnimationFrame(() => expandBtnRef.current?.focus())
  }, [])

  return (
    <OverlayProvider onLocate={() => { if (!isDocked) setAssistantOpen(false) }}>
      {!isDesktop ? <MobileShell projectId={projectId} resumeBar={<ResumeBar />} /> : (
        <div className="flex h-screen overflow-hidden">
          <div className="flex min-w-0 flex-1 flex-col">
            <Header
              projectId={projectId}
              assistantOpen={assistantOpen}
              expandBtnRef={expandBtnRef}
              onExpandAssistant={handleExpand}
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
            collapseBtnRef={collapseBtnRef}
            onCollapse={handleCollapse}
          />
        </div>
      )}
    </OverlayProvider>
  )
}

/** 占自己的一行，不浮在页面上，避免盖住助手的发送按钮 */
function ResumeBar() {
  const { resumeEditor } = useOverlay()
  return (
    <Collapsible open={Boolean(resumeEditor)} className="shrink-0">
      <div className="flex items-center justify-end gap-3 border-t border-line bg-card px-6 py-2">
        <span className="text-sub">外发内容还没关闭</span>
        <Button size="md" variant="primary" onClick={resumeEditor ?? undefined}>返回外发内容</Button>
      </div>
    </Collapsible>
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
  const { pathname } = useLocation()
  const project = projects.data?.find((p) => p.id === projectId)
  const { containerRef: navRef, indicator } = useSlidingIndicator<HTMLElement>(
    `${pathname}|${project?.peopleCount ?? ''}|${project?.materialCount ?? ''}`,
  )

  const tabs = [
    ['follow-up', '项目跟进'],
    ['people', project ? `关键人物 (${project.peopleCount})` : '关键人物'],
    ['materials', project ? `项目资料 (${project.materialCount})` : '项目资料'],
  ] as const

  return (
    <header className="@container/header flex h-14 shrink-0 items-center justify-between gap-3 bg-chrome pr-5 pl-6">
      <div className="flex h-full min-w-0 items-center gap-3.5 @[1060px]/header:gap-5">
        <div className="flex shrink-0 items-center gap-2 whitespace-nowrap">
          <BrandMark onDark className="size-6" />
          <span className="text-[15px] font-bold text-chrome-text">澜析</span>
        </div>
        <span className="h-[18px] w-px shrink-0 bg-chrome-raised" />
        {project && <span className="shrink-0 rounded-md bg-chrome-raised px-2.5 py-1.5 text-[13px]/5 font-bold whitespace-nowrap text-chrome-text">{project.name}</span>}
        <nav ref={navRef} className="relative flex h-full shrink-0 gap-4 @[1060px]/header:gap-6">
          {tabs.map(([path, label]) => (
            <NavLink
              key={path}
              to={`/projects/${projectId}/${path}`}
              className={({ isActive }) =>
                cx(
                  'flex items-center border-b-2 border-transparent pt-0.5 text-sm whitespace-nowrap transition-colors duration-150',
                  isActive ? 'font-bold text-chrome-text' : 'font-medium text-chrome-sub hover:text-chrome-text',
                )
              }
            >
              {label}
            </NavLink>
          ))}
          {indicator && (
            <span
              aria-hidden="true"
              className={cx(
                'pointer-events-none absolute bottom-0 left-0 h-0.5 bg-chrome-accent',
                indicator.animate && 'transition-[transform,width] duration-[220ms] ease-smooth',
              )}
              style={{
                width: indicator.width,
                transform: `translate3d(${indicator.left}px, 0, 0)`,
              }}
            />
          )}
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
          className="shrink-0 rounded-md bg-chrome-raised px-2.5 py-1 whitespace-nowrap text-chrome-text transition-[background-color,transform] duration-150 ease-smooth hover:bg-brand active:scale-[0.97]"
        >
          重置演示
        </button>
        {!assistantOpen && <AssistantToggle ref={expandBtnRef} open={false} onClick={onExpandAssistant} />}
      </div>
    </header>
  )
}
