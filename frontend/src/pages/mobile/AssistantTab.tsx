import { useEffect, useState } from 'react'
import { useAssignSpeaker, useConfirmSpeakers, useProjects, useRecording, useSendMessage, useThread } from '../../api/hooks'
import { Icon } from '../../components/icons'
import { useOverlay } from '../../components/overlay'
import { ImageButton, ImagePreview } from '../../components/ImageAttach'
import { PendingReply } from '../../components/PendingReply'
import { Select } from '../../components/Select'
import { ClearThread } from '../../components/ClearThread'
import { Shortcuts } from '../../components/Shortcuts'
import { ThreadMessages } from '../../components/ThreadMessages'
import { Button, Card, cx, PersonChip, Query } from '../../components/ui'
import { timeParts } from '../../lib/time'
import { useImageAttachment } from '../../lib/useImageAttachment'
import { useThreadScroll } from '../../lib/useThreadScroll'
import type { PersonRole, Recording } from '../../types/api'

export function AssistantTab({ projectId, active, onShowBoard }: {
  projectId: string
  active: boolean
  onShowBoard: () => void
}) {
  const project = useProjects().data?.find((p) => p.id === projectId)
  const thread = useThread(projectId)
  const recording = useRecording(projectId)
  const send = useSendMessage(projectId)
  const [text, setText] = useState('')
  const attachment = useImageAttachment()
  const { listRef, scrollTargetRef } = useThreadScroll(active, thread.data?.messages, send.isPending)
  const canAsk = thread.data !== undefined && !send.isPending
  const asOf = project && timeParts(project.materialsAsOf)

  const submit = (value: string, fromInput = false) => {
    const image = fromInput ? attachment.image : undefined
    if ((!value.trim() && !image) || !canAsk) return
    // 发出即清空；失败时放回来方便重发，期间已经输入了新内容就不覆盖
    if (fromInput) {
      setText('')
      attachment.set()
    }
    send.mutate({ text: value.trim(), image }, {
      onError: () => {
        if (!fromInput) return
        setText((current) => current || value)
        attachment.restore(image)
      },
    })
  }

  return (
    <div className={cx('min-h-0 flex-1 flex-col', active ? 'animate-tab-in flex' : 'hidden')}>
      <div ref={listRef} className="relative min-h-0 flex-1 overflow-y-auto" aria-live="polite">
        <div className="mx-auto flex max-w-[560px] flex-col gap-3 px-3.5 py-3">
          {asOf && (
            <p className="text-center text-[11px]/4 text-mute">
              {asOf.weekday} {asOf.month}月{asOf.day}日 {asOf.hour}:{asOf.minute}
            </p>
          )}
          <Query query={recording}>
            {(data) => <SpeakerCard data={data} projectId={projectId} onDone={onShowBoard} />}
          </Query>
          <Query query={thread}>
            {({ messages }) => (
              <>
                <ThreadMessages
                  messages={messages}
                  pending={send.isPending}
                  freshId={send.data?.messages.at(-1)?.id}
                  assistantClass="border border-line bg-card"
                  scrollTargetRef={scrollTargetRef}
                />
                {messages.length > 0 && <ClearThread projectId={projectId} disabled={send.isPending} onCleared={send.reset} />}
              </>
            )}
          </Query>
          {send.isPending && (
            <PendingReply
              question={send.variables}
              assistantClass="border border-line bg-card"
              scrollTargetRef={scrollTargetRef}
            />
          )}
          <Shortcuts askDisabled={!canAsk} onAsk={submit} />
        </div>
      </div>

      <footer className="shrink-0 border-t border-line bg-card px-3 py-2">
        {send.error && <p role="alert" className="mx-auto mb-1.5 max-w-[560px] text-danger">{send.error.message}</p>}
        <div className="mx-auto max-w-[560px]">
          <ImagePreview attachment={attachment} className="mt-1 mb-2" />
        </div>
        <form
          className="mx-auto flex max-w-[560px] items-center gap-2"
          onSubmit={(e) => { e.preventDefault(); submit(text, true) }}
        >
          <ImageButton attachment={attachment} disabled={send.isPending} className="-mr-1" />
          <input
            value={text}
            onChange={(e) => setText(e.target.value)}
            aria-label="给 AI 助手发消息"
            placeholder="问问这次拜访的资料…"
            enterKeyHint="send"
            className="h-8 min-w-0 flex-1 rounded-2xl border border-transparent bg-fill px-3 pb-0.5 text-xs transition-[border-color,box-shadow] duration-150 outline-none placeholder:text-mute focus:border-brand focus:ring-2 focus:ring-brand-soft"
          />
          <Button type="submit" variant="primary" size="md" className="h-8" disabled={!canAsk || (!text.trim() && !attachment.image)}>发送</Button>
        </form>
      </footer>
    </div>
  )
}

/** 按决策权重排序，越靠前越能决定成交 */
const ROLES: Record<PersonRole, { rank: number; duty: string }> = {
  decider: { rank: 0, duty: '最高拍板权' },
  agent: { rank: 1, duty: '渠道双轨' },
  staff: { rank: 2, duty: '执行对接' },
  self: { rank: 3, duty: '沧汀销售' },
}

function SpeakerCard({ data, projectId, onDone }: { data: Recording; projectId: string; onDone: () => void }) {
  const assign = useAssignSpeaker(projectId)
  const confirmSpeakers = useConfirmSpeakers(projectId)
  const { toast } = useOverlay()
  // 只记改动过的项，点确认后才保存
  const [changes, setChanges] = useState<Record<string, string>>({})
  const [editing, setEditing] = useState(false)
  const [saving, setSaving] = useState(false)
  const options = data.speakerOptions.map((o) => ({ value: o.id, label: o.label }))
  const roleOf = (id: string) => data.speakerOptions.find((o) => o.id === id)?.role ?? null
  const rank = (id: string) => {
    const role = roleOf(id)
    return role ? ROLES[role].rank : Object.keys(ROLES).length
  }
  // 按已保存的结果排序，选择时行不会跳动
  const speakers = [...data.speakers].sort((a, b) => rank(a.assignedId) - rank(b.assignedId))

  // 重置演示后同步清掉本地编辑态和未保存选项
  useEffect(() => {
    if (!data.speakersConfirmed) {
      setEditing(false)
      setChanges({})
    }
  }, [data.speakersConfirmed])

  const confirm = async () => {
    if (saving) return
    const wasConfirmed = data.speakersConfirmed
    const changed = data.speakers.filter((s) => changes[s.id] && changes[s.id] !== s.assignedId)
    setSaving(true)
    try {
      for (const s of changed) await assign.mutateAsync({ speakerId: s.id, assignedId: changes[s.id]! })
      if (!wasConfirmed) await confirmSpeakers.mutateAsync()
    } catch (error) {
      toast((error as Error).message)
      return
    } finally {
      setSaving(false)
    }
    setChanges({})
    setEditing(false)
    toast(changed.length ? '说话人已更新' : '说话人已确认')
    if (!wasConfirmed) onDone()
  }

  const collapsed = data.speakersConfirmed && !editing

  if (collapsed) {
    return (
      <div key="confirmed" className="animate-surface-in">
        <Card className="flex items-center justify-between gap-2 rounded-xl px-3 py-2">
          <div className="flex min-w-0 items-center gap-2">
            <span className="inline-flex shrink-0 items-center gap-1 rounded bg-success-soft px-2 py-0.5 text-[11px]/4 font-medium whitespace-nowrap text-success">
              <Icon name="check" className="animate-check-pop size-[11px]" />
              已确认
            </span>
            <span className="truncate text-xs/[18px] font-medium text-sub">说话人与决策权</span>
          </div>
          <button
            type="button"
            onClick={() => setEditing(true)}
            className="shrink-0 rounded-[5px] px-1.5 py-0.5 text-[11px]/4 font-medium text-brand transition-[background-color,transform] duration-150 hover:bg-brand-soft active:scale-[0.96]"
          >
            修改
          </button>
        </Card>
      </div>
    )
  }

  return (
    <div key="editing" className="animate-surface-in">
      <Card className="flex flex-col gap-2 rounded-xl p-3">
        <div className="flex items-center justify-between gap-2">
          <h2 className="text-[13px]/[19px] font-bold">确认说话人与决策权</h2>
          <span className="shrink-0 rounded-[5px] bg-brand-soft px-2 py-0.5 text-[11px]/4 font-medium text-brand">更新转写与出处</span>
        </div>
        {speakers.map((s) => {
          const value = changes[s.id] ?? s.assignedId
          const role = roleOf(value)
          return (
            <div key={s.id} className="flex items-center justify-between gap-2 rounded-[7px] bg-soft px-[9px] py-1.5 transition-colors duration-150">
              <div className="flex min-w-0 items-center gap-[7px]">
                <b className="w-7 shrink-0 text-[11px]/4 text-mute">{s.code}</b>
                <Select
                  ariaLabel={`${s.code}说话人`}
                  value={value}
                  options={options}
                  disabled={saving}
                  onChange={(next) => setChanges((current) => ({ ...current, [s.id]: next }))}
                  className="min-w-0"
                />
              </div>
              {role && <PersonChip role={role}>{ROLES[role].duty}</PersonChip>}
            </div>
          )
        })}
        {data.speakersConfirmed ? (
          <div className="flex gap-2">
            <Button size="md" className="h-9" disabled={saving} onClick={() => { setChanges({}); setEditing(false) }}>
              取消
            </Button>
            <Button variant="primary" size="md" className="h-9 flex-1" disabled={saving} onClick={() => void confirm()}>
              {saving ? '保存中…' : '保存修改'}
            </Button>
          </div>
        ) : (
          <Button variant="primary" size="md" className="h-9" disabled={saving} onClick={() => void confirm()}>
            {saving ? '保存中…' : '确认说话人'}
          </Button>
        )}
        <p className="text-[10px]/[15px] text-mute">修正会更新转写和出处。预先整理的红线和人物判断不会重新生成。</p>
      </Card>
    </div>
  )
}
