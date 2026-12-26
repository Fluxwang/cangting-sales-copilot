import type { ButtonHTMLAttributes, ReactNode } from 'react'
import { personSoft, toneIcon, toneSoft } from '../lib/tone'
import type { PersonRole, Tag, Tone } from '../types/api'
import { Icon } from './icons'

export function cx(...parts: (string | false | null | undefined)[]) {
  return parts.filter(Boolean).join(' ')
}

const chipBase = 'inline-flex shrink-0 items-center gap-1 rounded px-2 py-0.5 text-[11px]/4 font-medium whitespace-nowrap'

/** 状态标签，不可点。raised：放在有底色的行上时改用白底 */
export function Chip({ tone, raised, children }: { tone: Tone; raised?: boolean; children: ReactNode }) {
  const icon = toneIcon[tone]
  return (
    <span className={cx(chipBase, toneSoft[tone], raised && 'bg-card!')}>
      {icon && <Icon name={icon} className="size-[11px]" />}
      {children}
    </span>
  )
}

export const TagChip = ({ tag, raised }: { tag: Tag; raised?: boolean }) => (
  <Chip tone={tag.tone} raised={raised}>{tag.label}</Chip>
)

/** 人物标签：姓名、说话人编号、职责。role 为 null 表示不是人物 */
export const PersonChip = ({ role, children }: { role: PersonRole | null; children: ReactNode }) => (
  <span className={cx(chipBase, role ? personSoft[role] : toneSoft.muted)}>{children}</span>
)

/** 轻量细环加载指示器，颜色随当前文字色 */
export function Spinner({ className = 'size-3' }: { className?: string }) {
  return (
    <span
      aria-hidden="true"
      className={cx(
        'inline-block shrink-0 animate-spin rounded-full border-2 border-current/25 border-t-current motion-reduce:animate-none',
        className,
      )}
    />
  )
}

/** 基于 CSS Grid 行高的平滑折叠容器，闭合时自动禁用交互与读屏访问 */
export function Collapsible({ open, className, contentClassName, children }: {
  open: boolean
  className?: string
  contentClassName?: string
  children: ReactNode
}) {
  return (
    <div
      aria-hidden={!open || undefined}
      inert={!open || undefined}
      className={cx(
        'grid transition-[grid-template-rows,opacity] duration-[240ms] ease-smooth',
        open ? 'grid-rows-[1fr] opacity-100' : 'grid-rows-[0fr] opacity-0',
        className,
      )}
    >
      <div className={cx('min-h-0 overflow-hidden', contentClassName)}>
        {children}
      </div>
    </div>
  )
}

/** 筛选、切换类小按钮：浅底加边表示选中 */
export const Toggle = ({ active, ...props }: ButtonHTMLAttributes<HTMLButtonElement> & { active: boolean }) => (
  <button
    type="button"
    aria-pressed={active}
    className={cx(
      'rounded border px-2 py-0.5 text-[11px]/4 font-medium transition-[background-color,border-color,color,transform] duration-150 ease-smooth active:scale-[0.97]',
      active
        ? 'border-brand-line bg-brand-soft text-brand'
        : 'border-line-strong bg-card text-ink hover:border-line-control hover:bg-soft',
    )}
    {...props}
  />
)

export function Button({ variant = 'outline', size = 'sm', className, ...props }: ButtonHTMLAttributes<HTMLButtonElement> & {
  variant?: 'primary' | 'outline'
  size?: 'sm' | 'md'
}) {
  return (
    <button
      type="button"
      className={cx(
        'inline-flex shrink-0 items-center justify-center gap-1 font-medium whitespace-nowrap transition-[background-color,border-color,color,box-shadow,transform,opacity] duration-150 ease-smooth focus-visible:ring-2 focus-visible:ring-brand/30 focus-visible:ring-offset-1 focus-visible:outline-none disabled:opacity-50 enabled:active:scale-[0.97]',
        size === 'sm' ? 'rounded-[5px] px-2.5 py-1 text-[11px]/4' : 'rounded-md px-3 py-1.5 text-xs/[18px]',
        variant === 'primary'
          ? 'bg-brand text-on-solid enabled:hover:bg-brand-hover'
          : 'border border-line-strong bg-card text-ink enabled:hover:border-line-control enabled:hover:bg-soft',
        className,
      )}
      {...props}
    />
  )
}

export const Card = ({ className, children }: { className?: string; children: ReactNode }) => (
  <section className={cx('rounded-[10px] border border-line bg-card', className)}>{children}</section>
)

export function PageContainer({ className, children }: {
  className?: string
  children: ReactNode
}) {
  return (
    <div className={cx('animate-page-in mx-auto w-full max-w-[1440px]', className)}>
      {children}
    </div>
  )
}

/** 统一处理加载与错误态。重试时错误会先清掉，回到加载中 */
export function Query<D>({ query, children }: {
  query: { data: D | undefined; error: Error | null; refetch: () => unknown }
  children: (data: D) => ReactNode
}) {
  if (query.data !== undefined) return children(query.data)
  return (
    <div className="animate-fade-in p-6 text-center text-mute" role={query.error ? 'alert' : 'status'}>
      {query.error ? (
        <>
          <p className="mb-2.5">{query.error.message}</p>
          <Button onClick={() => query.refetch()}>重试</Button>
        </>
      ) : (
        <span className="inline-flex items-center gap-2">
          <Spinner className="size-3.5 text-brand" />
          加载中…
        </span>
      )}
    </div>
  )
}
