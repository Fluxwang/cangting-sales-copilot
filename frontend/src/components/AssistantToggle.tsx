import type { Ref } from 'react'
import panelCloseIcon from '../assets/panel-right-close.svg'
import panelOpenIcon from '../assets/panel-right-open.svg'
import sparkleIcon from '../assets/sparkle-chrome-sm.svg'

/** 展开与收起共用一个样式，两者在屏幕上同位置、同大小，原地再点一次即可切换 */
export function AssistantToggle({ ref, open, onClick }: {
  ref?: Ref<HTMLButtonElement>
  open: boolean
  onClick: () => void
}) {
  return (
    <button
      ref={ref}
      type="button"
      aria-expanded={open}
      onClick={onClick}
      className="flex h-7 shrink-0 items-center gap-1.5 rounded-md bg-chrome-raised px-2.5 text-xs/[17px] font-medium whitespace-nowrap text-chrome-text transition-[background-color,transform] duration-150 ease-smooth hover:bg-brand active:scale-[0.97]"
    >
      <img src={sparkleIcon} alt="" className="shrink-0" />
      {open ? '收起' : '展开'} AI 助手
      <img src={open ? panelCloseIcon : panelOpenIcon} alt="" className="shrink-0" />
    </button>
  )
}
