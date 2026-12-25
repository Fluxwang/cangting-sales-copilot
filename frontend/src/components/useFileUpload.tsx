import { useRef } from 'react'
import { useUpload } from '../api/hooks'
import { useOverlay } from './overlay'

export function useFileUpload(projectId: string) {
  const upload = useUpload(projectId)
  const { toast } = useOverlay()
  const input = useRef<HTMLInputElement>(null)

  const send = (files: FileList | null) => {
    if (!files?.length) return
    upload.mutate([...files], {
      onSuccess: (items) => toast(`已接收 ${items.length} 个文件，正在解析归档`),
      onError: (e) => toast(e.message),
    })
  }

  return {
    send,
    /** accept 形如 "audio/*"，不传则不限类型 */
    pick: (accept = '') => {
      if (!input.current) return
      input.current.accept = accept
      input.current.click()
    },
    input: (
      <input ref={input} type="file" multiple hidden onChange={(e) => { send(e.target.files); e.target.value = '' }} />
    ),
  }
}
