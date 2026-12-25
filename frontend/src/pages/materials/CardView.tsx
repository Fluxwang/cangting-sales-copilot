import { useParams } from 'react-router'
import { useProjectCard } from '../../api/hooks'
import { SourceChips } from '../../components/overlay'
import { Card, cx, Query } from '../../components/ui'
import { useHighlight } from './useHighlight'

export function CardView() {
  const { projectId = '' } = useParams()
  const query = useProjectCard(projectId)
  const { lineId, scrollRef } = useHighlight()
  const highlight = (id: string) => id === lineId && 'animate-locate-pulse bg-brand-soft ring-2 ring-brand-line'

  return (
    <Query query={query}>
      {(card) => (
        <Card className="animate-view-in space-y-3 px-4.5 pt-3.5 pb-4">
          <div>
            <h2 className="text-sm font-bold whitespace-pre-wrap">{card.title}</h2>
            <p className="text-[11px] text-mute">最后保存 {card.savedAt} · 经办 {card.owner}</p>
          </div>

          <dl className="space-y-2 rounded-lg bg-soft px-3.5 py-3">
            {card.fields.map((field) => (
              <div key={field.id} ref={field.id === lineId ? scrollRef : undefined}
                className={cx('flex items-start gap-3 rounded px-1.5 py-0.5 transition-[background-color,border-color] duration-200', highlight(field.id))}>
                <dt className="w-[72px] shrink-0 font-bold text-sub">{field.label}</dt>
                <dd className="font-medium">{field.value}</dd>
              </div>
            ))}
          </dl>

          <h3 className="font-bold text-sub">{card.recordsTitle}</h3>
          {card.records.map((record) => (
            <p key={record.id} ref={record.id === lineId ? scrollRef : undefined}
              className={cx('rounded-lg bg-soft px-3.5 py-2.5 text-xs/5 whitespace-pre-wrap transition-[background-color,border-color] duration-200', highlight(record.id))}>
              {record.text}
            </p>
          ))}
          <section className="space-y-2 rounded-lg border border-line px-3.5 py-2.5">
            <h3 className="font-bold text-sub">12/18 的后续变动 · 预先整理</h3>
            {card.updates.map((update) => (
              <div key={update.lineId} className="flex flex-wrap items-center gap-2">
                <p>{update.text}</p>
                <SourceChips sources={update.sources} />
              </div>
            ))}
          </section>
        </Card>
      )}
    </Query>
  )
}
