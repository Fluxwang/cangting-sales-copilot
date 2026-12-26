/** 澜析标志「字母 L 折流」。深色顶栏上用 onDark，浅底深字才分得开。标签页图标是 assets/favicon.svg，改图形要同步 */
export function BrandMark({ onDark = false, className }: { onDark?: boolean; className: string }) {
  const main = onDark ? 'fill-chrome' : 'fill-on-solid'
  return (
    <svg aria-hidden="true" viewBox="0 0 64 64" className={`shrink-0 ${className}`}>
      <rect width="64" height="64" rx="16" className={onDark ? 'fill-chrome-accent' : 'fill-brand'} />
      <path d="M15 18.5C15 15.5 17.8 13.2 21 14.1L25 15.2V47C25 49.2 23.2 51 21 51H19C16.8 51 15 49.2 15 47V18.5Z" className={main} />
      <rect x="29" y="31" width="13" height="8" rx="4" className={onDark ? 'fill-brand' : 'fill-brand-line'} />
      <circle cx="47.5" cy="35" r="3.5" className={onDark ? 'fill-on-solid' : 'fill-chrome-accent'} />
      <rect x="29" y="43" width="21" height="8" rx="4" className={main} />
    </svg>
  )
}
