import { useState, type ReactNode } from 'react'
import { useDraft, useFollowUp, useMarkLead, usePeople, useProjects, useResetDemo, useTodos, useToggleTodo } from '../../api/hooks'
import { Icon } from '../../components/icons'
import { useOverlay } from '../../components/overlay'
import { Button, Card, Chip, Collapsible, cx, Query } from '../../components/ui'
import { timeParts } from '../../lib/time'
import type { FollowUp, Person, PersonRole, SourceRef, Todo, TodoGroup } from '../../types/api'
import { TodoItem } from '../FollowUpPage'

const OFF_WORK_HOUR = 17

export function BoardTab({ projectId, restOpen, onToggleRest }: {
  projectId: string
  restOpen: boolean
  onToggleRest: () => void
}) {
  const followUp = useFollowUp(projectId)
  const todos = useTodos(projectId)
  const people = usePeople(projectId)

  return (
    <div className="mx-auto flex max-w-[560px] flex-col gap-3 px-3.5 py-3">
      <Query query={todos}>
        {(groups) => <UrgentTodos groups={groups} projectId={projectId} restOpen={restOpen} onToggleRest={onToggleRest} />}
      </Query>
      <ComposeEntry />
      <Query query={followUp}>{(data) => <Changes data={data} />}</Query>
      <Query query={followUp}>{(data) => <Leads data={data} projectId={projectId} />}</Query>
      <Query query={people}>{(board) => <RedLines people={board.people} />}</Query>
      <ResetDemo />
    </div>
  )
}

function UrgentTodos({ groups, projectId, restOpen, onToggleRest }: {
  groups: TodoGroup[]
  projectId: string
  restOpen: boolean
  onToggleRest: () => void
}) {
  const project = useProjects().data?.find((p) => p.id === projectId)
  const urgent = groups.filter((g) => g.tone === 'warn').flatMap((g) => g.items)
  const rest = groups.filter((g) => g.tone !== 'warn')
  const pending = rest.filter((g) => g.id !== 'auto').flatMap((g) => g.items).filter((t) => !t.done).length
  const auto = rest.filter((g) => g.id === 'auto').flatMap((g) => g.items).filter((t) => t.done).length

  // “现在”按资料截至时间算，与演示时间一致
  const asOf = project && timeParts(project.materialsAsOf)
  const hoursLeft = asOf ? Math.round(OFF_WORK_HOUR - Number(asOf.hour) - Number(asOf.minute) / 60) : 0

  return (
    <Card className="flex flex-col gap-[9px] rounded-xl px-3.5 py-3">
      <div className="flex items-center justify-between gap-2">
        <h2 className="text-[13px]/[19px] font-bold text-warn">今天下班前 · 紧急待办</h2>
        {hoursLeft > 0 && <Chip tone="warn">距下班约 {hoursLeft}h</Chip>}
      </div>
      {urgent.map((todo) => <UrgentTodo key={todo.id} todo={todo} projectId={projectId} />)}
      <div>
        <button
          type="button"
          aria-expanded={restOpen}
          onClick={onToggleRest}
          className="flex w-full items-center justify-between gap-2 rounded-md bg-soft px-2.5 py-[7px] text-left text-[11px]/4 transition-[background-color,transform] duration-150 ease-smooth hover:bg-fill/80 active:scale-[0.99]"
        >
          <span className="text-mute">下周一 {OFF_WORK_HOUR}:00 前还有 {pending} 项 · 已自动勾销 {auto} 项</span>
          <span className="flex shrink-0 items-center gap-0.5 font-medium text-brand">
            {restOpen ? '收起' : '展开'}
            <Icon name="chevronDown" className={cx('size-3 transition-transform duration-200 ease-smooth motion-reduce:transition-none', restOpen && 'rotate-180')} />
          </span>
        </button>
        <Collapsible open={restOpen}>
          <div className="space-y-[9px] pt-[9px]">
            {rest.flatMap((g) => g.items).map((todo) => (
              <TodoItem key={todo.id} todo={todo} urgent={false} projectId={projectId} />
            ))}
          </div>
        </Collapsible>
      </div>
    </Card>
  )
}

function UrgentTodo({ todo, projectId }: { todo: Todo; projectId: string }) {
  const toggle = useToggleTodo(projectId)
  const { toast } = useOverlay()
  // 请求进行中先按目标状态显示，失败后自动回到服务端状态
  const done = toggle.isPending ? toggle.variables.done : todo.done

  return (
    <div className="flex items-center justify-between gap-2 rounded-lg border border-warn/25 bg-soft px-2.5 py-[9px]">
      <label className="flex min-w-0 flex-1 cursor-pointer items-start gap-2">
        <input
          type="checkbox"
          checked={done}
          disabled={toggle.isPending}
          onChange={(e) => toggle.mutate({ id: todo.id, done: e.target.checked }, { onError: (err) => toast(err.message) })}
          className="mt-px size-[15px] shrink-0 accent-success transition-transform duration-150 active:scale-90"
        />
        <span className="min-w-0 space-y-0.5">
          <span className={cx('block text-xs/[17px] font-bold', done && 'text-mute line-through')}>{todo.title}</span>
          <span className="block text-[11px]/4 text-mute">{todo.description}</span>
        </span>
      </label>
      {todo.draftId && !done && <DraftAction id={todo.draftId} />}
    </div>
  )
}

/** 对内草稿可以直接复制；外发内容要先打开，经过发送前把关 */
function DraftAction({ id }: { id: string }) {
  // 提前取回草稿，点击时才能同步写剪贴板（iOS Safari 要求在手势内完成）
  const draft = useDraft(id).data
  const { openDraft, copy } = useOverlay()
  const internal = draft?.route === null

  return (
    <div className="flex shrink-0 flex-col items-center gap-1">
      <Button
        variant="primary"
        className="h-7 rounded-md!"
        disabled={!draft}
        onClick={() => internal ? void copy(draft.content) : openDraft(id)}
      >
        {!draft || internal ? '复制话术' : '打开草稿'}
      </Button>
      {internal && <button type="button" className="text-[10px]/[15px] text-brand transition-colors duration-150 active:opacity-70" onClick={() => openDraft(id)}>查看全文</button>}
    </div>
  )
}

/** 整行可点，打开第一条原话 */
function SourceRow({ source, className, children }: { source?: SourceRef; className?: string; children: ReactNode }) {
  const { openSource } = useOverlay()
  return (
    <button
      type="button"
      disabled={!source}
      onClick={(e) => source && openSource(source.id, e.currentTarget.getBoundingClientRect())}
      className={cx('flex w-[calc(100%+0.5rem)] -mx-1 gap-2 rounded-md px-1 text-left transition-colors duration-150 enabled:hover:bg-black/[0.03] enabled:active:bg-black/[0.06]', className)}
    >
      {children}
      {source && <span className="shrink-0 text-[11px]/4 font-bold text-brand">↗<span className="sr-only">查看原话</span></span>}
    </button>
  )
}

function Changes({ data }: { data: FollowUp }) {
  return (
    <Card className="flex flex-col gap-2 rounded-xl px-3.5 py-[11px]">
      <h2 className="text-[13px]/[19px] font-bold">关键变动与注意点</h2>
      {data.alerts.map((alert) => (
        <SourceRow key={alert.id} source={alert.sources[0]} className="items-start">
          <Chip tone={alert.tag.tone === 'warn' ? 'warn' : 'brand'}>{alert.tag.tone === 'warn' ? '注意' : '更新'}</Chip>
          <span className="min-w-0 flex-1 text-xs/[17px]">{alert.text}</span>
        </SourceRow>
      ))}
      {data.statusNote && <p className="text-xs/[17px]">{data.statusNote}</p>}
    </Card>
  )
}

function ComposeEntry() {
  const { compose } = useOverlay()
  return <Button variant="primary" size="md" className="justify-center" onClick={() => compose()}>写外发内容 · 发送前把关</Button>
}

function Leads({ data, projectId }: { data: FollowUp; projectId: string }) {
  const mark = useMarkLead(projectId)
  const { toast } = useOverlay()
  return data.leads.map((lead) => (
    <Card key={lead.id} className="flex flex-col gap-2 rounded-xl px-3.5 py-3">
      <h2 className="text-[13px]/[19px] font-bold">潜在新线索</h2>
      <SourceRow source={lead.sources[0]} className="items-start">
        <span className="min-w-0 flex-1 text-xs/[17px]">{lead.text}</span>
      </SourceRow>
      <Button className="self-start" disabled={mark.isPending} onClick={() => mark.mutate(
        { id: lead.id, marked: !lead.marked }, { onError: (e) => toast(e.message) },
      )}>
        {lead.marked ? '取消待跟进' : '标记为待跟进'}
      </Button>
    </Card>
  ))
}

const ROLE_LABEL: Record<PersonRole, string> = { decider: '拍板', agent: '代理', staff: '经办', self: '我' }

function RedLines({ people }: { people: Person[] }) {
  const { copy } = useOverlay()
  const [selected, setSelected] = useState('')
  const person = people.find((p) => p.id === selected) ?? people[0]
  if (!person) return null

  return (
    <Card className="flex flex-col gap-2.5 rounded-xl px-3.5 py-3">
      <div className="flex items-center justify-between gap-2">
        <h2 className="text-[13px]/[19px] font-bold">人物红线速查</h2>
        <span className="text-[11px]/4 text-mute">通话/进门前 10 秒扫一眼</span>
      </div>
      <div className="flex flex-wrap gap-1.5">
        {people.map((p) => (
          <button
            key={p.id}
            type="button"
            aria-pressed={p.id === person.id}
            onClick={() => setSelected(p.id)}
            className={cx(
              'rounded-[5px] px-2 py-0.5 text-[11px]/4 font-medium transition-[background-color,color,transform] duration-150 ease-smooth active:scale-[0.96]',
              p.id === person.id ? 'bg-brand text-on-solid' : 'bg-fill text-mute',
            )}
          >
            {p.name} · {ROLE_LABEL[p.role]}
          </button>
        ))}
      </div>
      <div key={person.id} className="animate-fade-in space-y-2.5">
        {person.redLines.length > 0 ? (
          <div className="space-y-[3px] rounded-lg border border-danger/20 bg-danger-soft px-2.5 py-2 text-[11px]/[17px]">
            <h3 className="flex items-center gap-1 font-bold text-danger">
              <Icon name="ban" />{person.side === 'owner' ? `绝对红线（${person.name}）` : `给袁工的红线（${person.name}要求）`}
            </h3>
            <ul>
              {person.redLines.map((line) => (
                <li key={line.id}>
                  <SourceRow source={line.sources[0]} className="items-start py-px text-danger-deep">
                    <span className="min-w-0 flex-1">• {line.text}</span>
                  </SourceRow>
                </li>
              ))}
            </ul>
          </div>
        ) : (
          <p className="rounded-lg bg-soft px-2.5 py-2 text-[11px]/[17px] text-sub">{person.summary}</p>
        )}
        <div className="flex items-center justify-between gap-2 rounded-lg border border-brand-line bg-brand-soft px-2.5 py-2">
          <div className="min-w-0 flex-1 space-y-0.5 text-[11px]/4">
            <h3 className="flex items-center gap-1 font-bold text-brand"><Icon name="chat" />{person.opening.title}</h3>
            <p>「{person.opening.text}」</p>
          </div>
          <Button className="h-[26px] rounded-md!" onClick={() => void copy(person.opening.text)}>复制</Button>
        </div>
      </div>
    </Card>
  )
}

function ResetDemo() {
  const reset = useResetDemo()
  const { toast } = useOverlay()
  return (
    <button
      type="button"
      disabled={reset.isPending}
      onClick={() => {
        if (window.confirm('重置当前访客的待办、线索、说话人和对话？')) {
          reset.mutate(undefined, { onSuccess: () => toast('已重置演示'), onError: (e) => toast(e.message) })
        }
      }}
      className="self-center px-3 py-1.5 text-[11px]/4 text-mute underline underline-offset-2 transition-colors duration-150 hover:text-sub active:opacity-70"
    >
      重置演示
    </button>
  )
}
