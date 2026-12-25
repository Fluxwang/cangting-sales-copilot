import { useParams } from 'react-router'
import { useWechat } from '../../api/hooks'
import { Icon } from '../../components/icons'
import { Button, Card, Chip, cx, PersonChip, Query, TagChip } from '../../components/ui'
import { useHighlight } from './useHighlight'

export function WechatView() {
  const { projectId = '' } = useParams()
  const query = useWechat(projectId)
  const { lineId, scrollRef } = useHighlight()

  return (
    <Query query={query}>
      {(log) => (
        <Card className="animate-view-in space-y-2.5 px-4.5 py-3.5">
          <div className="flex flex-wrap items-center justify-between gap-x-3 gap-y-2">
            <div className="flex flex-wrap items-center gap-x-2.5 gap-y-1">
              <h2 className="text-sm font-bold">{log.title}</h2>
              <Chip tone="neutral">{log.note}</Chip>
            </div>
            {log.screenshotUrls.length > 0 && (
              <Button onClick={() => log.screenshotUrls.forEach((url) => window.open(url, '_blank', 'noopener'))}>
                <Icon name="image" />查看原始截图 ({log.screenshotUrls.length})
              </Button>
            )}
          </div>

          {log.messages.map((m) => (
            <div
              key={m.id}
              ref={m.id === lineId ? scrollRef : undefined}
              className={cx(
                'space-y-2 rounded-lg px-3 py-[9px] transition-[background-color,border-color] duration-200',
                m.isRedLine ? 'bg-danger-soft' : 'bg-soft',
                m.id === lineId && 'animate-locate-pulse ring-2 ring-brand-line',
              )}
            >
              <div className="flex flex-wrap items-center gap-x-2.5 gap-y-1.5">
                <b className="text-[11px] text-mute">{m.time}</b>
                <PersonChip role={m.senderRole}>{m.sender}</PersonChip>
                <p className={cx('min-w-0 flex-1', m.isRedLine && 'font-medium')}>
                  {m.attachment ? <b className="inline-flex items-center gap-1"><Icon name="table" />{m.attachment.fileName}</b> : m.text}
                </p>
                {m.attachment && <Chip tone="success">{m.attachment.status}</Chip>}
                {m.tag && <TagChip tag={m.tag} raised={m.isRedLine} />}
              </div>
              {m.attachment && (
                <div className="overflow-x-auto rounded-md border border-line bg-card">
                  <table className="w-full min-w-[520px] table-fixed text-left text-[11px]">
                    <thead className="bg-fill text-sub">
                      <tr>
                        {m.attachment.columns.map((c) => <th key={c} className="px-2.5 py-1">{c}</th>)}
                      </tr>
                    </thead>
                    <tbody>
                      {m.attachment.rows.map((row, i) => (
                        <tr key={i}>
                          {row.map((cell, j) => (
                            <td key={j} className={cx('px-2.5 py-1 font-medium', !cell && 'text-mute')}>{cell || '—'}</td>
                          ))}
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              )}
            </div>
          ))}
        </Card>
      )}
    </Query>
  )
}
