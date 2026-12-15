import { chromium } from 'playwright'
import fs from 'node:fs'

/*
 * End-to-end acceptance test for the Digital Ambition 2027 feedback system.
 * Run against a FRESH, NON-PRODUCTION database (it registers tablets and submits test feedback):
 *   E2E_ADMIN_EMAIL=… E2E_ADMIN_PASSWORD=… E2E_BASE_URL=http://127.0.0.1:8000 node acceptance.mjs
 * See docs/TESTING.md.
 */
const BASE = process.env.E2E_BASE_URL ?? 'http://127.0.0.1:8000'
const EMAIL = process.env.E2E_ADMIN_EMAIL
const PW = process.env.E2E_ADMIN_PASSWORD
if (!EMAIL || !PW) { console.error('Set E2E_ADMIN_EMAIL and E2E_ADMIN_PASSWORD (a test administrator on a test database).'); process.exit(2) }
fs.mkdirSync('shots', { recursive: true }); fs.mkdirSync('downloads', { recursive: true })
const results = []
const check = (name, cond, extra = '') => { results.push({ name, ok: !!cond }); console.log(`${cond ? 'PASS' : 'FAIL'}  ${name}${extra ? '  · ' + extra : ''}`) }
const shot = (page, name, full = false) => page.screenshot({ path: `shots/${name}.png`, fullPage: full })

const browser = await chromium.launch()
const errors = []
const watch = (page, tag) => page.on('pageerror', (e) => errors.push(`${tag}: ${e.message}`))
let current = null
process.on('uncaughtException', async (e) => {
  console.log('FATAL', e.message.split('\n')[0])
  if (current) await current.screenshot({ path: 'shots/DEBUG-fatal.png', fullPage: true }).catch(() => {})
  for (const [n, pg] of [['t1', globalThis.T1], ['t2', globalThis.T2]]) if (pg) { await pg.screenshot({ path: `shots/DEBUG-${n}.png`, fullPage: true }).catch(() => {}); console.log(n, 'url', pg.url()) }
  console.log('URL at failure:', current?.url())
  process.exit(2)
})

// ---------- Admin: login + register two tablets ----------
const adminCtx = await browser.newContext({ viewport: { width: 1440, height: 900 }, acceptDownloads: true })
const admin = await adminCtx.newPage(); watch(admin, 'admin'); current = admin
await admin.goto(`${BASE}/admin/dashboard`)
await admin.waitForURL(/\/admin\/login/)
check('26 protected route redirects to login', admin.url().includes('/admin/login'))
await shot(admin, '01-admin-login')
await admin.fill('#email', EMAIL)
await admin.fill('#password', 'wrong-password-123')
await admin.click('button[type=submit]')
await admin.getByText('These credentials do not match').waitFor()
check('13 wrong password rejected', true)
await admin.fill('#password', PW)
await admin.click('button[type=submit]')
await admin.waitForURL(/\/admin\/dashboard/)
check('13 admin login succeeds', true)
await admin.getByText('Total submissions').waitFor()
await shot(admin, '01b-admin-dashboard-empty')

async function registerTablet(code, name) {
  await admin.goto(`${BASE}/admin/tablets`)
  await admin.getByRole('button', { name: 'Register tablet' }).click()
  await admin.locator('input.font-mono').fill(code)
  await admin.getByPlaceholder('Tablet 01 – Main hall').fill(name)
  await admin.getByRole('button', { name: 'Save' }).click()
  const codeEl = admin.locator('p.font-mono.text-4xl')
  await codeEl.waitFor()
  const pairing = (await codeEl.textContent()).trim()
  if (code === 'TAB-01') await shot(admin, '02-admin-pairing-code')
  await admin.getByRole('button', { name: 'Done' }).click()
  return pairing
}
const code1 = await registerTablet('TAB-01', 'Tablet 01 – Main hall')
const code2 = await registerTablet('TAB-02', 'Tablet 02 – Entrance')
check('25 tablets registered with pairing codes', /^[A-Z2-9]{4}-[A-Z2-9]{4}$/.test(code1) && /^[A-Z2-9]{4}-[A-Z2-9]{4}$/.test(code2), `${code1}, ${code2}`)

// ---------- Tablets ----------
const tabletOpts = { viewport: { width: 1024, height: 1366 }, deviceScaleFactor: 1, hasTouch: true }
const t1Ctx = await browser.newContext(tabletOpts)
const t2Ctx = await browser.newContext(tabletOpts)
const t1 = await t1Ctx.newPage(); watch(t1, 't1')
const t2 = await t2Ctx.newPage(); watch(t2, 't2')
globalThis.T1 = t1; globalThis.T2 = t2
current = t1

await t1.goto(`${BASE}/`)
await t1.getByText('This tablet has not been set up yet').waitFor()
check('unpaired tablet shows set-up message', true)
await shot(t1, '03a-tablet-unpaired')
async function pair(page, code) {
  await page.goto(`${BASE}/device-setup`)
  await page.fill('#code', code)
  await page.getByRole('button', { name: 'Pair this tablet' }).click()
  await page.getByText('This tablet is paired as').waitFor()
}
await pair(t1, code1); await shot(t1, '03-device-setup')
await pair(t2, code2)
const reuse = (await fetch(`${BASE}/api/public/device/pair`, { method: 'POST', headers: { 'Content-Type': 'application/json', Accept: 'application/json' }, body: JSON.stringify({ pairing_code: code1 }) })).status
check('pairing code is single-use', reuse === 422)

await t1.goto(`${BASE}/`)
await t1.getByRole('button', { name: /START/ }).waitFor()
await shot(t1, '04-welcome-en', true)
check('1 audience portal opens on tablet 1', true)
await t2.goto(`${BASE}/`)
await t2.getByRole('button', { name: /START/ }).waitFor()
check('1 audience portal opens on tablet 2', true)

// ---------- Fill helpers ----------
async function answerSection(page, variant) {
  const sets = page.locator('fieldset[id^="q-"]')
  const n = await sets.count()
  for (let i = 0; i < n; i++) {
    const fs_ = sets.nth(i)
    const key = (await fs_.getAttribute('id')).slice(2)
    if (await fs_.locator('textarea').count()) {
      const text = variant.text[key]
      if (text) await fs_.locator('textarea').fill(text)
    } else if (await fs_.locator('[role=checkbox]').count()) {
      const boxes = fs_.locator('[role=checkbox]')
      for (const idx of variant.multi) if ((await boxes.nth(idx).getAttribute('aria-checked')) !== 'true') await boxes.nth(idx).click()
      if (variant.other && key === 'challenges') { await boxes.last().click(); await fs_.locator('input').fill(variant.other) }
    } else if (await fs_.locator('[role=radio]').count()) {
      const radios = fs_.locator('[role=radio]')
      const isRating = (await radios.first().getAttribute('aria-label'))?.startsWith('1 ')
      await radios.nth(isRating ? variant.rating - 1 : variant.single).click()
    }
  }
}
async function nextSection(page, s) {
  await page.locator('.sticky button').last().click()
  if (s < 4) await page.waitForURL(new RegExp(`section=${s + 1}$`))
  else await page.waitForURL(/\/feedback\/review/)
  await page.waitForTimeout(150)
}
async function completeFrom(page, start, variant) {
  for (let s = start; s < 5; s++) {
    await page.locator('fieldset[id^="q-"]').first().waitFor()
    await answerSection(page, variant)
    if (variant.shots && s === 0) await shot(page, `${variant.shots}-section-a`, true)
    if (variant.shots && s === 3) await shot(page, `${variant.shots}-section-d`)
    await nextSection(page, s)
  }
}

// ---------- Tablet 1: public participant, Tamil ----------
await t1.getByRole('radio', { name: 'தமிழ்' }).first().click()
await t1.getByText('உங்கள் குரல். எங்கள் டிஜிட்டல் எதிர்காலம்.').waitFor()
await shot(t1, '05-welcome-ta', true)
check('7 Tamil welcome renders', true)
await t1.getByRole('button', { name: /ஆரம்பிக்கவும்/ }).click()
await t1.waitForURL(/\/feedback$/)
await t1.getByRole('button', { name: /கருத்துப் பதிவுக்குத் தொடரவும்/ }).click()
await t1.getByText('தயவுசெய்து உங்கள் முழுப் பெயரை உள்ளிடவும்.').waitFor()
check('friendly validation messages (Tamil)', true)
await shot(t1, '06-register-errors-ta', true)
await t1.fill('#full_name', '  கவிதா   ராஜன் ')
await t1.getByRole('radio', { name: /பொதுமக்கள்/ }).click()
check('3 public participant: office field hidden', !(await t1.locator('#government_office').isVisible()))
await t1.getByRole('radio', { name: '31–40' }).click()
await t1.locator('[role=checkbox]').first().click()
await shot(t1, '07-register-public-ta', true)
await t1.getByRole('button', { name: /கருத்துப் பதிவுக்குத் தொடரவும்/ }).click()
await t1.waitForURL(/questionnaire/)
await t1.locator('.sticky button').last().click()
await t1.getByText('தயவுசெய்து இக்கேள்விக்குப் பதிலளிக்கவும்.').first().waitFor()
check('required questions enforced', true)
const tamilVariant = {
  rating: 4, single: 0, multi: [0, 2], other: 'காணி பதிவேடு தாமதம்', shots: '09-ta',
  text: { missing_feature: 'காணி பதிவு சேவைகள் இணையவழியில் வேண்டும்', digitise_first: 'பிறப்புச் சான்றிதழ் விண்ணப்பம்', main_recommendation: 'Train staff first, then launch online certificate services.' },
}
await answerSection(t1, tamilVariant)
await t1.getByRole('radio', { name: 'සිංහල' }).click()
await t1.getByText('පවතින අභියෝග අවබෝධ කර ගැනීම').waitFor()
const stillChecked = await t1.locator('[role=checkbox][aria-checked=true]').count()
check('changing language keeps answers', stillChecked === 3, `${stillChecked} selections kept`)
await shot(t1, '08-questionnaire-si-after-switch', true)
await t1.getByRole('radio', { name: 'தமிழ்' }).first().click()
await nextSection(t1, 0)
await completeFrom(t1, 1, { ...tamilVariant, other: null, multi: [1, 3] })
await t1.getByText('கவிதா ராஜன்').waitFor()
await shot(t1, '10-review-ta', true)
check('review shows participant + answers', await t1.getByText('“காணி பதிவேடு தாமதம்”').isVisible())

// ---------- Tablet 2: government participant, Sinhala ----------
current = t2
await t2.getByRole('radio', { name: 'සිංහල' }).click()
await t2.getByRole('button', { name: /අරඹන්න/ }).click()
await t2.fill('#full_name', 'සුනිල් පෙරේරා')
await t2.getByRole('radio', { name: /රාජ්‍ය ආයතනය/ }).click()
check('4 government: office field shown', await t2.locator('#government_office').isVisible())
await t2.getByRole('radio', { name: '41–50' }).click()
await t2.locator('[role=checkbox]').first().click()
await t2.getByRole('button', { name: /ප්‍රතිචාර වෙත ඉදිරියට යන්න/ }).click()
await t2.getByText('ඔබේ රජයේ කාර්යාලයේ හෝ ආයතනයේ නම ඇතුළත් කරන්න.').waitFor()
check('5 government: office name required', true)
await t2.fill('#government_office', 'Zonal Education Office, Trincomalee')
await t2.getByRole('radio', { name: /මහජනතාව/ }).click()
await t2.getByRole('radio', { name: /රාජ්‍ය ආයතනය/ }).click()
check('switching to public clears office value', (await t2.locator('#government_office').inputValue()) === '')
await t2.fill('#government_office', 'Zonal Education Office, Trincomalee')
await shot(t2, '11-register-gov-si', true)
await t2.getByRole('button', { name: /ප්‍රතිචාර වෙත ඉදිරියට යන්න/ }).click()
await t2.waitForURL(/questionnaire/)
await completeFrom(t2, 0, { rating: 2, single: 2, multi: [2, 4], shots: '12-si', text: { implementation_risks: 'අන්තර්ජාල සම්බන්ධතාව දුර්වලයි. Staff training is needed first.', main_recommendation: 'Train staff first, then launch online certificate services.' } })

// ---------- 27/28 simultaneous submissions ----------
await Promise.all([t1.getByRole('button', { name: /என் கருத்துகளைச் சமர்ப்பிக்கவும்/ }).click(), t2.getByRole('button', { name: /මගේ ප්‍රතිචාර ඉදිරිපත් කරන්න/ }).click()])
await Promise.all([t1.waitForURL(/success/), t2.waitForURL(/success/)])
const ref1 = (await t1.locator('p.font-mono').textContent()).trim()
const ref2 = (await t2.locator('p.font-mono').textContent()).trim()
check('27/28 simultaneous submissions both saved with unique references', ref1 !== ref2 && /^DA27-/.test(ref1) && /^DA27-/.test(ref2), `${ref1} / ${ref2}`)
await shot(t1, '13-success-ta', true)
await shot(t2, '14-success-si', true)
check('11 thank-you page shows no personal details', !(await t1.content()).includes('கவிதா'))
const ssAfter = await t1.evaluate(() => sessionStorage.getItem('da27.session'))
check('personal data dropped from browser memory after confirmed submit', !ssAfter.includes('கவிதா'))

// ---------- 12 return home clears everything ----------
current = t1
await t1.getByRole('button', { name: /முகப்புக்குத் திரும்பவும்/ }).click()
await t1.waitForURL(`${BASE}/`)
await t1.getByRole('button', { name: /START/ }).waitFor()
check('12 return home resets to English welcome', true)
await t1.getByRole('button', { name: /START/ }).click()
const nameAfter = await t1.locator('#full_name').inputValue()
const checkedAfter = await t1.locator('[aria-checked=true]').count()
check('12 next participant sees an empty form', nameAfter === '' && checkedAfter <= 2, `name="${nameAfter}", selected=${checkedAfter} (UI + preferred language defaults)`)
await t1.goto(`${BASE}/feedback/review`)
await t1.waitForURL(/\/feedback$/)
check('29 previous answers not reachable via URL', t1.url().endsWith('/feedback'))

// ---------- minor + 32 network failure & retry ----------
await t1.fill('#full_name', 'Nimal Fernando')
await t1.getByRole('radio', { name: /Public \/ General Public/ }).click()
await t1.getByRole('radio', { name: '14–20' }).click()
await t1.getByRole('radio', { name: 'Yes' }).click()
await t1.locator('[role=checkbox]').first().click()
await t1.getByRole('button', { name: /CONTINUE TO FEEDBACK/ }).click()
await t1.getByText('A parent or guardian must confirm consent.').waitFor()
check('minor (14–20, under 18) requires guardian consent', true)
await shot(t1, '15-register-minor-en', true)
await t1.locator('[role=checkbox]').nth(1).click()
await t1.getByRole('button', { name: /CONTINUE TO FEEDBACK/ }).click()
await t1.waitForURL(/questionnaire/)
await completeFrom(t1, 0, { rating: 5, single: 1, multi: [0], text: { additional_comments: 'Great event! Please continue these consultations.' } })
await t1Ctx.setOffline(true)
await t1.getByRole('button', { name: /SUBMIT MY FEEDBACK/ }).click()
await t1.getByText('has NOT been submitted yet').waitFor()
check('32 network failure: clear warning, not marked as submitted', !t1.url().includes('success'))
await shot(t1, '16-offline-submit-en')
await t1Ctx.setOffline(false)
await t1.getByRole('button', { name: /Try again/ }).click()
await t1.waitForURL(/success/)
const ref3 = (await t1.locator('p.font-mono').textContent()).trim()
check('32 retry succeeds after connection returns', /^DA27-/.test(ref3), ref3)

// ---------- 31 duplicate protection (same key, concurrent) ----------
const tok = await t2.evaluate(() => localStorage.getItem('da27.deviceToken'))
const q = await (await fetch(`${BASE}/api/public/questionnaire`, { headers: { 'X-Device-Token': tok, Accept: 'application/json' } })).json()
const answers = {}
for (const s of q.questionnaire.sections) for (const qq of s.questions) {
  answers[qq.key] = { value: qq.type === 'multiple' ? [qq.options[0].value] : ['single', 'rating', 'dropdown'].includes(qq.type) ? qq.options[0].value : 'Dup test' }
}
const payload = { client_submission_id: crypto.randomUUID(), questionnaire_version_id: q.questionnaire.version_id,
  participant: { full_name: 'Retry Person', participant_category: 'public', age_category: '51_60', preferred_language: 'en' },
  consent: { participant: true, consent_text_version: q.settings.consent_text_version }, answers }
const post = (b) => fetch(`${BASE}/api/public/submissions`, { method: 'POST', headers: { 'X-Device-Token': tok, 'Content-Type': 'application/json', Accept: 'application/json' }, body: JSON.stringify(b) })
const [d1, d2] = await Promise.all([post(payload), post(payload)])
const [j1, j2] = [await d1.json(), await d2.json()]
check('31 duplicate submission (same key, concurrent) stored once', j1.reference_number === j2.reference_number && (j1.duplicate || j2.duplicate), `${d1.status}/${d2.status} ${j1.reference_number}`)

// ---------- Admin ----------
current = admin
await admin.goto(`${BASE}/admin/dashboard`)
await admin.getByText('Total submissions').waitFor()
const apiOverview = await admin.evaluate(async () => (await fetch('/api/admin/analytics', { headers: { Accept: 'application/json' } })).json())
const s = apiOverview.summary
check('21 dashboard totals match database', s.total_submissions === 4 && s.public === 3 && s.government === 1 && s.average_overall_rating === 3 && s.minors === 1,
  JSON.stringify({ t: s.total_submissions, pub: s.public, gov: s.government, avg: s.average_overall_rating, minors: s.minors }))

// 30 live update
const body2 = { ...payload, client_submission_id: crypto.randomUUID(), participant: { full_name: 'Live Update', participant_category: 'government', government_office: 'zonal education office  trincomalee', age_category: '21_30', preferred_language: 'ta' } }
await post(body2)
await admin.getByText('New feedback received · 5 submissions').waitFor({ timeout: 20000 })
await admin.waitForTimeout(1200)
const cardTotal = await admin.locator('p', { hasText: /^Total submissions$/ }).locator('xpath=following-sibling::p[1]').textContent()
check('30 dashboard updates live without reload', cardTotal.trim() === '5', `card now ${cardTotal}`)
await shot(admin, '17-admin-dashboard', true)

await admin.goto(`${BASE}/admin/submissions`)
await admin.getByText('Showing 1–5 of 5').waitFor(); check('14 all submissions listed', true)
await shot(admin, '19-admin-submissions')
await admin.goto(`${BASE}/admin/submissions?category=government`)
await admin.getByText('Showing 1–2 of 2').waitFor(); check('17 filter government participants', true)
await admin.goto(`${BASE}/admin/submissions?category=public`)
await admin.getByText('Showing 1–3 of 3').waitFor(); check('16 filter public participants', true)
await admin.goto(`${BASE}/admin/submissions?age=41_50`)
await admin.getByText('Showing 1–1 of 1').waitFor(); check('18 filter by age group', true)
await admin.goto(`${BASE}/admin/submissions?office=${encodeURIComponent('Zonal Education Office, Trincomalee')}`)
await admin.getByText('Showing 1–2 of 2').waitFor(); check('19 filter by government office (spelling variants grouped)', true)
await admin.goto(`${BASE}/admin/submissions`)
await admin.getByPlaceholder(/Search name/).fill(ref1)
await admin.getByText('Showing 1–1 of 1').waitFor(); check('search by reference', true)
await admin.getByRole('link', { name: 'View details' }).click()
await admin.getByText('Questionnaire responses').waitFor()
check('15 individual response opens with verbatim Tamil text', await admin.getByText('காணி பதிவு சேவைகள் இணையவழியில் வேண்டும்').isVisible())
await shot(admin, '20-admin-detail', true)
const [pdfDl] = await Promise.all([admin.waitForEvent('download'), admin.getByRole('button', { name: /Export PDF/ }).click()])
await pdfDl.saveAs('downloads/submission.pdf')
check('individual PDF export', fs.readFileSync('downloads/submission.pdf').subarray(0, 4).toString() === '%PDF')

for (const [path, name] of [['analytics', '21-admin-analytics'], ['public', '22-admin-public'], ['government', '23-admin-government'], ['age-groups', '24-admin-age'], ['written-feedback', '25-admin-written'], ['individual', '25b-admin-individual']]) {
  await admin.goto(`${BASE}/admin/${path}`)
  await admin.locator('main h1').waitFor()
  await admin.waitForTimeout(2000)
  await shot(admin, name, true)
}
check('20 analytics pages render', errors.length === 0, errors.join(' | '))

await admin.goto(`${BASE}/admin/reports`)
await admin.getByText('Reports & Exports').first().waitFor()
const files = {}
for (let i = 0; i < 8; i++) {
  const btn = admin.locator('section.card').nth(i).getByRole('button')
  const [dl] = await Promise.all([admin.waitForEvent('download', { timeout: 120000 }), btn.click()])
  const p = `downloads/${dl.suggestedFilename()}`
  await dl.saveAs(p)
  files[i] = p
  await btn.getByText('Downloaded').waitFor()
}
const head = (p, n = 4) => fs.readFileSync(p).subarray(0, n).toString('latin1')
check('22 Excel + CSV exports', head(files[0], 2) === 'PK' && head(files[6], 2) === 'PK' && fs.readFileSync(files[1], 'utf8').startsWith('﻿Reference'), Object.values(files).map((f) => f.split('/').pop()).join(', '))
check('23 PDF reports generated', [2, 3, 4, 5, 7].every((i) => head(files[i]) === '%PDF'))
await shot(admin, '26-admin-reports')

// 24 question management
await admin.goto(`${BASE}/admin/questions`)
await admin.getByText('Version history').waitFor()
await shot(admin, '27-admin-questions', true)
await admin.locator('li', { hasText: 'Is there anything else you would like to share?' }).getByRole('button').nth(3).click()
await admin.locator('textarea').first().fill('Is there anything else you would like to tell the organisers?')
await admin.getByRole('button', { name: 'Save' }).click()
await admin.getByText('a new questionnaire version was created').waitFor()
check('24 editing a question with submissions creates version 2', await admin.getByText('Version 2').first().isVisible())
await shot(admin, '27b-admin-questions-v2')
await admin.goto(`${BASE}/admin/submissions?search=${ref1}`)
await admin.getByRole('link', { name: 'View details' }).click()
await admin.getByText('Questionnaire responses').waitFor()
check('24 historical answers keep original wording', await admin.getByText('Is there anything else you would like to share?').isVisible())
const tq = await (await fetch(`${BASE}/api/public/questionnaire`, { headers: { 'X-Device-Token': tok, Accept: 'application/json' } })).json()
check('24 tablets receive the new wording', JSON.stringify(tq).includes('tell the organisers') && tq.questionnaire.version_number === 2)

// 25 deactivate tablet 2
await admin.goto(`${BASE}/admin/tablets`)
await admin.locator('tr', { hasText: 'TAB-02' }).getByRole('button', { name: /Deactivate/ }).click()
await admin.locator('tr', { hasText: 'TAB-02' }).getByText('Inactive').waitFor()
await shot(admin, '28-admin-tablets')
await t2.goto(`${BASE}/`)
await t2.getByText(/currently unavailable|භාවිතයට නොමැත/).waitFor()
check('25 disabled tablet shows unavailable message', true)
await shot(t2, '29-tablet-disabled')

await admin.goto(`${BASE}/admin/settings`)
await admin.getByText('Audience portal').waitFor()
await shot(admin, '30-admin-settings', true)

// 26 logout
await admin.getByRole('button', { name: 'Logout' }).click()
await admin.waitForURL(/login/)
await admin.goto(`${BASE}/admin/submissions`)
await admin.waitForURL(/login/)
const leak = await admin.evaluate(async () => (await fetch('/api/admin/submissions', { headers: { Accept: 'application/json' } })).status)
check('26 after logout admin pages and API are protected', leak === 401)

console.log('\nJS errors:', errors.length ? errors : 'none')
const failed = results.filter((r) => !r.ok)
console.log(`\n${results.length - failed.length}/${results.length} checks passed`)
await browser.close()
process.exit(failed.length ? 1 : 0)
