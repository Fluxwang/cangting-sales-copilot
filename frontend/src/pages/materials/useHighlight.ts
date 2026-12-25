import { useCallback } from 'react'
import { useSearchParams } from 'react-router'
import { prefersReducedMotion } from '../../lib/motion'

/** 从原文溯源跳转过来时，定位并高亮 ?line= 指定的那一行 */
export function useHighlight() {
  const [params, setParams] = useSearchParams()
  const lineId = params.get('line')
  const scrollRef = useCallback((node: HTMLElement | null) => {
    if (!node || !lineId) return
    requestAnimationFrame(() => {
      node.scrollIntoView({
        block: 'center',
        behavior: prefersReducedMotion() ? 'auto' : 'smooth',
      })
    })
  }, [lineId])
  return { lineId, params, setParams, scrollRef }
}
