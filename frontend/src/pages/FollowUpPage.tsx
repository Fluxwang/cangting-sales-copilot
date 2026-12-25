import { useState } from 'react'
import { useParams } from 'react-router'
import { useMarkLead, useFollowUp, useToggleTodo, useTodos } from '../api/hooks'
import { Icon } from '../components/icons'
import { SourceChips, useOverlay } from '../components/overlay'
import { Button, Card, Chip, Collapsible, cx, PageContainer, Query, TagChip } from '../components/ui'
import { toneIcon, toneSoft, toneText } from '../lib/tone'
import type { FollowUp, Todo, TodoGroup, Track } from '../types/api'

export function FollowUpPage() {
  const { projectId = '' } = useParams()
  const followUp = useFollowUp(projectId)
  const todos = useTodos(projectId)

  return (
    <PageContainer
      className="flex min-h-full flex-col gap-4 px-5 py-4.5 @[960px]/main:flex-row @[960px]/main:items-stretch @[960px]/main:gap-5 @[960px]/main:px-6 @[960px]/main:py-5"
    >
      <div className="@container/overview min-w-0 flex-1 space-y-4">
        <Query query={followUp}>{(data) => <Overview data={data} projectId={projectId} />}</Query>
      </div>
      <Card className="w-full shrink-0 p-4 @[960px]/main:w-[308px] @[1160px]/main:w-[336px]">
        <Query query={todos}>{(groups) => <TodoList groups={groups} projectId={projectId} />}</Query>
      </Card>
    </PageContainer>
  )
}

function Overview({ data, projectId }: { data: FollowUp; projectId: string }) {
  const mark = useMarkLead(projectId)
  const { toast } = useOverlay()
  const single = data.tracks.length === 1

  return (
    <>
      {data.alerts.length > 0 && (
        <Card className="space-y-2.5 px-4 py-3.5">
          <div className="flex flex-wrap items-center justify-between gap-x-3 gap-y-1">
            <h2 className="text-sm font-bold">最新变动与风险提醒</h2>
            <span className="text-[11px] text-mute">{data.alertsNote}</span>
          </div>
          {data.alerts.map((alert) => (
            <div key={alert.id} className="flex flex-col gap-1.5 @[780px]/overview:flex-row @[780px]/overview:items-start @[780px]/overview:gap-2.5">
              <div className="flex min-w-0 flex-1 items-start gap-2.5">
                <TagChip tag={alert.tag} />
                <p className="min-w-0 flex-1 text-sub">{alert.text}</p>
              </div>
              <div className="flex flex-wrap gap-1 @[780px]/overview:max-w-[36%] @[780px]/overview:justify-end">
                <SourceChips sources={alert.sources} />
              </div>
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

      <div className="flex flex-wrap items-center justify-between gap-x-3 gap-y-1">
        <h2 className="text-sm font-bold">当前推进主线 ({data.tracks.length})</h2>
        <span className="text-[11px] text-mute">{data.trackHint}</span>
      </div>
      <div className={cx('grid grid-cols-1 items-start gap-4', !single && '@[600px]/overview:grid-cols-2')}>
        {data.tracks.map((track, index) => (
          <div key={track.id} className="animate-card-in" style={{ animationDelay: `${index * 45}ms` }}>
            <TrackCard track={track} wide={single} />
          </div>
        ))}
      </div>

      {data.leads.map((lead) => (
        <Card key={lead.id} className="flex flex-wrap items-center justify-between gap-3 px-4 py-3">
          <div className="flex min-w-0 flex-1 items-start gap-2.5">
            <Chip tone="neutral">潜在新线索</Chip>
            <div className="space-y-1.5">
              <p className="font-medium text-sub">{lead.text}</p>
              <div className="flex flex-wrap gap-1.5"><SourceChips sources={lead.sources} /></div>
            </div>
          </div>
          <Button disabled={mark.isPending} onClick={() => mark.mutate(
            { id: lead.id, marked: !lead.marked }, { onError: (e) => toast(e.message) },
          )}>
            {lead.marked ? '取消待跟进' : '标记为待跟进'}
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
      <div className="flex flex-wrap items-center justify-between gap-2 rounded-md bg-soft px-2.5 py-1.5">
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
  const { compose } = useOverlay()
  const pending = groups.flatMap((g) => g.items).filter((t) => !t.done).length
  return (
    <div className="space-y-3.5">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <h2 className="text-[15px]/[23px] font-bold">待办清单</h2>
        <div className="flex items-center gap-2">
          <Chip tone="neutral">{pending} 项待处理</Chip>
          <Button variant="primary" onClick={() => compose()}>写外发内容</Button>
        </div>
      </div>
      {groups.map((group) => group.id === 'auto' ? (
        <AutoTodoGroup key={group.id} group={group} projectId={projectId} />
      ) : (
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

function AutoTodoGroup({ group, projectId }: { group: TodoGroup; projectId: string }) {
  const [open, setOpen] = useState(false)
  return (
    <div className="rounded-md bg-soft p-2.5">
      <button
        type="button"
        aria-expanded={open}
        onClick={() => setOpen((v) => !v)}
        className="flex w-full items-center justify-between gap-2 text-left font-bold text-mute transition-colors duration-150 hover:text-sub"
      >
        <span>{group.label} · {group.items.filter((item) => item.done).length} 项</span>
        <Icon name="chevronDown" className={cx('size-3.5 transition-transform duration-200 ease-smooth motion-reduce:transition-none', open && 'rotate-180')} />
      </button>
      <Collapsible open={open}>
        <div className="space-y-2 pt-2">
          {group.items.map((todo) => <TodoItem key={todo.id} todo={todo} urgent={false} projectId={projectId} />)}
        </div>
      </Collapsible>
    </div>
  )
}

export function TodoItem({ todo, urgent, projectId }: { todo: Todo; urgent: boolean; projectId: string }) {
  const toggle = useToggleTodo(projectId)
  const { openDraft, toast } = useOverlay()
  // 请求进行中先按目标状态显示，失败后自动回到服务端状态
  const done = toggle.isPending ? toggle.variables.done : todo.done

  return (
    <div className={cx('space-y-1.5 rounded-lg p-2.5 transition-colors duration-200 ease-smooth', urgent && !done ? 'bg-warn-soft' : 'bg-soft')}>
      <div className="flex items-start justify-between gap-2">
        <label className="flex cursor-pointer items-start gap-2">
          <input
            type="checkbox"
            checked={done}
            disabled={toggle.isPending}
            onChange={(e) => toggle.mutate({ id: todo.id, done: e.target.checked }, { onError: (err) => toast(err.message) })}
            className="mt-0.5 size-[15px] shrink-0 accent-success transition-transform duration-150 active:scale-90"
          />
          <span className={cx('text-xs/[18px] transition-colors duration-200', done ? 'text-mute line-through' : 'font-bold')}>{todo.title}</span>
        </label>
        {todo.draftId && !done && <Button className="shrink-0" onClick={() => openDraft(todo.draftId!)}>打开草稿</Button>}
      </div>
      <p className="text-[11px]/4 text-sub">{todo.description}</p>
      <div className="flex flex-wrap gap-1"><SourceChips sources={todo.sources} /></div>
    </div>
  )
}
