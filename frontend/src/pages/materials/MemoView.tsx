import { useParams } from 'react-router'
import { useMemoNote } from '../../api/hooks'
import { Icon } from '../../components/icons'
import { Button, Card, Chip, cx, Query, TagChip } from '../../components/ui'

export function MemoView() {
  const { projectId = '' } = useParams()
  const query = useMemoNote(projectId)

  return (
    <Query query={query}>
      {(memo) => (
        <Card className="space-y-2.5 px-4.5 py-3.5">
          <div className="flex items-center justify-between gap-3">
            <div className="flex items-center gap-2.5">
              <h2 className="text-sm font-bold">{memo.title}</h2>
              <Chip tone="neutral">{memo.summary}</Chip>
            </div>
            <Button
              disabled={!memo.originalUrl}
              title={memo.originalUrl ? undefined : '暂无原始便签'}
              onClick={() => window.open(memo.originalUrl!, '_blank', 'noopener')}
            >
              <Icon name="image" />查看原始便签
            </Button>
          </div>
          {memo.items.map((item) => (
            <div key={item.id} className="flex items-center justify-between gap-3 rounded-lg bg-soft px-3 py-2.5">
              <p className={cx(item.done && 'text-mute line-through')}>{item.text}</p>
              <TagChip tag={item.tag} />
            </div>
          ))}
        </Card>
      )}
    </Query>
  )
}
