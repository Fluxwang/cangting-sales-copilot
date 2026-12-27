/**
 * 前后端接口契约。后端 Pydantic 模型应与这里一一对应（JSON 字段为 camelCase）。
 * 说明见 docs/前端交接文档.md
 */

/**
 * 语义色，后端只给语义，具体颜色由前端决定：
 * - danger  红线，不能说、不能给、不能提（不用于截止时间和急件）
 * - warn    有时限，或现场需要留意
 * - private 限定谁能看、由谁转交
 * - success 已同步、已完成、核对通过（不用于一般的正面信息）
 * - brand   当前定位
 * - neutral / muted 普通状态 / 弱化状态
 */
export type Tone = 'brand' | 'warn' | 'danger' | 'private' | 'success' | 'neutral' | 'muted'

/** 人物角色，决定人物标签颜色：拍板人 / 代理、中转 / 经办、执行 / 我方 */
export type PersonRole = 'decider' | 'agent' | 'staff' | 'self'

export interface Tag {
  label: string
  tone: Tone
}

// ---------- 全局 ----------

export interface CurrentUser {
  name: string
  role: string
}

export interface Project {
  id: string
  name: string
  peopleCount: number
  materialCount: number
  /** 资料截止时间，ISO 8601 */
  materialsAsOf: string
}

// ---------- 原文溯源 ----------

export interface SourceRef {
  /** 用于 GET /sources/{id} */
  id: string
  label: string
  /** 当前最关键的一条，用选中样式显示 */
  emphasis?: boolean
}

export interface SourceDetail {
  id: string
  title: string
  fileLabel: string
  /** 录音内时间点 "00:38" 或消息时间 "13:52" */
  time: string
  speaker: string
  flag?: string | null
  quote: string
  /** 播放时前端会从 time 处开始（仅录音） */
  audioUrl: string | null
  /** 在「项目资料」中的位置，用于跳转并高亮 */
  location: { category: MaterialCategory; segmentId?: string; lineId: string } | null
}

// ---------- 项目跟进 ----------

export interface Alert {
  id: string
  tag: Tag
  text: string
  sources: SourceRef[]
}

export interface Track {
  id: string
  title: string
  badge: Tag
  keyFact: { label: string; value: string; tone: Tone }
  pointsTitle: string
  points: string[]
  /** danger：不可触碰的红线；warn：需要留意的边界 */
  warning: { title: string; text: string; tone: 'danger' | 'warn' } | null
  sources: SourceRef[]
}

export interface Lead {
  id: string
  text: string
  marked: boolean
  sources: SourceRef[]
}

export interface FollowUp {
  /** 无变动时 alerts 为空，展示 statusNote */
  alerts: Alert[]
  alertsNote: string
  statusNote: string | null
  trackHint: string
  tracks: Track[]
  leads: Lead[]
}

export interface Todo {
  id: string
  title: string
  description: string
  done: boolean
  sources: SourceRef[]
  draftId: string | null
}

export interface TodoGroup {
  id: string
  label: string
  tone: Tone
  items: Todo[]
}

export type OutboundRoute = 'to_hexu' | 'via_hexu' | 'direct_yuan'

export interface Draft {
  id: string
  title: string
  route: OutboundRoute | null
  content: string
  /** 仅对内草稿带标签；外发内容的标签由当前去向决定 */
  badge: Tag | null
  /** 写草稿时需要对照的资料，仅对内草稿有。界面按 lead、出处、text 的顺序拼成一句 */
  context: { lead: string; source: SourceRef; text: string }[]
}

export interface CheckIssue {
  ruleId: string
  level: 'block' | 'reminder' | 'confirm'
  basis: 'red_line' | 'commitment' | 'inference' | 'keyword'
  quote: string
  /** 按 Unicode 码点计数，end 不包含在区间内 */
  start: number
  end: number
  reason: string
  sources: SourceRef[]
  replacement: string | null
}

export interface CheckResult {
  status: 'complete' | 'keywords'
  issues: CheckIssue[]
  reason: string | null
  routingReminder?: CheckIssue
}

export interface DraftResult {
  text: string
  check: CheckResult
}

// ---------- 关键人物 ----------

export interface Person {
  id: string
  name: string
  recordingTag: string
  org: string
  side: 'owner' | 'agent'
  /** primary：大卡片；secondary：横条 */
  priority: 'primary' | 'secondary'
  role: PersonRole
  badge: string
  summary: string
  route: OutboundRoute | null
  sources: SourceRef[]
  painPoint: { text: string; sources: SourceRef[] } | null
  redLines: { id: string; text: string; basis: 'red_line'; sources: SourceRef[] }[]
  opening: { title: string; text: string }
}

export interface PeopleBoard {
  subtitle: string
  /** separator 是该节点前面的连接符 */
  path: { label: string; role: PersonRole; separator?: 'arrow' | 'slash' }[]
  pathWarning: string
  /** 已按决策权重排序 */
  people: Person[]
  collaborators: string[]
  footnote: string
}

// ---------- 项目资料 ----------

export type MaterialCategory = 'recording' | 'wechat' | 'memo' | 'card' | 'product'

export interface MaterialSummary {
  category: MaterialCategory
  count: number
}

export interface SpeakerOption {
  id: string
  /** 转写行里显示的短名 */
  name: string
  /** 下拉框里显示的完整名 */
  label: string
  /** 不是人物（如噪音）时为 null */
  role: PersonRole | null
}

export interface Speaker {
  id: string
  /** "1号"、"不明" */
  code: string
  assignedId: string
  evidence: string
}

export interface TranscriptLine {
  id: string
  time: string
  speakerId: string
  overlap?: boolean
  correction?: string
  text: string
  tag: Tag | null
  isKey: boolean
}

export interface Recording {
  fileName: string
  recordedAt: string
  transcribedAt: string
  segments: { id: string; name: string; duration: string; audioUrl: string | null; lines: TranscriptLine[] }[]
  speakers: Speaker[]
  speakerOptions: SpeakerOption[]
  speakersConfirmed: boolean
}

export interface ChatLine {
  id: string
  time: string
  sender: string
  senderRole: PersonRole
  text: string
  attachment?: { fileName: string; status: string; columns: string[]; rows: string[][] }
  tag: Tag | null
  isRedLine: boolean
}

export interface WechatLog {
  title: string
  note: string
  screenshotUrls: string[]
  messages: ChatLine[]
}

/** 手机便签和产品说明共用：标题加逐条文字 */
export interface Memo {
  title: string
  originalUrl: string | null
  items: { id: string; text: string }[]
}

export interface ProjectCard {
  title: string
  savedAt: string
  owner: string
  fields: { id: string; label: string; value: string }[]
  recordsTitle: string
  records: { id: string; text: string }[]
  updates: { lineId: string; text: string; sources: SourceRef[] }[]
}

// ---------- AI 助手 ----------

export interface AssistantMessage {
  id: string
  role: 'user' | 'assistant'
  text: string
  sources: SourceRef[]
  /** 提问附带的图片，用于 GET /assistant/images/{id} */
  imageId?: string
  /** 回答参考了上传的图片。图片不在原始资料里，没有原话编号 */
  usesImage?: boolean
  /** 模型从图片里识别出的内容，供核对 */
  imageText?: string
}

export interface AskInput {
  text: string
  /** data URL */
  image?: string
}

export interface AssistantThread {
  messages: AssistantMessage[]
}
