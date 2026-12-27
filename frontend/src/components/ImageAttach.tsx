import { useRef } from 'react'
import type { ImageAttachment } from '../lib/useImageAttachment'
import { Icon } from './icons'
import { cx } from './ui'

export function ImageButton({ attachment, disabled, className }: {
  attachment: ImageAttachment
  disabled: boolean
  className?: string
}) {
  const inputRef = useRef<HTMLInputElement>(null)
  return (
    <>
      <input
        ref={inputRef}
        type="file"
        accept="image/*"
        hidden
        onChange={(e) => {
          const file = e.target.files?.[0]
          // 清空后再次选同一张图也会触发
          e.target.value = ''
          if (file) void attachment.pick(file)
        }}
      />
      <button
        type="button"
        aria-label="添加图片"
        title="添加图片"
        disabled={disabled}
        onClick={() => inputRef.current?.click()}
        className={cx(
          'flex size-8 shrink-0 items-center justify-center rounded-md text-sub transition-[background-color,color,transform] duration-150 hover:bg-fill hover:text-brand active:scale-95 disabled:opacity-50',
          className,
        )}
      >
        <Icon name="image" className="size-4" />
      </button>
    </>
  )
}

export function ImagePreview({ attachment, className }: { attachment: ImageAttachment; className?: string }) {
  if (attachment.error) return <p role="alert" className={cx('text-danger', className)}>{attachment.error}</p>
  if (!attachment.image) return null
  return (
    <div className={cx('animate-fade-in relative w-fit', className)}>
      <img src={attachment.image} alt="待发送的图片" className="h-16 max-w-40 rounded-md border border-line object-cover" />
      <button
        type="button"
        aria-label="移除图片"
        onClick={() => attachment.set()}
        className="absolute -top-2 -right-2 flex size-5 items-center justify-center rounded-full bg-ink text-[13px]/none text-on-solid after:absolute after:-inset-2"
      >
        ×
      </button>
    </div>
  )
}
