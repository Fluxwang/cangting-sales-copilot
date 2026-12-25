import {
  useEffect,
  useId,
  useLayoutEffect,
  useRef,
  useState,
  type CSSProperties,
  type KeyboardEvent,
} from 'react'
import { createPortal } from 'react-dom'
import { usePresence } from '../lib/motion'
import { Icon } from './icons'
import { cx } from './ui'

export interface SelectOption<T extends string = string> {
  value: T
  label: string
  disabled?: boolean
}

export interface SelectProps<T extends string = string> {
  value: T
  options: readonly SelectOption<T>[]
  onChange: (value: T) => void
  /** 读屏名称（无可见 label 时使用） */
  ariaLabel?: string
  /** 关联外部可见 label 的 id */
  ariaLabelledBy?: string
  placeholder?: string
  disabled?: boolean
  /** sm: 卡片内紧凑控件；md: 弹窗/表单控件 */
  size?: 'sm' | 'md'
  /** 下拉面板相对触发器的水平对齐方式，空间不足时自动避让视口边界 */
  align?: 'start' | 'end'
  className?: string
}

const GAP = 4
const VIEWPORT_PAD = 12
const MAX_MENU_HEIGHT = 240

function findFirstEnabledIndex<T extends string>(options: readonly SelectOption<T>[]) {
  return options.findIndex((o) => !o.disabled)
}

function findLastEnabledIndex<T extends string>(options: readonly SelectOption<T>[]) {
  for (let i = options.length - 1; i >= 0; i -= 1) {
    if (!options[i]!.disabled) return i
  }
  return -1
}

function findNextEnabledIndex<T extends string>(
  options: readonly SelectOption<T>[],
  start: number,
  step: 1 | -1,
) {
  let i = start + step
  while (i >= 0 && i < options.length) {
    if (!options[i]!.disabled) return i
    i += step
  }
  return start >= 0 && start < options.length && !options[start]!.disabled ? start : -1
}

export function Select<T extends string = string>({
  value,
  options,
  onChange,
  ariaLabel,
  ariaLabelledBy,
  placeholder,
  disabled = false,
  size = 'sm',
  align = 'start',
  className,
}: SelectProps<T>) {
  const [open, setOpen] = useState(false)
  const [activeIndex, setActiveIndex] = useState(-1)
  const [menuStyle, setMenuStyle] = useState<CSSProperties | null>(null)
  const [placement, setPlacement] = useState<'below' | 'above'>('below')
  const { mounted, state } = usePresence(open, 140)

  const triggerRef = useRef<HTMLButtonElement>(null)
  const menuRef = useRef<HTMLDivElement>(null)
  const optionRefs = useRef<(HTMLDivElement | null)[]>([])

  const listboxId = useId()
  const optionId = (index: number) => `${listboxId}-option-${index}`

  const selectedIndex = options.findIndex((o) => o.value === value)
  const selected = selectedIndex >= 0 ? options[selectedIndex] : undefined

  const closeMenu = (restoreFocus = false) => {
    setOpen(false)
    setActiveIndex(-1)
    if (restoreFocus) triggerRef.current?.focus()
  }

  const openMenu = (initialIndex?: number) => {
    if (disabled) return
    const fallback =
      selectedIndex >= 0 && !options[selectedIndex]?.disabled
        ? selectedIndex
        : -1
    setMenuStyle(null)
    setActiveIndex(initialIndex ?? fallback)
    setOpen(true)
  }

  const selectOption = (opt: SelectOption<T>) => {
    closeMenu(true)
    if (opt.value !== value) onChange(opt.value)
  }

  useEffect(() => {
    if (disabled && open) {
      setOpen(false)
      setActiveIndex(-1)
    }
  }, [disabled, open])

  useLayoutEffect(() => {
    if (!open || !triggerRef.current || !menuRef.current) return
    const triggerRect = triggerRef.current.getBoundingClientRect()
    const menuEl = menuRef.current
    const menuRect = menuEl.getBoundingClientRect()

    const minWidth = Math.ceil(triggerRect.width)
    const menuWidth = Math.max(minWidth, Math.ceil(menuRect.width))
    const desiredLeft = align === 'end' ? triggerRect.right - menuWidth : triggerRect.left
    const left = Math.max(VIEWPORT_PAD, Math.min(desiredLeft, window.innerWidth - menuWidth - VIEWPORT_PAD))

    const spaceBelow = window.innerHeight - triggerRect.bottom - GAP - VIEWPORT_PAD
    const spaceAbove = triggerRect.top - GAP - VIEWPORT_PAD
    const menuHeight = Math.min(Math.ceil(menuEl.scrollHeight) + 2, MAX_MENU_HEIGHT)

    if (spaceBelow < menuHeight && spaceAbove > spaceBelow) {
      setPlacement('above')
      setMenuStyle({
        left,
        bottom: window.innerHeight - triggerRect.top + GAP,
        minWidth,
        maxHeight: Math.min(MAX_MENU_HEIGHT, Math.max(80, Math.floor(spaceAbove))),
      })
    } else {
      setPlacement('below')
      setMenuStyle({
        left,
        top: triggerRect.bottom + GAP,
        minWidth,
        maxHeight: Math.min(MAX_MENU_HEIGHT, Math.max(80, Math.floor(spaceBelow))),
      })
    }
  }, [open, align, options.length])

  useEffect(() => {
    if (!open) return

    const onPointerDown = (e: PointerEvent) => {
      const target = e.target as Node
      if (triggerRef.current?.contains(target) || menuRef.current?.contains(target)) return
      closeMenu(false)
    }

    const onKeyDown = (e: globalThis.KeyboardEvent) => {
      if (e.key !== 'Escape') return
      e.preventDefault()
      e.stopPropagation()
      closeMenu(true)
    }

    const onScroll = (e: Event) => {
      if (menuRef.current?.contains(e.target as Node)) return
      closeMenu(false)
    }

    const onResize = () => closeMenu(false)

    document.addEventListener('pointerdown', onPointerDown)
    window.addEventListener('keydown', onKeyDown, true)
    window.addEventListener('scroll', onScroll, true)
    window.addEventListener('resize', onResize)
    return () => {
      document.removeEventListener('pointerdown', onPointerDown)
      window.removeEventListener('keydown', onKeyDown, true)
      window.removeEventListener('scroll', onScroll, true)
      window.removeEventListener('resize', onResize)
    }
  }, [open])

  useEffect(() => {
    if (open && activeIndex >= 0) {
      optionRefs.current[activeIndex]?.scrollIntoView({ block: 'nearest' })
    }
  }, [open, activeIndex])

  const handleKeyDown = (e: KeyboardEvent<HTMLButtonElement>) => {
    if (disabled) return

    if (!open) {
      if (e.key === 'ArrowDown' || e.key === 'Enter' || e.key === ' ') {
        e.preventDefault()
        const start =
          selectedIndex >= 0 && !options[selectedIndex]?.disabled
            ? selectedIndex
            : findFirstEnabledIndex(options)
        openMenu(start)
      } else if (e.key === 'ArrowUp') {
        e.preventDefault()
        const start =
          selectedIndex >= 0 && !options[selectedIndex]?.disabled
            ? selectedIndex
            : findLastEnabledIndex(options)
        openMenu(start)
      }
      return
    }

    if (e.key === 'ArrowDown') {
      e.preventDefault()
      const next =
        activeIndex < 0
          ? findFirstEnabledIndex(options)
          : findNextEnabledIndex(options, activeIndex, 1)
      if (next >= 0) setActiveIndex(next)
    } else if (e.key === 'ArrowUp') {
      e.preventDefault()
      const prev =
        activeIndex < 0
          ? findLastEnabledIndex(options)
          : findNextEnabledIndex(options, activeIndex, -1)
      if (prev >= 0) setActiveIndex(prev)
    } else if (e.key === 'Home') {
      e.preventDefault()
      const first = findFirstEnabledIndex(options)
      if (first >= 0) setActiveIndex(first)
    } else if (e.key === 'End') {
      e.preventDefault()
      const last = findLastEnabledIndex(options)
      if (last >= 0) setActiveIndex(last)
    } else if (e.key === 'Enter' || e.key === ' ') {
      e.preventDefault()
      const opt = activeIndex >= 0 ? options[activeIndex] : undefined
      if (opt && !opt.disabled) selectOption(opt)
      else closeMenu(true)
    } else if (e.key === 'Tab') {
      closeMenu(false)
    }
  }

  return (
    <>
      <button
        ref={triggerRef}
        type="button"
        role="combobox"
        aria-haspopup="listbox"
        aria-expanded={open}
        aria-controls={open ? listboxId : undefined}
        aria-activedescendant={open && activeIndex >= 0 ? optionId(activeIndex) : undefined}
        aria-label={ariaLabel}
        aria-labelledby={ariaLabelledBy}
        disabled={disabled}
        title={selected?.label}
        onClick={() => (open ? closeMenu(false) : openMenu())}
        onKeyDown={handleKeyDown}
        className={cx(
          'inline-flex items-center justify-between border bg-card font-medium text-ink transition-[background-color,border-color,color,box-shadow,transform] duration-150 ease-smooth outline-none disabled:cursor-not-allowed disabled:opacity-50 enabled:active:scale-[0.98]',
          size === 'sm'
            ? 'gap-1.5 rounded-[5px] px-2 py-[3px] text-[11px]/4'
            : 'h-8 gap-2 rounded-lg px-2.5 text-xs/5',
          open
            ? 'border-brand ring-2 ring-brand-soft'
            : 'border-line-strong enabled:hover:border-line-control enabled:hover:bg-soft focus-visible:border-brand focus-visible:ring-2 focus-visible:ring-brand-soft',
          className,
        )}
      >
        <span className={cx('min-w-0 truncate', !selected && 'text-mute')}>
          {selected?.label ?? placeholder ?? ''}
        </span>
        <Icon
          name="chevronDown"
          className={cx(
            'transition-transform duration-150 ease-smooth motion-reduce:transition-none',
            size === 'sm' ? 'size-3' : 'size-3.5',
            open ? 'rotate-180 text-brand' : 'text-mute',
          )}
        />
      </button>

      {mounted &&
        createPortal(
          <div
            ref={menuRef}
            id={listboxId}
            role="listbox"
            aria-label={ariaLabel}
            aria-labelledby={ariaLabelledBy}
            aria-hidden={state === 'closed' || undefined}
            className={cx(
              'fixed z-50 w-max max-w-[calc(100vw-24px)] space-y-0.5 overflow-y-auto rounded-lg border border-line-strong bg-card p-1 shadow-[0_8px_24px_#15262a24] outline-none',
              state === 'closed' && 'pointer-events-none',
              menuStyle && (
                placement === 'below'
                  ? (state === 'open' ? 'origin-top animate-popover-in-down' : 'origin-top animate-popover-out-down')
                  : (state === 'open' ? 'origin-bottom animate-popover-in-up' : 'origin-bottom animate-popover-out-up')
              ),
            )}
            style={menuStyle ?? { top: 0, left: 0, maxHeight: MAX_MENU_HEIGHT, visibility: 'hidden' }}
          >
            {options.map((opt, index) => {
              const isSelected = opt.value === value
              const isActive = index === activeIndex
              return (
                <div
                  key={opt.value}
                  ref={(el) => {
                    optionRefs.current[index] = el
                  }}
                  id={optionId(index)}
                  role="option"
                  aria-selected={isSelected}
                  aria-disabled={opt.disabled || undefined}
                  onMouseDown={(e) => e.preventDefault()}
                  onPointerMove={() => {
                    if (!opt.disabled && activeIndex !== index) setActiveIndex(index)
                  }}
                  onClick={() => {
                    if (!opt.disabled) selectOption(opt)
                  }}
                  className={cx(
                    'flex w-full items-center justify-between gap-3 rounded-[5px] border text-left transition-colors',
                    size === 'sm' ? 'px-2 py-1.5 text-[11px]/4' : 'px-2.5 py-1.5 text-xs/[18px]',
                    opt.disabled
                      ? 'cursor-not-allowed border-transparent font-medium text-mute opacity-50'
                      : isSelected && isActive
                        ? 'cursor-pointer border-brand-line bg-brand-soft font-bold text-brand'
                        : isSelected
                          ? 'cursor-pointer border-transparent bg-brand-soft font-bold text-brand'
                          : isActive
                            ? 'cursor-pointer border-transparent bg-soft font-medium text-ink'
                            : 'cursor-pointer border-transparent font-medium text-ink',
                  )}
                >
                  <span className="min-w-0 truncate whitespace-nowrap">{opt.label}</span>
                  <span className="flex size-3 shrink-0 items-center justify-center">
                    {isSelected && <Icon name="check" className="animate-check-pop size-3 text-brand" />}
                  </span>
                </div>
              )
            })}
          </div>,
          document.body,
        )}
    </>
  )
}
