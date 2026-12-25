import { useParams } from 'react-router'
import { useConvertLead, useFollowUp, useToggleTodo, useTodos } from '../api/hooks'
import { Icon } from '../components/icons'
import { SourceChips, useOverlay } from '../components/overlay'
import { Button, Card, Chip, cx, Query, TagChip } from '../components/ui'
import { toneIcon, toneSoft, toneText } from '../lib/tone'
import type { FollowUp, Todo, TodoGroup, Track } from '../types/api'

export function FollowUpPage() {
  const { projectId = '' } = useParams()
  const followUp = useFollowUp(projectId)
  const todos = useTodos(projectId)

  return (
    <div className="flex min-h-full items-stretch gap-5 px-6 py-5">
      <div className="min-w-0 flex-1 space-y-4">
        <Query query={followUp}>{(data) => <Overview data={data} projectId={projectId} />}</Query>
      </div>
      <Card className="w-[336px] shrink-0 p-4">
        <Query query={todos}>{(groups) => <TodoList groups={groups} projectId={projectId} />}</Query>
      </Card>
    </div>
  )
}

function Overview({ data, projectId }: { data: FollowUp; projectId: string }) {
  const convert = useConvertLead(projectId)
  const single = data.tracks.length === 1

  return (
    <>
      {data.alerts.length > 0 && (
        <Card className="space-y-2.5 px-4 py-3.5">
          <div className="flex items-center justify-between">
            <h2 className="text-sm font-bold">最新变动与风险提醒</h2>
            <span className="text-[11px] text-mute">{data.alertsNote}</span>
          </div>
          {data.alerts.map((alert) => (
            <div key={alert.id} className="flex items-start gap-2.5">
              <TagChip tag={alert.tag} />
              <p className="flex-1 text-sub">{alert.text}</p>
              <SourceChips sources={alert.sources} />
            </div>
          ))}
        </Card>
      )}
      {data.statusNote && (
        <Card className="flex items-center gap-2.5 px-4 py-3">
          <Chip tone="neutral">信息正常</Chip>
          <p>{data.statusNote}</p>
        </Card>
      )}

      <div className="flex items-center justify-between">
        <h2 className="text-sm font-bold">当前推进主线 ({data.tracks.length})</h2>
        <span className="text-[11px] text-mute">{data.trackHint}</span>
      </div>
      <div className={cx('grid items-start gap-4', !single && 'grid-cols-2')}>
        {data.tracks.map((track) => <TrackCard key={track.id} track={track} wide={single} />)}
      </div>

      {data.leads.map((lead) => (
        <Card key={lead.id} className="flex items-center justify-between gap-3 px-4 py-3">
          <div className="flex items-center gap-2.5">
            <Chip tone="neutral">潜在新线索</Chip>
            <p className="font-medium text-sub">{lead.text}</p>
          </div>
          <Button disabled={lead.converted || convert.isPending} onClick={() => convert.mutate(lead.id)}>
            {lead.converted ? '已转为新项目' : '+ 转为新项目'}
          </Button>
        </Card>
      ))}
    </>
  )
}

function TrackCard({ track, wide }: { track: Track; wide: boolean }) {
  const { warning } = track
  return (
    <Card className={cx('flex flex-col gap-3', wide ? 'p-4.5' : 'p-4')}>
      <div className={cx('flex gap-1.5', wide ? 'items-center justify-between' : 'flex-col items-start')}>
        <h3 className={cx('font-bold', wide ? 'text-base' : 'text-[15px]/[22px]')}>{track.title}</h3>
        <TagChip tag={track.badge} />
      </div>
      <div className="flex items-center justify-between gap-2 rounded-md bg-soft px-2.5 py-1.5">
        <span className="text-[11px] text-sub">{track.keyFact.label}</span>
        <b className={toneText[track.keyFact.tone]}>{track.keyFact.value}</b>
      </div>
      <h4 className="font-bold">{track.pointsTitle}</h4>
      <ul className="space-y-1.5 text-sub">
        {track.points.map((point) => <li key={point}>•&nbsp; {point}</li>)}
      </ul>
      {warning && (
        <div className={cx('rounded-md px-2.5 py-2 text-[11px]/[17px]', toneSoft[warning.tone])}>
          <p className="mb-1 flex items-center gap-1 font-bold"><Icon name={toneIcon[warning.tone]!} />{warning.title}</p>
          <p className={warning.tone === 'danger' ? 'text-danger-deep' : 'text-ink'}>{warning.text}</p>
        </div>
      )}
      {track.sources.length > 0 && (
        <div className="flex flex-wrap items-center gap-1.5">
          <span className="text-[10px] text-sub">原文溯源：</span>
          <SourceChips sources={track.sources} />
        </div>
      )}
    </Card>
  )
}

function TodoList({ groups, projectId }: { groups: TodoGroup[]; projectId: string }) {
  const pending = groups.flatMap((g) => g.items).filter((t) => !t.done).length
  return (
    <div className="space-y-3.5">
      <div className="flex items-center justify-between">
        <h2 className="text-[15px]/[23px] font-bold">待办清单</h2>
        <Chip tone="neutral">{pending} 项待处理</Chip>
      </div>
      {groups.map((group) => (
        <section key={group.id} className="space-y-2">
          {group.label && (
            <h3 className={cx('flex items-center gap-1 text-[11px]/[17px] font-bold', group.tone === 'neutral' ? 'text-sub' : toneText[group.tone])}>
              {group.tone === 'warn' && <Icon name="alert" />}
              {group.label}
            </h3>
          )}
          {group.items.map((todo) => (
            <TodoItem key={todo.id} todo={todo} urgent={group.tone === 'warn'} projectId={projectId} />
          ))}
        </section>
      ))}
    </div>
  )
}

function TodoItem({ todo, urgent, projectId }: { todo: Todo; urgent: boolean; projectId: string }) {
  const toggle = useToggleTodo(projectId)
  const { openDraft, toast } = useOverlay()
  // 请求进行中先按目标状态显示，失败后自动回到服务端状态
  const done = toggle.isPending ? toggle.variables.done : todo.done

  return (
    <div className={cx('space-y-1.5 rounded-lg p-2.5', urgent && !done ? 'bg-warn-soft' : 'bg-soft')}>
      <label className="flex cursor-pointer items-start gap-2">
        <input
          type="checkbox"
          checked={done}
          disabled={toggle.isPending}
          onChange={(e) => toggle.mutate({ id: todo.id, done: e.target.checked }, { onError: (err) => toast(err.message) })}
          className="mt-0.5 size-[15px] shrink-0 accent-success"
        />
        <span className={cx('text-xs/[18px]', done ? 'text-mute line-through' : 'font-bold')}>{todo.title}</span>
      </label>
      <p className="text-[11px]/4 text-sub">{todo.description}</p>
      {todo.action && todo.draftId && !done && (
        <div className="flex justify-end">
          <Button variant={todo.action === 'copy' ? 'primary' : 'outline'} onClick={() => openDraft(todo.draftId!)}>
            {todo.action === 'copy' ? '复制话术' : '防雷核对 & 复制'}
          </Button>
        </div>
      )}
    </div>
  )
}
