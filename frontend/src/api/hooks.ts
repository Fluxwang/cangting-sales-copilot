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
export const useProductNote = (pid: string) => useGet<T.Memo>(`${project(pid)}/materials/product`)
export const useProjectCard = (pid: string) => useGet<T.ProjectCard>(`${project(pid)}/materials/card`)
export const useSource = (id: string) => useGet<T.SourceDetail>(`/sources/${encodeURIComponent(id)}`)
export const useDraft = (id: string) => useGet<T.Draft>(`/drafts/${encodeURIComponent(id)}`)
export const useThread = (pid: string) => useGet<T.AssistantThread>(`${project(pid)}/assistant/thread`)

/** 写操作成功后整体失效缓存，数据量小，不做精细更新 */
function useWrite<V, R = unknown>(run: (vars: V) => Promise<R>) {
  const client = useQueryClient()
  return useMutation({ mutationFn: run, onSuccess: () => client.invalidateQueries() })
}

export const useToggleTodo = (pid: string) =>
  useWrite((v: { id: string; done: boolean }) =>
    request('PATCH', `${project(pid)}/todos/${v.id}`, { done: v.done }),
  )

export const useMarkLead = (pid: string) =>
  useWrite((v: { id: string; marked: boolean }) => request('PATCH', `${project(pid)}/leads/${v.id}`, { marked: v.marked }))

export const useResetDemo = () => useWrite(() => request('POST', '/demo/reset'))

export const useAssignSpeaker = (pid: string) =>
  useWrite((v: { speakerId: string; assignedId: string }) =>
    request('PATCH', `${project(pid)}/materials/recording/speakers/${v.speakerId}`, {
      assignedId: v.assignedId,
    }),
  )

export const useConfirmSpeakers = (pid: string) =>
  useWrite(() =>
    request<{ speakersConfirmed: boolean }>('POST', `${project(pid)}/materials/recording/speakers/confirm`),
  )

/** 提问只改变对话，直接把回答接到缓存里，避免“等待中”和正式消息同时出现 */
export function useSendMessage(pid: string) {
  const client = useQueryClient()
  return useMutation({
    mutationFn: (question: T.AskInput) =>
      request<{ messages: T.AssistantMessage[] }>('POST', `${project(pid)}/assistant/messages`, question),
    onSuccess: ({ messages }) => client.setQueryData<T.AssistantThread>(
      [`${project(pid)}/assistant/thread`],
      (thread) => thread && { messages: [...thread.messages, ...messages] },
    ),
  })
}

export function useClearThread(pid: string) {
  const client = useQueryClient()
  const path = `${project(pid)}/assistant/thread`
  return useMutation({
    mutationFn: () => request<T.AssistantThread>('DELETE', path),
    onSuccess: (thread) => client.setQueryData<T.AssistantThread>([path], thread),
  })
}

export const useCheck = (pid: string) =>
  useMutation({ mutationFn: (v: { route: T.OutboundRoute; text: string }) =>
    request<T.CheckResult>('POST', `${project(pid)}/check`, v),
  })

export const useGenerate = (pid: string) =>
  useMutation({ mutationFn: (v: { route: T.OutboundRoute; purpose: string }) =>
    request<T.DraftResult>('POST', `${project(pid)}/draft`, v),
  })
