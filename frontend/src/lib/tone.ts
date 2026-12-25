import type { IconName } from '../components/icons'
import type { PersonRole, Tone } from '../types/api'

export const toneText: Record<Tone, string> = {
  brand: 'text-brand',
  warn: 'text-warn',
  danger: 'text-danger',
  private: 'text-private',
  success: 'text-success',
  neutral: 'text-ink',
  muted: 'text-mute',
}

export const toneSoft: Record<Tone, string> = {
  brand: 'bg-brand-soft text-brand',
  warn: 'bg-warn-soft text-warn',
  danger: 'bg-danger-soft text-danger',
  private: 'bg-private-soft text-private',
  success: 'bg-success-soft text-success',
  neutral: 'bg-fill text-sub',
  muted: 'bg-fill text-mute',
}

/** 有含义的颜色都配固定图标，不只靠颜色区分 */
export const toneIcon: Partial<Record<Tone, IconName>> = {
  brand: 'pin',
  warn: 'alert',
  danger: 'ban',
  private: 'lock',
  success: 'check',
}

export const personSoft: Record<PersonRole, string> = {
  decider: 'bg-person-decider text-on-solid',
  agent: 'bg-person-agent text-person-text',
  staff: 'bg-person-staff text-person-text',
  self: 'bg-person-self text-brand',
}
