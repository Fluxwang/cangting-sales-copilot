import { useCallback } from 'react'
import { useSearchParams } from 'react-router'

/** 从原文溯源跳转过来时，定位并高亮 ?line= 指定的那一行 */
export function useHighlight() {
  const [params, setParams] = useSearchParams()
  const lineId = params.get('line')
  const scrollRef = useCallback((node: HTMLElement | null) => node?.scrollIntoView({ block: 'center' }), [])
  return { lineId, params, setParams, scrollRef }
}
