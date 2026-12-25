import { useState } from 'react'
import { NavLink, Outlet, useParams } from 'react-router'
import { useMe, useProjects, useResetDemo } from '../api/hooks'
import panelOpenIcon from '../assets/panel-right-open.svg'
import sparkleIcon from '../assets/sparkle-chrome-sm.svg'
import { AssistantSidebar } from './AssistantSidebar'
import { OverlayProvider, useOverlay } from './overlay'
import { Button, cx } from './ui'

export function AppLayout() {
  const { projectId = '' } = useParams()
  const [assistantOpen, setAssistantOpen] = useState(true)

  return (
    <OverlayProvider>
      <div className="flex min-h-screen flex-col items-center justify-center gap-2 bg-card px-6 text-center min-[1280px]:hidden">
        <h1 className="text-lg font-bold">请用电脑访问</h1>
        <p className="text-sub">澜析的演示需要更宽的屏幕。</p>
      </div>
      <div className="hidden h-screen min-[1280px]:flex">
        <div className="flex min-w-0 flex-1 flex-col">
          <Header projectId={projectId} assistantOpen={assistantOpen} onExpandAssistant={() => setAssistantOpen(true)} />
          <main className="min-h-0 flex-1 overflow-y-auto">
            <Outlet />
          </main>
          <ResumeBar />
        </div>
        <AssistantSidebar
          projectId={projectId}
          open={assistantOpen}
          onCollapse={() => setAssistantOpen(false)}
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

function Header({ projectId, assistantOpen, onExpandAssistant }: {
  projectId: string
  assistantOpen: boolean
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
    <header className="flex h-14 shrink-0 items-center justify-between bg-chrome pr-5 pl-6">
      <div className="flex h-full items-center gap-5">
        <div className="flex items-center gap-2">
          <span className="size-6 rounded-md bg-chrome-accent" />
          <span className="text-[15px] font-bold text-chrome-text">澜析</span>
        </div>
        <span className="h-[18px] w-px bg-chrome-raised" />
        {project && <span className="rounded-md bg-chrome-raised px-2.5 py-1.5 text-[13px]/5 font-bold text-chrome-text">{project.name}</span>}
        <nav className="flex h-full gap-6">
          {tabs.map(([path, label]) => (
            <NavLink
              key={path}
              to={`/projects/${projectId}/${path}`}
              className={({ isActive }) =>
                cx('flex items-center border-b-2 pt-0.5 text-sm', isActive ? 'border-chrome-accent font-bold text-chrome-text' : 'border-transparent font-medium text-chrome-sub hover:text-chrome-text')
              }
            >
              {label}
            </NavLink>
          ))}
        </nav>
      </div>
      <div className="flex items-center gap-3">
        {project && (
          <span className="px-2 py-0.5 text-[11px]/4 font-medium text-chrome-sub">
            <span className="text-chrome-online">●</span> 资料截至 {formatCutoff(project.materialsAsOf)}
          </span>
        )}
        {me.data && (
          <span className="rounded-[14px] bg-chrome-raised px-2.5 py-1 font-medium text-chrome-text">{me.data.name} · {me.data.role}</span>
        )}
        <button
          type="button"
          disabled={reset.isPending}
          onClick={() => {
            if (window.confirm('重置当前访客的待办、线索、说话人和对话？')) {
              reset.mutate(undefined, { onSuccess: () => toast('已重置演示'), onError: (e) => toast(e.message) })
            }
          }}
          className="rounded-md bg-chrome-raised px-2.5 py-1 text-chrome-text hover:bg-brand"
        >
          重置演示
        </button>
        {!assistantOpen && (
          // 只在点击「收起」后出现，autoFocus 让键盘焦点接着落在这里
          <button
            type="button"
            autoFocus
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
