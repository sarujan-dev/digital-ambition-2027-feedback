export const CATEGORY: Record<string, string> = { public: 'Public', government: 'Government' }
export const CATEGORY_LONG: Record<string, string> = { public: 'Public / General Public', government: 'Government Institution' }
export const AGE: Record<string, string> = {
  under_7: 'Under 7', '7_13': '7–13', '14_20': '14–20', '21_30': '21–30', '31_40': '31–40', '41_50': '41–50', '51_60': '51–60', above_60: 'Above 60',
}
export const LANGUAGE: Record<string, string> = { en: 'English', ta: 'Tamil', si: 'Sinhala' }
export const SUPPORT: Record<string, string> = {
  strongly_support: 'Strongly support', support: 'Support', neutral: 'Neutral', oppose: 'Oppose', strongly_oppose: 'Strongly oppose', need_more_information: 'Need more information',
}
export const WRITTEN: Record<string, string> = {
  missing_feature: 'Missing features or services', digitise_first: 'Processes to digitise first', implementation_risks: 'Implementation risks',
  main_recommendation: 'Main recommendations', additional_comments: 'Additional comments',
}

/** Categorical palette (validated for colour-vision deficiency; see docs). Assigned in fixed order. */
export const SERIES = ['#0058A7', '#E07800', '#00A39B', '#C8475A', '#6E9E12', '#8A4FBF']
export const CATEGORY_COLOR: Record<string, string> = { public: SERIES[0], government: SERIES[1] }
export const LANGUAGE_COLOR: Record<string, string> = { en: SERIES[0], ta: SERIES[1], si: SERIES[2] }
/** Diverging support scale: blue = support, grey midpoint, orange = oppose; "need more info" is a separate neutral. */
export const SUPPORT_COLOR: Record<string, string> = {
  strongly_support: '#0058A7', support: '#6A9BD3', neutral: '#A3ACB9', oppose: '#F0A65A', strongly_oppose: '#C25E00', need_more_information: '#7C8797',
}
/** Sequential single-hue ramp for ratings 1→5. */
export const RATING_COLOR = ['#C6D7EC', '#94B5DB', '#5F8FC6', '#2C6BB1', '#00468A']

export function fmtDate(s: string | null | undefined, withTime = true) {
  if (!s) return '—'
  const d = new Date(s)
  return d.toLocaleString('en-GB', withTime ? { day: '2-digit', month: 'short', year: 'numeric', hour: '2-digit', minute: '2-digit' } : { day: '2-digit', month: 'short', year: 'numeric' })
}

/** How a response was collected. */
export const SOURCE: Record<string, string> = { tablet: 'Event tablets', qr: 'QR code (phones)' }
