import { createContext, useContext, useEffect, useMemo, useState, type ReactNode } from 'react'
import { en, type Strings } from './en'
import { ta } from './ta'
import { si } from './si'

export type Lang = 'en' | 'ta' | 'si'
export const LANGS: { code: Lang; label: string; native: string }[] = [
  { code: 'en', label: 'English', native: 'English' },
  { code: 'ta', label: 'Tamil', native: 'தமிழ்' },
  { code: 'si', label: 'Sinhala', native: 'සිංහල' },
]
const DICTS: Record<Lang, Strings> = { en, ta, si }

type I18n = { lang: Lang; setLang: (l: Lang) => void; t: Strings; pick: (tri: Partial<Record<Lang, string | null>> | null | undefined) => string }
const Ctx = createContext<I18n | null>(null)
const KEY = 'da27.uiLang'

export function I18nProvider({ children }: { children: ReactNode }) {
  const [lang, setLangState] = useState<Lang>(() => (sessionStorage.getItem(KEY) as Lang) || 'en')
  useEffect(() => {
    document.documentElement.lang = lang
  }, [lang])
  const value = useMemo<I18n>(() => ({
    lang,
    setLang: (l) => { sessionStorage.setItem(KEY, l); setLangState(l) },
    t: DICTS[lang],
    // Questionnaire text from the server: falls back to English if a translation is missing.
    pick: (tri) => (tri?.[lang] || tri?.en || ''),
  }), [lang])
  return <Ctx.Provider value={value}>{children}</Ctx.Provider>
}

export function useI18n(): I18n {
  const v = useContext(Ctx)
  if (!v) throw new Error('useI18n outside provider')
  return v
}

export function fmt(s: string, vars: Record<string, string | number>) {
  return s.replace(/\{(\w+)\}/g, (_, k) => String(vars[k] ?? ''))
}
