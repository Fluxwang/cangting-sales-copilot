import type * as T from '../../types/api'
import { ApiError, type Method } from '../client'
import { db } from './data'

type Handler = (params: string[], body: any, query: URLSearchParams) => unknown

const notFound = () => {
  throw new ApiError(404, '暂无数据（设计稿未提供这部分内容）')
}
const pick = <V>(map: Record<string, V>, key: string): V => map[key] ?? notFound()

let seq = 0

const routes: [Method, RegExp, Handler][] = [
  ['GET', /^\/me$/, () => db.me],
  ['GET', /^\/projects$/, () => db.projects],
  ['GET', /^\/projects\/([^/]+)\/follow-up$/, ([p]) => pick(db.followUp, p!)],
  ['GET', /^\/projects\/([^/]+)\/todos$/, ([p]) => pick(db.todos, p!)],
  ['GET', /^\/projects\/([^/]+)\/people$/, ([p]) => pick(db.people, p!)],
  ['GET', /^\/projects\/([^/]+)\/materials$/, ([p]) => pick(db.materials, p!)],
  ['GET', /^\/projects\/([^/]+)\/materials\/recording$/, ([p]) => pick(db.recording, p!)],
  ['GET', /^\/projects\/([^/]+)\/materials\/wechat$/, ([p]) => pick(db.wechat, p!)],
  ['GET', /^\/projects\/([^/]+)\/materials\/memo$/, ([p]) => pick(db.memo, p!)],
  ['GET', /^\/projects\/([^/]+)\/materials\/card$/, ([p]) => pick(db.card, p!)],
  ['GET', /^\/sources\/([^/]+)$/, ([id]) => pick(db.sources, id!)],
  ['GET', /^\/drafts\/([^/]+)$/, ([id]) => pick(db.drafts, id!)],
  [
    'GET',
    /^\/projects\/([^/]+)\/assistant\/thread$/,
    ([p], _, q) => pick(pick(db.threads, p!), q.get('context')!),
  ],
  [
    'PATCH',
    /^\/projects\/([^/]+)\/todos\/([^/]+)$/,
    ([p, id], body) => {
      const todo = pick(db.todos, p!).flatMap((g) => g.items).find((t) => t.id === id) ?? notFound()
      todo.done = body.done
      return todo
    },
  ],
  [
    'POST',
    /^\/projects\/([^/]+)\/leads\/([^/]+)\/convert$/,
    ([p, id]) => {
      const lead = pick(db.followUp, p!).leads.find((l) => l.id === id) ?? notFound()
      lead.converted = true
      return lead
    },
  ],
  [
    'PATCH',
    /^\/projects\/([^/]+)\/materials\/recording\/speakers\/([^/]+)$/,
    ([p, id], body) => {
      const speaker = pick(db.recording, p!).speakers.find((s) => s.id === id) ?? notFound()
      speaker.assignedId = body.assignedId
      return speaker
    },
  ],
  [
    'POST',
    /^\/projects\/([^/]+)\/assistant\/messages$/,
    ([p], body) => {
      const thread = pick(pick(db.threads, p!), body.context)
      const added: T.AssistantMessage[] = [
        { id: `u${++seq}`, role: 'user', text: body.text },
        { id: `a${++seq}`, role: 'assistant', text: '（演示模式）尚未接入后端，接入后这里返回 AI 回复。' },
      ]
      thread.messages.push(...added)
      return { messages: added }
    },
  ],
  [
    'POST',
    /^\/projects\/([^/]+)\/uploads$/,
    (_, body: FormData) =>
      (body.getAll('files') as File[]).map<T.UploadResult>((f) => ({
        id: `f${++seq}`,
        fileName: f.name,
        status: 'processing',
      })),
  ],
]

export async function mockRequest(method: Method, url: string, body?: unknown): Promise<unknown> {
  const { pathname, searchParams } = new URL(url, 'http://mock')
  for (const [m, pattern, handler] of routes) {
    const match = m === method && pattern.exec(pathname)
    if (match) return structuredClone(handler(match.slice(1), body, searchParams))
  }
  return notFound()
}
