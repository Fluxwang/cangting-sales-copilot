import { NavLink, Outlet, useLocation, useNavigate, useParams } from 'react-router'
import { useMe, useProjects } from '../api/hooks'
import type { AssistantContext } from '../types/api'
import { AssistantSidebar } from './AssistantSidebar'
import { OverlayProvider } from './overlay'
import { cx } from './ui'

function useAssistantContext(): AssistantContext {
  const [, , , section, category] = useLocation().pathname.split('/')
  if (section === 'people') return 'people'
  if (section === 'materials') return (category as AssistantContext | undefined) ?? 'recording'
  return 'follow_up'
}

export function AppLayout() {
  const { projectId = '' } = useParams()
  const context = useAssistantContext()

  return (
    <OverlayProvider>
      <div className="flex h-screen flex-col">
        <Header projectId={projectId} />
        <div className="flex min-h-0 flex-1">
          <main className="min-w-0 flex-1 overflow-y-auto">
            <Outlet />
          </main>
          <AssistantSidebar key={`${projectId}/${context}`} projectId={projectId} context={context} />
        </div>
      </div>
    </OverlayProvider>
  )
}

const time = new Intl.DateTimeFormat('zh-CN', { hour: '2-digit', minute: '2-digit', hour12: false, timeZone: 'Asia/Shanghai' })

function Header({ projectId }: { projectId: string }) {
  const projects = useProjects()
  const me = useMe()
  const navigate = useNavigate()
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
        <select
          aria-label="切换项目"
          value={projectId}
          onChange={(e) => navigate(`/projects/${e.target.value}/follow-up`)}
          className="field-sizing-content rounded-md bg-chrome-raised px-2.5 py-1.5 text-[13px]/5 font-bold text-chrome-text"
        >
          {projects.data?.map((p) => <option key={p.id} value={p.id}>{p.name}</option>)}
        </select>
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
            <span className="text-chrome-online">●</span> 已与手机飞书同步 · {time.format(new Date(project.syncedAt))}
          </span>
        )}
        {me.data && (
          <span className="rounded-[14px] bg-chrome-raised px-2.5 py-1 font-medium text-chrome-text">{me.data.name} · {me.data.role}</span>
        )}
      </div>
    </header>
  )
}
