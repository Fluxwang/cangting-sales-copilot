import { useClearThread } from '../api/hooks'
import { useOverlay } from './overlay'

/** 只清空对话，待办、线索和说话人保留；桌面侧栏与手机端共用 */
export function ClearThread({ projectId, disabled, onCleared }: {
  projectId: string
  disabled: boolean
  onCleared: () => void
}) {
  const clear = useClearThread(projectId)
  const { toast } = useOverlay()
  return (
    <button
      type="button"
      disabled={disabled || clear.isPending}
      onClick={() => {
        if (window.confirm('清空这段对话？待办、线索和说话人会保留。')) {
          clear.mutate(undefined, { onSuccess: onCleared, onError: (e) => toast(e.message) })
        }
      }}
      className="mx-auto block rounded-[5px] px-1.5 py-0.5 text-[11px]/4 font-medium text-mute transition-[background-color,color] duration-150 hover:bg-fill hover:text-sub disabled:opacity-50"
    >
      清空对话
    </button>
  )
}
