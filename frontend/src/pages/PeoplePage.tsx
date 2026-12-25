import { useState } from 'react'
import { useParams } from 'react-router'
import { usePeople } from '../api/hooks'
import { Icon } from '../components/icons'
import { SourceChips, useOverlay } from '../components/overlay'
import { Button, Card, Chip, cx, PersonChip, Query, Toggle } from '../components/ui'
import { personSoft } from '../lib/tone'
import type { PeopleBoard, Person } from '../types/api'

export function PeoplePage() {
  const { projectId = '' } = useParams()
  const query = usePeople(projectId)
  return (
    <div className="px-6 pt-4.5 pb-5">
      <Query query={query}>{(board) => <Board board={board} />}</Query>
    </div>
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
      <div className="flex items-center justify-between gap-3">
        <div className="flex items-center gap-2.5">
          <h1 className="text-base font-bold">项目关键人物</h1>
          <span className="text-mute">{board.subtitle}</span>
        </div>
        <div className="flex gap-1.5">
          {FILTERS.map(([key, label]) => (
            <Toggle key={key} active={filter === key} onClick={() => setFilter(key)}>{label} ({count(key)})</Toggle>
          ))}
        </div>
      </div>

      <div className="flex items-center justify-between gap-3 rounded-lg border border-line bg-card px-3.5 py-2">
        <div className="flex items-center gap-2 text-[11px] text-mute">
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

      <div className="grid grid-cols-2 items-start gap-4">
        {primary.map((p) => <PrimaryCard key={p.id} person={p} />)}
      </div>
      {secondary.map((p) => <SecondaryCard key={p.id} person={p} />)}

      <Card className="flex items-center justify-between gap-3 px-4 py-2.5">
        <div className="flex items-center gap-3">
          <Chip tone="neutral">内部协同接口</Chip>
          <p className="divide-x divide-line text-sub">
            {board.collaborators.map((c) => <span key={c} className="px-3 first:pl-0">{c}</span>)}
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
      <div className="flex items-center justify-between gap-2">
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
      <div className="flex items-center justify-between gap-2">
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
          <div className="flex items-center justify-between">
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
            <div key={r.text} className="flex items-center justify-between gap-2">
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
    <Card className="flex items-center gap-5 px-4.5 py-3.5">
      <div className="w-1/2 shrink-0 space-y-1.5">
        <div className="flex items-center gap-2">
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
