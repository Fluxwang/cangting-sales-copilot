import { NavLink, Outlet, useParams } from 'react-router'
import { useMaterials } from '../../api/hooks'
import { Icon, type IconName } from '../../components/icons'
import { cx, PageContainer, Query } from '../../components/ui'
import type { MaterialCategory } from '../../types/api'

const LABELS: Record<MaterialCategory, { icon: IconName; label: string }> = {
  recording: { icon: 'mic', label: '录音转写' },
  wechat: { icon: 'chat', label: '微信记录' },
  memo: { icon: 'note', label: '手机便签' },
  card: { icon: 'folder', label: '原项目卡' },
}

export function MaterialsPage() {
  const { projectId = '' } = useParams()
  const query = useMaterials(projectId)

  return (
    <PageContainer size="reading" className="flex min-h-full flex-col gap-3.5 px-5 pt-4.5 pb-5 @[1160px]/main:px-6">
      <Query query={query}>
        {(list) => (
          <>
            <div className="flex items-center justify-between">
              <nav className="flex flex-wrap gap-1">
                {list.map(({ category, count }) => (
                  <NavLink
                    key={category}
                    to={category}
                    className={({ isActive }) =>
                      cx('flex items-center gap-1 rounded-md border px-3 py-[5px] text-xs/[18px]', isActive ? 'border-line bg-card font-bold shadow-[0_1px_3px_#15262a0f]' : 'border-transparent font-medium text-sub hover:text-ink')
                    }
                  >
                    <Icon name={LABELS[category].icon} />{LABELS[category].label} ({count})
                  </NavLink>
                ))}
              </nav>
            </div>
            <Outlet />
          </>
        )}
      </Query>
    </PageContainer>
  )
}
