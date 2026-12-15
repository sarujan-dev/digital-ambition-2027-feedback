import type { Lang } from './i18n'

export type Tri = Partial<Record<Lang, string | null>>
export type QuestionType = 'text' | 'textarea' | 'single' | 'multiple' | 'rating' | 'dropdown'
export type Option = { value: string; label: Tri; is_other: boolean }
export type Question = { key: string; type: QuestionType; required: boolean; text: Tri; description: Tri; options: Option[] }
export type Section = { key: string; title: Tri; description: Tri | null; questions: Question[] }
export type Questionnaire = { version_id: number; version_number: number; sections: Section[] }
export type PublicSettings = {
  submissions_open: boolean
  minor_policy: 'guardian_consent' | 'not_permitted'
  consent_text_version: string
  success_auto_reset_seconds: number
  idle_reset_minutes: number
}

export type Participant = {
  full_name: string
  participant_category: 'public' | 'government' | ''
  government_office: string
  age_category: string
  under_18: boolean | null
  preferred_language: Lang | ''
  consent: boolean
  guardian_consent: boolean
}

export type AnswerValue = string | string[] | null
export type Answer = { value: AnswerValue; other_text?: string }

export const AGE_KEYS = ['under_7', '7_13', '14_20', '21_30', '31_40', '41_50', '51_60', 'above_60'] as const
export const MINOR_AGES = ['under_7', '7_13']
export const MIXED_AGES = ['14_20']

export function isMinor(p: Pick<Participant, 'age_category' | 'under_18'>) {
  return MINOR_AGES.includes(p.age_category) || (MIXED_AGES.includes(p.age_category) && p.under_18 === true)
}
