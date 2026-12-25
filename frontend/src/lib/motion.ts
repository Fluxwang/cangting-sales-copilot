import { useEffect, useLayoutEffect, useRef, useState } from 'react'

export interface SlidingIndicator {
  left: number
  top: number
  width: number
  height: number
  animate: boolean
}

/** 安全读取用户是否开启了减少动态效果偏好 */
export function prefersReducedMotion(): boolean {
  if (typeof window === 'undefined' || typeof window.matchMedia !== 'function') return false
  return window.matchMedia('(prefers-reduced-motion: reduce)').matches
}

/**
 * 为浮层、弹窗、提示提供退出动画挂载期。
 * 使用 render 期比对 prevOpen，避免打开时闪帧；开启减少动效时立即卸载。
 */
export function usePresence(open: boolean, exitMs = 160): {
  mounted: boolean
  state: 'open' | 'closed'
} {
  const [mounted, setMounted] = useState(open)
  const [prevOpen, setPrevOpen] = useState(open)

  if (open !== prevOpen) {
    setPrevOpen(open)
    if (open) {
      setMounted(true)
    } else if (prefersReducedMotion()) {
      setMounted(false)
    }
  }

  useEffect(() => {
    if (open || !mounted) return
    if (prefersReducedMotion()) {
      setMounted(false)
      return
    }
    const timer = window.setTimeout(() => setMounted(false), exitMs)
    return () => window.clearTimeout(timer)
  }, [open, mounted, exitMs])

  return {
    mounted: open || mounted,
    state: open ? 'open' : 'closed',
  }
}

/** 保留最近一次非空值，防止浮层在退出动画期间变成空白 */
export function useRetainedValue<T>(value: T | null | undefined): T | null | undefined {
  const [retained, setRetained] = useState<T | null | undefined>(value)
  if (value != null && !Object.is(value, retained)) {
    setRetained(value)
  }
  return value ?? retained
}

/**
 * 追踪导航容器内 [aria-current="page"] 的位置与尺寸，驱动滑动指示条。
 * 首次测量和容器尺寸变化/字体加载校准时关闭过渡，仅在切换项时滑动。
 */
export function useSlidingIndicator<E extends HTMLElement = HTMLElement>(measureKey: string) {
  const containerRef = useRef<E>(null)
  const hasMeasuredRef = useRef(false)
  const [indicator, setIndicator] = useState<SlidingIndicator | null>(null)

  useLayoutEffect(() => {
    const container = containerRef.current
    if (!container) return

    const measure = (animate: boolean) => {
      const active = container.querySelector<HTMLElement>('[aria-current="page"]')
      if (!active) {
        setIndicator(null)
        return
      }
      const next: SlidingIndicator = {
        left: active.offsetLeft,
        top: active.offsetTop,
        width: active.offsetWidth,
        height: active.offsetHeight,
        animate: animate && hasMeasuredRef.current,
      }
      hasMeasuredRef.current = true
      setIndicator((prev) =>
        prev &&
        prev.left === next.left &&
        prev.top === next.top &&
        prev.width === next.width &&
        prev.height === next.height
          ? prev
          : next,
      )
    }

    measure(true)

    const observer = typeof ResizeObserver !== 'undefined'
      ? new ResizeObserver(() => measure(false))
      : null
    observer?.observe(container)

    let cancelled = false
    document.fonts?.ready.then(() => {
      if (!cancelled) measure(false)
    })

    return () => {
      cancelled = true
      observer?.disconnect()
    }
  }, [measureKey])

  return { containerRef, indicator }
}
