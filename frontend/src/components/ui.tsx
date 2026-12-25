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

/** 筛选、切换类小按钮：浅底加边表示选中 */
export const Toggle = ({ active, ...props }: ButtonHTMLAttributes<HTMLButtonElement> & { active: boolean }) => (
  <button
    type="button"
    aria-pressed={active}
    className={cx('rounded border px-2 py-0.5 text-[11px]/4 font-medium', active ? 'border-brand-line bg-brand-soft text-brand' : 'border-line-strong bg-card text-ink hover:bg-soft')}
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
        'inline-flex shrink-0 items-center justify-center gap-1 font-medium whitespace-nowrap transition disabled:opacity-50',
        size === 'sm' ? 'rounded-[5px] px-2.5 py-1 text-[11px]/4' : 'rounded-md px-3 py-1.5 text-xs/[18px]',
        variant === 'primary' ? 'bg-brand text-on-solid enabled:hover:bg-brand-hover' : 'border border-line-strong bg-card text-ink enabled:hover:bg-soft',
        className,
      )}
      {...props}
    />
  )
}

export const Card = ({ className, children }: { className?: string; children: ReactNode }) => (
  <section className={cx('rounded-[10px] border border-line bg-card', className)}>{children}</section>
)

export function PageContainer({ size = 'wide', className, children }: {
  /** wide: 看板类页面（1440px，对齐设计基准）；reading: 资料阅读类页面（1160px，控制行长） */
  size?: 'wide' | 'reading'
  className?: string
  children: ReactNode
}) {
  return (
    <div className={cx('mx-auto w-full', size === 'wide' ? 'max-w-[1440px]' : 'max-w-[1160px]', className)}>
      {children}
    </div>
  )
}

/** 统一处理加载与错误态 */
export function Query<D>({ query, children }: {
  query: { data: D | undefined; error: Error | null }
  children: (data: D) => ReactNode
}) {
  if (query.data !== undefined) return children(query.data)
  return (
    <div className="p-6 text-center text-mute" role={query.error ? 'alert' : 'status'}>
      {query.error ? query.error.message : '加载中…'}
    </div>
  )
}
