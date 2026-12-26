import { useParams } from 'react-router'
import { useMemoNote, useProductNote } from '../../api/hooks'
import { Button, Card, cx, Query } from '../../components/ui'
import { useHighlight } from './useHighlight'

export function MemoView() {
  const { projectId = '' } = useParams()
  return <Notes query={useMemoNote(projectId)} />
}

export function ProductView() {
  const { projectId = '' } = useParams()
  return <Notes query={useProductNote(projectId)} />
}

function Notes({ query }: { query: ReturnType<typeof useMemoNote> }) {
  const { lineId, scrollRef } = useHighlight()

  return (
    <Query query={query}>
      {(memo) => (
        <Card className="animate-view-in space-y-2.5 px-4.5 py-3.5">
          <div className="flex flex-wrap items-center justify-between gap-x-3 gap-y-2">
            <h2 className="text-sm font-bold">{memo.title}</h2>
            {memo.originalUrl && (
              <Button onClick={() => window.open(memo.originalUrl!, '_blank', 'noopener')}>查看原始便签</Button>
            )}
          </div>
          {memo.items.map((item) => (
            <p key={item.id} ref={item.id === lineId ? scrollRef : undefined}
              className={cx(
                'rounded-lg px-3 py-2.5 transition-[background-color,border-color] duration-200',
                item.id === lineId ? 'animate-locate-pulse bg-brand-soft ring-2 ring-brand-line' : 'bg-soft',
              )}>
              {item.text}
            </p>
          ))}
        </Card>
      )}
    </Query>
  )
}
