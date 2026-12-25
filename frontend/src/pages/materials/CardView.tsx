import { useParams } from 'react-router'
import { useProjectCard } from '../../api/hooks'
import { SourceChips } from '../../components/overlay'
import { Card, Chip, Query, TagChip } from '../../components/ui'

export function CardView() {
  const { projectId = '' } = useParams()
  const query = useProjectCard(projectId)

  return (
    <Query query={query}>
      {(card) => (
        <Card className="space-y-3 px-4.5 pt-3.5 pb-4">
          <div className="flex items-center justify-between gap-3">
            <div>
              <h2 className="text-sm font-bold whitespace-pre-wrap">{card.title}</h2>
              <p className="text-[11px] text-mute">最后保存 {card.savedAt} · 经办 {card.owner}</p>
            </div>
            <Chip tone="neutral">{card.overrideNote}</Chip>
          </div>

          <dl className="space-y-2 rounded-lg bg-soft px-3.5 py-3">
            {card.fields.map((f) => (
              <div key={f.label} className="flex items-center gap-3">
                <dt className="w-[72px] shrink-0 font-bold text-sub">{f.label}</dt>
                <dd className="flex flex-1 items-center gap-2.5 font-medium">
                  {f.previous ? (
                    <>
                      <del className="font-normal text-mute">{f.previous}</del>
                      <span>{f.value}</span>
                    </>
                  ) : f.value}
                </dd>
                {f.source && <SourceChips sources={[f.source]} />}
              </div>
            ))}
          </dl>

          <h3 className="font-bold text-sub">{card.recordsTitle}</h3>
          {card.records.map((r) => (
            <div key={r.id} className="space-y-2 rounded-lg bg-soft px-3.5 py-2.5">
              <p className="text-xs/5">{r.text}</p>
              <div className="flex items-center justify-between gap-3">
                <TagChip tag={r.tag} />
                {r.source && <SourceChips sources={[r.source]} />}
              </div>
            </div>
          ))}
        </Card>
      )}
    </Query>
  )
}
