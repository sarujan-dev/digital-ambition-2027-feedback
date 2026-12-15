import { Languages } from 'lucide-react'
import { LANGS, useI18n } from '../i18n'

export function LanguageSwitcher({ dark = false, large = false }: { dark?: boolean; large?: boolean }) {
  const { lang, setLang, t } = useI18n()
  return (
    <div role="radiogroup" aria-label={t.chooseLanguage} className={`inline-flex items-center gap-1 rounded-full p-1 ${dark ? 'bg-white/10 ring-1 ring-white/15' : 'bg-white ring-1 ring-navy-900/10'}`}>
      <Languages className={`mx-2 h-5 w-5 ${dark ? 'text-gold-400' : 'text-brand-blue'}`} aria-hidden />
      {LANGS.map((l) => {
        const active = l.code === lang
        return (
          <button
            key={l.code}
            type="button"
            role="radio"
            aria-checked={active}
            lang={l.code}
            onClick={() => setLang(l.code)}
            className={`rounded-full font-semibold transition ${large ? 'px-6 py-3 text-lg' : 'px-4 py-2 text-sm'} ${
              active ? 'bg-gold-400 text-navy-900 shadow' : dark ? 'text-white/80 hover:bg-white/10' : 'text-navy-900/70 hover:bg-mist'
            }`}
          >
            {l.native}
          </button>
        )
      })}
    </div>
  )
}
