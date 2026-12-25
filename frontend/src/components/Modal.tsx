import { useEffect, useRef, type ReactNode } from 'react'
import { toneSoft, toneText } from '../lib/tone'
import type { Tone } from '../types/api'
import { cx } from './ui'

/**
 * 弹窗外壳，尺寸与间距对应 Figma「第二版」的两个弹窗：
 * 头部（标题 + 标签 + 关闭）、可滚动的正文、底部（左侧提示 + 右侧按钮）。
 */
export function Modal({ label, title, badge, footnote, actions, hidden = false, onClose, children }: {
  /** 读屏用的弹窗名称 */
  label: string
  title: string
  badge?: ReactNode
  footnote?: ReactNode
  actions?: ReactNode
  /** 暂时收起但保留内部状态 */
  hidden?: boolean
  onClose: () => void
  children: ReactNode
}) {
  const panel = useRef<HTMLDivElement>(null)

  // 内部没有自动聚焦的控件时，让键盘焦点落在弹窗上
  useEffect(() => {
    if (!panel.current?.contains(document.activeElement)) panel.current?.focus()
  }, [])

  return (
    <div className={cx('fixed inset-0 z-40 items-center justify-center bg-ink/30 p-3 lg:p-6', hidden ? 'hidden' : 'flex')} onClick={onClose}>
      <div
        ref={panel}
        tabIndex={-1}
        role="dialog"
        aria-modal="true"
        aria-label={label}
        className="flex max-h-full w-full max-w-[520px] flex-col gap-3.5 rounded-xl border border-line bg-card px-5 py-4.5 shadow-[0_12px_32px_#141f3d1f] outline-none"
        onClick={(e) => e.stopPropagation()}
      >
        <header className="flex shrink-0 items-center justify-between gap-2">
          <div className="flex min-w-0 items-center gap-2">
            <h2 className="truncate text-[15px]/[23px] font-bold max-lg:whitespace-normal">{title}</h2>
            {badge}
          </div>
          <button type="button" aria-label="关闭" className="shrink-0 text-[13px]/5 text-mute hover:text-ink" onClick={onClose}>✕</button>
        </header>
        <div className="flex min-h-0 flex-col gap-3.5 overflow-y-auto">{children}</div>
        {(footnote || actions) && (
          <footer className="flex shrink-0 flex-wrap items-center justify-between gap-x-3 gap-y-2">
            <span className="text-[11px]/[17px] text-mute">{footnote}</span>
            <div className="ml-auto flex shrink-0 items-start gap-2">{actions}</div>
          </footer>
        )}
      </div>
    </div>
  )
}

/** 正文里的底色提示块：小标题加若干行 */
export function Notice({ tone = 'neutral', title, children }: { tone?: Tone; title: string; children: ReactNode }) {
  return (
    <section
      aria-label={title}
      className={cx('flex shrink-0 flex-col gap-1.5 rounded-lg px-3 py-2.5 text-xs/[18px] text-ink', tone === 'neutral' ? 'bg-soft' : toneSoft[tone].split(' ')[0])}
    >
      <h3 className={cx('text-[11px]/[17px] font-bold', toneText[tone])}>{title}</h3>
      {children}
    </section>
  )
}

/** 带小标题的表单项 */
export function Field({ label, className, children }: { label: string; className?: string; children: ReactNode }) {
  return (
    <label className={cx('flex shrink-0 flex-col gap-1.5', className)}>
      <span className="text-[11px]/[17px] font-bold text-sub">{label}</span>
      {children}
    </label>
  )
}
