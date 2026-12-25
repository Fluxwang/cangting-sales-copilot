import { useState } from 'react'
import { useParams } from 'react-router'
import { usePeople } from '../api/hooks'
import { Icon } from '../components/icons'
import { SourceChips, useOverlay } from '../components/overlay'
import { Button, Card, Chip, cx, PageContainer, PersonChip, Query, Toggle } from '../components/ui'
import { personSoft } from '../lib/tone'
import type { PeopleBoard, Person } from '../types/api'

export function PeoplePage() {
  const { projectId = '' } = useParams()
  const query = usePeople(projectId)
  return (
    <PageContainer className="px-5 pt-4.5 pb-5 @[960px]/main:px-6">
      <Query query={query}>{(board) => <Board board={board} />}</Query>
    </PageContainer>
  )
}

const FILTERS = [
  ['all', '全部客户'],
  ['owner', '业主方'],
  ['agent', '代理方'],
] as const

function Board({ board }: { board: PeopleBoard }) {
  const [filter, setFilter] = useState<(typeof FILTERS)[number][0]>('all')
  const count = (key: string) => board.people.filter((p) => key === 'all' || p.side === key).length
  const visible = board.people.filter((p) => filter === 'all' || p.side === filter)
  const primary = visible.filter((p) => p.priority === 'primary')
  const secondary = visible.filter((p) => p.priority === 'secondary')

  return (
    <div className="space-y-3.5">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex flex-wrap items-center gap-x-2.5 gap-y-1">
          <h1 className="text-base font-bold">项目关键人物</h1>
          <span className="text-mute">{board.subtitle}</span>
        </div>
        <div className="flex flex-wrap gap-1.5">
          {FILTERS.map(([key, label]) => (
            <Toggle key={key} active={filter === key} onClick={() => setFilter(key)}>{label} ({count(key)})</Toggle>
          ))}
        </div>
      </div>

      <div className="flex flex-wrap items-center justify-between gap-x-3 gap-y-1.5 rounded-lg border border-line bg-card px-3.5 py-2">
        <div className="flex flex-wrap items-center gap-x-2 gap-y-1.5 text-[11px] text-mute">
          <b className="text-sub">沟通路径：</b>
          {board.path.map((node) => (
            <span key={node.label} className="contents">
              {node.separator && <span>{node.separator === 'arrow' ? '──▶' : '/'}</span>}
              <PersonChip role={node.role}>{node.label}</PersonChip>
            </span>
          ))}
        </div>
        <span className="flex items-center gap-1 text-[11px] text-private"><Icon name="lock" />{board.pathWarning}</span>
      </div>

      <div key={filter} className="animate-view-in space-y-3.5">
        <div className="grid grid-cols-1 items-start gap-4 @[820px]/main:grid-cols-2">
          {primary.map((p, index) => (
            <div key={p.id} className="animate-card-in" style={{ animationDelay: `${Math.min(index, 4) * 40}ms` }}>
              <PrimaryCard person={p} />
            </div>
          ))}
        </div>
        {secondary.map((p, index) => (
          <div key={p.id} className="animate-card-in" style={{ animationDelay: `${Math.min(primary.length + index, 4) * 40}ms` }}>
            <SecondaryCard person={p} />
          </div>
        ))}
      </div>

      <Card className="flex flex-wrap items-center justify-between gap-x-3 gap-y-2 px-4 py-2.5">
        <div className="flex flex-wrap items-center gap-x-3 gap-y-1.5">
          <Chip tone="neutral">内部协同接口</Chip>
          <p className="flex flex-wrap items-center gap-x-3 gap-y-1 text-sub">
            {board.collaborators.map((c) => <span key={c} className="border-l border-line pl-3 first:border-l-0 first:pl-0">{c}</span>)}
          </p>
        </div>
        <span className="shrink-0 text-[11px] text-sub">{board.footnote}</span>
      </Card>
    </div>
  )
}

function Avatar({ person, className }: { person: Person; className: string }) {
  return (
    <span className={cx('flex shrink-0 items-center justify-center rounded-full font-bold', personSoft[person.role], className)}>
      {person.name[0]}
    </span>
  )
}

function Opening({ person, className }: { person: Person; className?: string }) {
  const { compose, copy } = useOverlay()
  return (
    <div className={cx('space-y-1 rounded-md bg-brand-soft px-2.5 py-2', className)}>
      <div className="flex flex-wrap items-center justify-between gap-2">
        <b className="text-[11px] text-brand">{person.opening.title}</b>
        {person.route ? (
          <Button onClick={() => compose(person.route!, person.opening.text)}>给{person.name}写内容</Button>
        ) : (
          <Button onClick={() => void copy(person.opening.text)}>复制开场白</Button>
        )}
      </div>
      <p className="text-xs/[18px] text-sub">「{person.opening.text}」</p>
    </div>
  )
}

function PrimaryCard({ person }: { person: Person }) {
  return (
    <Card className="space-y-3 px-4.5 py-4">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="flex items-center gap-2.5">
          <Avatar person={person} className="size-[34px] text-[13px]" />
          <div>
            <p className="flex items-center gap-1.5">
              <b className="text-[15px]/[22px]">{person.name}</b>
              <span className="text-[11px] text-sub">{person.recordingTag}</span>
            </p>
            <p className="text-[11px]/4 text-sub">{person.org}</p>
          </div>
        </div>
        <PersonChip role={person.role}>{person.badge}</PersonChip>
      </div>
      <p className="text-sub">{person.summary}</p>
      <div className="flex flex-wrap gap-1.5"><SourceChips sources={person.sources} /></div>
      {person.painPoint && (
        <div className="space-y-1 rounded-md bg-soft px-2.5 py-2">
          <div className="flex flex-wrap items-center justify-between gap-x-2 gap-y-1">
            <b className="text-[11px] text-sub">核心痛处</b>
            <SourceChips sources={person.painPoint.sources} />
          </div>
          <p className="text-xs/[18px] text-sub">{person.painPoint.text}</p>
        </div>
      )}
      {person.redLines.length > 0 && (
        <div className="space-y-1 rounded-md bg-danger-soft px-2.5 py-2">
          <b className="flex items-center gap-1 text-[11px] text-danger"><Icon name="ban" />给袁工的红线</b>
          {person.redLines.map((r) => (
            <div key={r.text} className="flex flex-wrap items-center justify-between gap-x-2 gap-y-1">
              <p className="text-xs/[18px] text-danger-deep">•&nbsp; {r.text}</p>
              <div className="flex flex-wrap gap-1"><SourceChips sources={r.sources} /></div>
            </div>
          ))}
        </div>
      )}
      <Opening person={person} />
    </Card>
  )
}

function SecondaryCard({ person }: { person: Person }) {
  return (
    <Card className="flex flex-col gap-3.5 px-4.5 py-3.5 @[860px]/main:flex-row @[860px]/main:items-center @[860px]/main:gap-5">
      <div className="space-y-1.5 @[860px]/main:w-1/2 @[860px]/main:shrink-0">
        <div className="flex flex-wrap items-center gap-2">
          <Avatar person={person} className="size-7" />
          <b className="text-sm">{person.name}</b>
          <span className="text-[11px] text-sub">{person.recordingTag} · {person.org}</span>
          <PersonChip role={person.role}>{person.badge}</PersonChip>
        </div>
        <p className="text-xs/[18px] text-sub">{person.summary}</p>
        <div className="flex flex-wrap gap-1.5"><SourceChips sources={person.sources} /></div>
      </div>
      <Opening person={person} className="flex-1" />
    </Card>
  )
}
