import type { Dist, Item } from '../components/Charts'

export type Summary = {
  total_participants: number; total_submissions: number; public: number; government: number
  average_overall_rating: number | null; rated_count: number; supporters: number; supporters_pct: number | null
  support_answered: number; institutions: number; minors: number; today: number
  via_qr: number; via_tablet: number
}
export type Overview = {
  summary: Summary
  category: Dist; age: Dist; language: Dist; overall_rating: Dist & { average: number | null }; support: Dist
  challenges: Dist; initiatives: Dist; ai_comfort: Dist; ai_concerns: Dist; goals_realistic: Dist
  ratings: Record<string, Dist & { average: number | null }>
  timeline: { granularity: 'hour' | 'day'; items: { bucket: string; count: number; cumulative: number }[] }
  recent?: { id: number; reference_number: string; participant_category: string; age_category: string; overall_rating: number | null; support_level: string | null; tablet: string | null; channel: 'tablet' | 'qr'; submitted_at: string }[]
}
export type Group = {
  key: string; label: string; n: number; average_overall_rating: number | null; supporters_pct: number | null
  support: Item[]; ai_comfort: Item[]; ai_hesitant_pct: number | null; ai_comfort_n: number
  top_challenges: Item[]; top_initiatives: Item[]; top_ai_concerns: Item[]; challenges: Dist
  ratings: Record<string, number | null>
}
export type Compare = { dimension: string; groups: Group[]; small_sample_threshold: number }
