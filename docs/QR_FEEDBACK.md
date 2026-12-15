# QR feedback (participants' own phones)

Besides the paired event tablets, participants can scan **one event QR code** and fill in the same feedback form on their own phones. Tablets are not affected in any way: they keep their pairing, settings and behaviour.

## How it works

1. An organiser opens **Admin → QR Feedback** and clicks **Turn on QR feedback**. The system creates a secret link such as `https://feedback.example.lk/q/Xq7…` (32 random characters) and shows it as a QR code.
2. The organiser downloads the PNG or clicks **Print poster** (an A4 poster with the AI Horizon logo and instructions in English, Tamil and Sinhala).
3. A participant scans the code. The phone opens the normal welcome screen, and the participant registers and answers exactly as on a tablet: name, Public/Government, office, age band, language, consent and the 15 questions.
4. After submitting, the participant sees the thank-you page with their reference number and a **Submit another response** button. The same phone may submit more than once (for example, family members sharing a phone).

| Control | Effect |
|---|---|
| **Turn off** | Phones that scan the code see "Feedback by QR code is not available right now". Tablets keep working. |
| **Turn on** | The same QR code works again. |
| **New QR code** | Creates a new link. Every QR code printed or shared before stops working immediately ("This QR code is no longer valid"). Use it if a code leaks or is misused, then replace the posters. |
| **Settings → close collection** | Closes both tablets and QR. |

## Differences from tablets

| | Event tablet | QR (own phone) |
|---|---|---|
| Access | Paired device token | Secret QR link, only while QR is switched on |
| Idle privacy reset | Yes (shared device) | No (personal device: it would only lose the participant's answers) |
| After submitting | Automatic return to the welcome screen | "Submit another response" button, no countdown |
| Rate limit | 20 submissions/min per tablet | 30/min per network address, 300/min for all QR phones |
| Recorded as | Source "Event tablet" + tablet code | Source "QR code (own phone)" |

## Reporting

Every submission records its **source**. In the admin portal:
- **Dashboard:** the "Total submissions" card shows the split, for example "12 on tablets · 30 via QR".
- **All submissions:** the "Source" column shows the tablet code or a **QR** badge.
- **Every analysis page:** a **Source** filter (Event tablets / QR code) lets you compare the two groups or look at one.
- **Exports:** CSV and Excel include a "Source" column, and PDF reports show the split and the active source filter.
- **Individual records:** show "Collected via QR code (participant's own phone)".

## Before printing the QR code: the address must work on phones

The QR link is built from **`APP_URL`** in `backend/.env`. Phones can only open it if it is the system's real public address:

- **On a local computer** (`http://localhost:8000` or `http://127.0.0.1:8000`), the code will **not** work on phones. The QR page shows a warning.
- **For the event**, deploy the system (see [DEPLOYMENT.md](DEPLOYMENT.md)) and set `APP_URL=https://your-domain` *before* printing posters. Then run `php artisan config:cache`.
- If you change `APP_URL` after printing, the printed codes point at the old address. Reprint them.

Phones need internet access (mobile data or venue Wi-Fi) to reach the server.

## Security notes

- The QR link is not a password: anyone who sees the poster or a photo of it can submit while QR feedback is on. This is the intended trade-off for open public consultation. Turn it off outside collection hours and use **New QR code** if it spreads beyond the event.
- No login, IP address or device identifier is stored with QR submissions (the same privacy rules as tablets). Rate limits use the network address only briefly in the server cache.
- Because one phone may submit several times, QR counts are responses, not unique people. Keep this in mind when comparing them with tablet figures.
