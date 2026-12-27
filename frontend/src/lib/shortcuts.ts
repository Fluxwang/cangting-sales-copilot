import type { IconName } from '../components/icons'

/** 快捷任务，手机端和桌面端共用。ask 直接问 AI，draft 打开对应草稿进入把关 */
export type Shortcut = { label: string; icon: IconName } & ({ ask: string } | { draft: string })

export const SHORTCUTS: Shortcut[] = [
  { label: '今天先做什么', icon: 'check', ask: '今天下班前我要先做哪几件事？' },
  { label: '见袁工别说什么', icon: 'ban', ask: '和袁工沟通有哪些红线？' },
  { label: '跟贺旭注意什么', icon: 'chat', ask: '和贺旭沟通要注意什么？' },
  { label: '6.8 万还能报吗', icon: 'tag', ask: '原来的 6.8 万还能用吗？现在该怎么报价？' },
  { label: '还在等谁回复', icon: 'clock', ask: '现在还在等谁的回复，分别等什么？' },
  { label: '核对周一样页', icon: 'table', draft: 'sample' },
]
