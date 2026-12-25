import { useRef, useState } from 'react'
import { useLocation, useNavigate, useParams } from 'react-router'
import { useAssignSpeaker, useRecording } from '../../api/hooks'
import { useOverlay } from '../../components/overlay'
import { Select } from '../../components/Select'
import { Button, Card, Chip, cx, PersonChip, Query, TagChip, Toggle } from '../../components/ui'
import type { Recording } from '../../types/api'
import { useHighlight } from './useHighlight'

export function RecordingView() {
  const { projectId = '' } = useParams()
  const query = useRecording(projectId)
  return <Query query={query}>{(data) => <Content data={data} projectId={projectId} />}</Query>
}

function Content({ data, projectId }: { data: Recording; projectId: string }) {
  const { lineId, params, setParams, scrollRef } = useHighlight()
  const navigate = useNavigate()
  const fromSource = useLocation().state?.fromSource === true
  const assign = useAssignSpeaker(projectId)
  const { toast } = useOverlay()
  const [keyOnly, setKeyOnly] = useState(false)

  const segment = data.segments.find((s) => s.id === params.get('segment')) ?? data.segments.at(-1)!
  const lines = segment.lines.filter((l) => !keyOnly || l.isKey || l.id === lineId)
  const speakerOf = (id: string) => {
    const speaker = data.speakers.find((s) => s.id === id)
    const option = data.speakerOptions.find((o) => o.id === speaker?.assignedId)
    return { code: speaker?.code ?? '?', name: option?.name ?? '未知', role: option?.role ?? null }
  }
  const target = segment.lines.find((l) => l.id === lineId)
  const speakerSelectOptions = data.speakerOptions.map((o) => ({ value: o.id, label: o.label }))

  return (
    <div className="animate-view-in flex flex-1 flex-col gap-3.5">
      <Card className="space-y-3 px-4 py-3.5">
        <div className="flex flex-wrap items-center justify-between gap-x-3 gap-y-2">
          <div className="flex flex-wrap items-center gap-x-2.5 gap-y-1">
            <h2 className="text-sm font-bold">{data.fileName}</h2>
            <span className="text-[11px] text-mute">录音开始 {data.recordedAt} · 转写于 {data.transcribedAt}</span>
          </div>
          <div className="flex flex-wrap gap-1.5">
            {data.segments.map((s) => (
              <Toggle key={s.id} active={s.id === segment.id} onClick={() => setParams({ segment: s.id }, { replace: true })}>
                {s.name} ({s.duration})
              </Toggle>
            ))}
          </div>
        </div>

        {segment.audioUrl && <Player key={segment.id} src={segment.audioUrl} duration={segment.duration} />}

        <div className="flex flex-wrap items-center justify-between gap-x-3 gap-y-1 border-t border-line pt-3">
          <b>说话人识别与手动修正</b>
          <span className="text-[11px] text-mute">修正会更新转写和出处。预先整理的红线和人物判断不会重新生成。</span>
        </div>
        <div className="grid grid-cols-2 gap-2.5 @[720px]/main:grid-cols-3 @[1100px]/main:grid-cols-5">
          {data.speakers.map((s) => (
            <div key={s.id} className="space-y-1 rounded-lg bg-soft px-2.5 py-[7px]">
              <div className="flex items-center justify-between gap-1.5">
                <PersonChip role={speakerOf(s.id).role}>{s.code}</PersonChip>
                <Select
                  ariaLabel={`${s.code}说话人`}
                  value={s.assignedId}
                  disabled={assign.isPending}
                  options={speakerSelectOptions}
                  align="end"
                  onChange={(assignedId) =>
                    assign.mutate({ speakerId: s.id, assignedId }, { onError: (err) => toast(err.message) })
                  }
                  className="min-w-0"
                />
              </div>
              <p className="truncate text-[10px] text-mute" title={s.evidence}>依据：{s.evidence}</p>
            </div>
          ))}
        </div>
      </Card>

      <Card className="flex-1 space-y-2.5 px-4 py-3.5">
        <div className="flex flex-wrap items-center justify-between gap-x-3 gap-y-2">
          <div className="flex flex-wrap items-center gap-x-2.5 gap-y-1">
            <h2 className="text-sm font-bold">转写正文 · {segment.name.replace(' · ', '（')}）</h2>
            {fromSource && target && (
              <Chip tone="brand">已从原文溯源定位到 {target.time}</Chip>
            )}
          </div>
          <div className="flex flex-wrap items-center gap-1.5">
            {([[false, '全部内容'], [true, `只看重点句 (${segment.lines.filter((l) => l.isKey).length})`]] as const).map(([value, label]) => (
              <Toggle key={label} active={keyOnly === value} onClick={() => setKeyOnly(value)}>{label}</Toggle>
            ))}
            {fromSource && <Button onClick={() => navigate(-1)}>← 返回上一页</Button>}
          </div>
        </div>

        <div key={`${segment.id}-${keyOnly}`} className="animate-fade-in space-y-2.5">
          {lines.length === 0 && <p className="py-6 text-center text-mute">该片段暂无转写内容</p>}
          {lines.map((l) => {
            const speaker = speakerOf(l.speakerId)
            const active = l.id === lineId
            return (
              <div
                key={l.id}
                ref={active ? scrollRef : undefined}
                className={cx(
                  'flex flex-col gap-1.5 rounded-lg border px-3 py-2 transition-[background-color,border-color] duration-200 @[820px]/main:flex-row @[820px]/main:items-start @[820px]/main:gap-3',
                  active ? 'animate-locate-pulse border-brand-line bg-brand-soft' : 'border-transparent bg-soft',
                )}
              >
                <div className="flex flex-wrap items-center gap-2 @[820px]/main:contents">
                  <b className={cx('shrink-0 text-[11px] @[820px]/main:order-1', active ? 'text-brand' : 'text-mute')}>[{l.time}]</b>
                  <span className="shrink-0 @[820px]/main:order-2 @[820px]/main:w-[116px]">
                    <PersonChip role={speaker.role}>
                      {speaker.code} · {speaker.name}
                    </PersonChip>
                  </span>
                  {l.tag && <span className="shrink-0 @[820px]/main:order-4"><TagChip tag={l.tag} raised={active} /></span>}
                </div>
                <div className={cx('min-w-0 flex-1 @[820px]/main:order-3', active && 'font-medium')}>
                  <p>{l.text}</p>
                  {l.correction && <p className="text-[11px] text-mute">{l.correction}</p>}
                </div>
              </div>
            )
          })}
        </div>
      </Card>
    </div>
  )
}

const RATES = [1, 1.25, 1.5, 2]
const clock = (s: number) => `${String(Math.floor(s / 60)).padStart(2, '0')}:${String(Math.floor(s % 60)).padStart(2, '0')}`

function Player({ src, duration }: { src: string | null; duration: string }) {
  const audio = useRef<HTMLAudioElement>(null)
  const [playing, setPlaying] = useState(false)
  const [position, setPosition] = useState(0)
  const [rate, setRate] = useState(1)
  const [min = 0, sec = 0] = duration.split(':').map(Number)
  const total = min * 60 + sec

  return (
    <div className="flex items-center gap-3 rounded-lg bg-soft px-3 py-[7px]">
      {src && (
        <audio
          ref={audio}
          src={src}
          onPlay={() => setPlaying(true)}
          onPause={() => setPlaying(false)}
          onTimeUpdate={(e) => setPosition(e.currentTarget.currentTime)}
        />
      )}
      <Button
        variant="primary"
        disabled={!src}
        title={src ? undefined : '暂无音频文件'}
        onClick={() => (playing ? audio.current?.pause() : void audio.current?.play())}
      >
        {playing ? '❚❚ 暂停' : '▶ 播放'}
      </Button>
      {playing && (
        <span aria-hidden="true" className="flex h-3 shrink-0 items-end gap-[2px]">
          <span className="animate-eq-bar h-full w-[2px] rounded-full bg-brand" style={{ animationDelay: '0ms', animationDuration: '0.72s' }} />
          <span className="animate-eq-bar h-full w-[2px] rounded-full bg-brand" style={{ animationDelay: '180ms', animationDuration: '0.88s' }} />
          <span className="animate-eq-bar h-full w-[2px] rounded-full bg-brand" style={{ animationDelay: '90ms', animationDuration: '0.64s' }} />
        </span>
      )}
      <b className="text-[11px] text-brand tabular-nums">{clock(position)}</b>
      <input
        type="range"
        aria-label="播放进度"
        min={0}
        max={total}
        value={position}
        disabled={!src}
        onChange={(e) => { if (audio.current) audio.current.currentTime = Number(e.target.value) }}
        className="h-1.5 flex-1 accent-brand"
      />
      <span className="text-[11px] text-mute">{duration}</span>
      <button
        type="button"
        disabled={!src}
        onClick={() => {
          const next = RATES[(RATES.indexOf(rate) + 1) % RATES.length]!
          setRate(next)
          if (audio.current) audio.current.playbackRate = next
        }}
        className="min-w-9 rounded px-1 py-0.5 text-[11px] font-medium text-sub transition-[background-color,transform] duration-150 enabled:hover:bg-card enabled:active:scale-95"
      >
        {rate.toFixed(rate % 1 ? 2 : 1)}x
      </button>
    </div>
  )
}
