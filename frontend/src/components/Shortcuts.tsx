import { useEffect, useId, useRef, useState } from 'react'
import { flushSync } from 'react-dom'
import { SHORTCUTS } from '../lib/shortcuts'
import { Icon } from './icons'
import { useOverlay } from './overlay'
import { cx } from './ui'

/** 快捷任务胶囊，随文字长短换行，可收起到只剩第一行。白底是问 AI，浅青底是打开草稿去把关 */
export function Shortcuts({ askDisabled, onAsk }: { askDisabled: boolean; onAsk: (question: string) => void }) {
  const { openDraft } = useOverlay()
  const [open, setOpen] = useState(true)
  const [firstRow, setFirstRow] = useState(SHORTCUTS.length)
  const root = useRef<HTMLDivElement>(null)
  const chips = useRef<HTMLDivElement>(null)
  const id = useId()

  // 一行放得下几个由宽度决定，收起后其余的要真正隐藏，不能被键盘选中
  useEffect(() => {
    const el = chips.current
    if (!el) return
    const items = Array.from(el.children) as HTMLElement[]
    const observer = new ResizeObserver(() => {
      setFirstRow(items.filter((item) => item.offsetTop === items[0]?.offsetTop).length)
    })
    observer.observe(el)
    items.forEach((item) => observer.observe(item, { box: 'border-box' }))
    return () => observer.disconnect()
  }, [])

  const toggle = () => {
    flushSync(() => setOpen(!open))
    // 展开后多出来的几行可能落在可视区下方，滚到能看全
    if (!open) root.current?.scrollIntoView({ block: 'nearest' })
  }

  return (
    <div ref={root} className="flex scroll-mb-4 items-start gap-1.5">
      <div
        ref={chips}
        id={id}
        role="group"
        aria-label="快捷任务"
        className={cx('flex min-w-0 flex-1 flex-wrap gap-x-1.5 gap-y-2', !open && 'h-[30px] overflow-clip [overflow-clip-margin:3px]')}
      >
        {SHORTCUTS.map((item, index) => (
          <button
            key={item.label}
            type="button"
            disabled={'ask' in item && askDisabled}
            onClick={() => 'draft' in item ? openDraft(item.draft) : onAsk(item.ask)}
            className={cx(
              'inline-flex h-[30px] items-center gap-1.5 rounded-full border pr-3 pl-2.5 text-xs font-medium whitespace-nowrap transition-[background-color,border-color,color,transform] duration-150 ease-smooth enabled:hover:border-brand-line enabled:hover:bg-brand-soft enabled:hover:text-brand enabled:active:scale-[0.96] disabled:opacity-50',
              'draft' in item ? 'border-brand-line bg-brand-soft text-brand' : 'border-line bg-card text-ink',
              !open && index >= firstRow && 'invisible',
            )}
          >
            <Icon name={item.icon} className={cx('size-[13px]', item.icon === 'ban' ? 'text-danger' : 'text-brand')} />
            {item.label}
          </button>
        ))}
      </div>
      <button
        type="button"
        aria-expanded={open}
        aria-controls={id}
        onClick={toggle}
        className={cx(
          'inline-flex h-[30px] shrink-0 items-center gap-0.5 rounded-full px-1.5 text-[11px]/4 font-medium text-mute transition-colors duration-150 hover:text-brand',
          firstRow >= SHORTCUTS.length && 'invisible',
        )}
      >
        {open ? '收起' : '展开'}
        <Icon name="chevronDown" className={cx('size-3 transition-transform duration-200 ease-smooth motion-reduce:transition-none', open && 'rotate-180')} />
      </button>
    </div>
  )
}
