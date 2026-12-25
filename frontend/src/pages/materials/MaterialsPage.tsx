import { NavLink, Outlet, useLocation, useParams } from 'react-router'
import { useMaterials } from '../../api/hooks'
import { Icon, type IconName } from '../../components/icons'
import { Button, cx, Query } from '../../components/ui'
import { useFileUpload } from '../../components/useFileUpload'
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
  const files = useFileUpload(projectId)
  const onRecording = useLocation().pathname.endsWith('/recording')

  return (
    <div className="flex min-h-full flex-col gap-3.5 px-6 pt-4.5 pb-5">
      <Query query={query}>
        {(list) => (
          <>
            <div className="flex items-center justify-between">
              <nav className="flex gap-1">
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
              <Button variant={onRecording ? 'primary' : 'outline'} onClick={() => files.pick()}>
                {onRecording ? '+ 上传录音 / 导入资料' : '+ 导入资料'}
              </Button>
              {files.input}
            </div>
            <Outlet />
          </>
        )}
      </Query>
    </div>
  )
}
