import { NavLink, Outlet, useLocation, useParams } from 'react-router'
import { useMaterials } from '../../api/hooks'
import { Icon, type IconName } from '../../components/icons'
import { cx, PageContainer, Query } from '../../components/ui'
import { useSlidingIndicator } from '../../lib/motion'
import type { MaterialCategory } from '../../types/api'

const LABELS: Record<MaterialCategory, { icon: IconName; label: string }> = {
  recording: { icon: 'mic', label: '录音转写' },
  wechat: { icon: 'chat', label: '微信记录' },
  memo: { icon: 'note', label: '手机便签' },
  card: { icon: 'folder', label: '原项目卡' },
  product: { icon: 'file', label: '产品说明' },
}

export function MaterialsPage() {
  const { projectId = '' } = useParams()
  const { pathname } = useLocation()
  const query = useMaterials(projectId)
  const measureKey = query.data
    ? `${pathname}|${query.data.map((m) => `${m.category}:${m.count}`).join(',')}`
    : ''
  const { containerRef: navRef, indicator } = useSlidingIndicator<HTMLElement>(measureKey)

  return (
    <PageContainer className="flex min-h-full flex-col gap-3.5 px-5 pt-4.5 pb-5 @[960px]/main:px-6">
      <Query query={query}>
        {(list) => (
          <>
            <div className="flex items-center justify-between">
              <nav ref={navRef} className="relative flex flex-wrap gap-1">
                {indicator && (
                  <span
                    aria-hidden="true"
                    className={cx(
                      'pointer-events-none absolute top-0 left-0 rounded-md border border-line bg-card shadow-[0_1px_3px_#15262a0f]',
                      indicator.animate && 'transition-[transform,width,height] duration-[220ms] ease-smooth',
                    )}
                    style={{
                      width: indicator.width,
                      height: indicator.height,
                      transform: `translate3d(${indicator.left}px, ${indicator.top}px, 0)`,
                    }}
                  />
                )}
                {list.map(({ category, count }) => (
                  <NavLink
                    key={category}
                    to={category}
                    className={({ isActive }) =>
                      cx(
                        'relative z-[1] flex items-center gap-1 rounded-md border border-transparent px-3 py-[5px] text-xs/[18px] transition-colors duration-150',
                        isActive ? 'font-bold text-ink' : 'font-medium text-sub hover:text-ink',
                      )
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
