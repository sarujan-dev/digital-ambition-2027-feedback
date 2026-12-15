import { createContext, useCallback, useContext, useEffect, useMemo, useState, type ReactNode } from 'react'
import type { Answer, Participant, PublicSettings, Questionnaire } from '../types'
import { useI18n } from '../i18n'
import { uuid } from '../../lib/uuid'

/**
 * Holds one participant's session on a tablet. It is kept in sessionStorage so an accidental reload
 * does not lose answers, and is wiped completely by reset() (Return to Home, Start over, idle timeout).
 */
type Stored = { clientId: string; participant: Participant; answers: Record<string, Answer>; registered: boolean; reference: string | null }

const KEY = 'da27.session'

const emptyParticipant = (): Participant => ({
  full_name: '', participant_category: '', government_office: '', age_category: '', under_18: null,
  preferred_language: '', consent: false, guardian_consent: false,
})
const fresh = (): Stored => ({ clientId: uuid(), participant: emptyParticipant(), answers: {}, registered: false, reference: null })

type Ctx = Stored & {
  questionnaire: Questionnaire | null
  settings: PublicSettings | null
  setQuestionnaire: (q: Questionnaire, s: PublicSettings) => void
  setParticipant: (p: Participant) => void
  setAnswer: (key: string, a: Answer) => void
  markRegistered: () => void
  complete: (reference: string) => void
  reset: () => void
}
const FeedbackCtx = createContext<Ctx | null>(null)

function load(): Stored {
  try {
    const raw = sessionStorage.getItem(KEY)
    if (raw) return JSON.parse(raw) as Stored
  } catch { /* ignore corrupt state */ }
  return fresh()
}

export function FeedbackProvider({ children }: { children: ReactNode }) {
  const [state, setState] = useState<Stored>(load)
  const [questionnaire, setQ] = useState<Questionnaire | null>(null)
  const [settings, setS] = useState<PublicSettings | null>(null)
  const { setLang } = useI18n()

  useEffect(() => {
    sessionStorage.setItem(KEY, JSON.stringify(state))
  }, [state])

  const reset = useCallback(() => {
    sessionStorage.removeItem(KEY)
    setState(fresh())
    setLang('en')
    window.scrollTo(0, 0)
  }, [setLang])

  const value = useMemo<Ctx>(() => ({
    ...state,
    questionnaire,
    settings,
    setQuestionnaire: (q, s) => { setQ(q); setS(s) },
    setParticipant: (participant) => setState((st) => ({ ...st, participant })),
    setAnswer: (key, a) => setState((st) => ({ ...st, answers: { ...st.answers, [key]: a } })),
    markRegistered: () => setState((st) => ({ ...st, registered: true })),
    // After a confirmed submission, personal data is dropped immediately; only the reference is kept for the thank-you page.
    complete: (reference) => setState({ ...fresh(), reference }),
    reset,
  }), [state, questionnaire, settings, reset])

  return <FeedbackCtx.Provider value={value}>{children}</FeedbackCtx.Provider>
}

export function useFeedback() {
  const v = useContext(FeedbackCtx)
  if (!v) throw new Error('useFeedback outside provider')
  return v
}
