import { useEffect, useRef } from 'react'
import type { AssistantMessage } from '../types/api'
import { prefersReducedMotion } from './motion'

export function useThreadScroll(visible: boolean, messages: AssistantMessage[] | undefined, pending: boolean) {
  const listRef = useRef<HTMLDivElement>(null)
  const scrollTargetRef = useRef<HTMLDivElement>(null)
  const didInitialScroll = useRef(false)
  const wasVisible = useRef(visible)
  const ready = messages !== undefined
  const latestId = messages?.at(-1)?.id

  useEffect(() => {
    const openingNow = visible && !wasVisible.current
    wasVisible.current = visible
    if (!visible) return

    const list = listRef.current
    const target = scrollTargetRef.current
    if (list && target) {
      const smooth = didInitialScroll.current && !openingNow && !prefersReducedMotion()
      // 能放下就显示完整气泡，长回答从开头读起。
      const top = target.offsetTop - Math.max(0, list.clientHeight - target.offsetHeight)
      list.scrollTo({ top, behavior: smooth ? 'smooth' : 'auto' })
    }
    if (ready) didInitialScroll.current = true
  }, [latestId, pending, ready, visible])

  return { listRef, scrollTargetRef }
}
