import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import type * as T from '../types/api'
import { request } from './client'

const project = (id: string) => `/projects/${encodeURIComponent(id)}`

function useGet<D>(path: string, enabled = true) {
  return useQuery({ queryKey: [path], queryFn: () => request<D>('GET', path), enabled })
}

export const useMe = () => useGet<T.CurrentUser>('/me')
export const useProjects = () => useGet<T.Project[]>('/projects')
export const useFollowUp = (pid: string) => useGet<T.FollowUp>(`${project(pid)}/follow-up`)
export const useTodos = (pid: string) => useGet<T.TodoGroup[]>(`${project(pid)}/todos`)
export const usePeople = (pid: string) => useGet<T.PeopleBoard>(`${project(pid)}/people`)
export const useMaterials = (pid: string) => useGet<T.MaterialSummary[]>(`${project(pid)}/materials`)
export const useRecording = (pid: string) => useGet<T.Recording>(`${project(pid)}/materials/recording`)
export const useWechat = (pid: string) => useGet<T.WechatLog>(`${project(pid)}/materials/wechat`)
export const useMemoNote = (pid: string) => useGet<T.Memo>(`${project(pid)}/materials/memo`)
export const useProjectCard = (pid: string) => useGet<T.ProjectCard>(`${project(pid)}/materials/card`)
export const useSource = (id: string) => useGet<T.SourceDetail>(`/sources/${encodeURIComponent(id)}`)
export const useDraft = (id: string) => useGet<T.Draft>(`/drafts/${encodeURIComponent(id)}`)
export const useThread = (pid: string, context: T.AssistantContext) =>
  useGet<T.AssistantThread>(`${project(pid)}/assistant/thread?context=${context}`)

/** 写操作成功后整体失效缓存，数据量小，不做精细更新 */
function useWrite<V, R = unknown>(run: (vars: V) => Promise<R>) {
  const client = useQueryClient()
  return useMutation({ mutationFn: run, onSuccess: () => client.invalidateQueries() })
}

export const useToggleTodo = (pid: string) =>
  useWrite((v: { id: string; done: boolean }) =>
    request('PATCH', `${project(pid)}/todos/${v.id}`, { done: v.done }),
  )

export const useConvertLead = (pid: string) =>
  useWrite((id: string) => request('POST', `${project(pid)}/leads/${id}/convert`))

export const useAssignSpeaker = (pid: string) =>
  useWrite((v: { speakerId: string; assignedId: string }) =>
    request('PATCH', `${project(pid)}/materials/recording/speakers/${v.speakerId}`, {
      assignedId: v.assignedId,
    }),
  )

export const useSendMessage = (pid: string, context: T.AssistantContext) =>
  useWrite((text: string) =>
    request('POST', `${project(pid)}/assistant/messages`, { context, text }),
  )

export const useUpload = (pid: string) =>
  useWrite((files: File[]) => {
    const form = new FormData()
    files.forEach((f) => form.append('files', f))
    return request<T.UploadResult[]>('POST', `${project(pid)}/uploads`, form)
  })
