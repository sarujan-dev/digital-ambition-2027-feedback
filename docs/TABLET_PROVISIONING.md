# Tablet provisioning

Each event tablet is registered in the admin portal and paired once. A tablet's identity is **never** taken from the URL or entered by participants.

## How it works

1. An organiser registers the tablet (for example code `TAB-01`, name "Tablet 01 – Main hall"). The server shows a **one-time pairing code** such as `7KQM-3XHP`. The code expires after 24 hours and only its hash is stored.
2. On the tablet, open `https://<your-domain>/device-setup` and enter the code.
3. The server returns a random 64-character **device token**. The tablet stores it in its browser storage and the server keeps only a SHA-256 hash. The code is now used up.
4. Every questionnaire request and submission sends the token in the `X-Device-Token` header. Submissions record the tablet that sent them.

| Action in Tablet Management | Effect |
|---|---|
| **Deactivate** | The tablet immediately shows "This tablet is currently unavailable" and cannot submit. |
| **Activate** | Re-enables a deactivated tablet. |
| **Re-pair** | Issues a new pairing code and revokes the tablet's current token (use it if a tablet is lost or swapped). |
| **Unpair** | Revokes the token without issuing a new code. |
| **Delete** | Only for tablets with no submissions; otherwise deactivate them. |

## Preparing tablets for the event

1. **Network.** Connect each tablet to a reliable Wi-Fi network and check that `https://<your-domain>/api/public/health` loads.
2. **Browser.** Use an up-to-date Chrome, Edge or Safari. Do not use private/incognito mode: it loses the device token when closed.
3. **Pair.** Register and pair each tablet as described above, then tap **Open participant welcome screen**.
4. **Kiosk mode** (recommended), so participants cannot leave the portal:
   - *Android:* **Screen pinning** (Settings → Security → App pinning), or a kiosk browser app.
   - *iPad:* **Guided Access** (Settings → Accessibility → Guided Access, then triple-click the side button).
   - Optionally add the page to the home screen for a full-screen view.
5. **Display.** Turn off auto-lock or set it long, set brightness for the venue, and keep the tablet charging.
6. **Test.** Ideally rehearse the full flow on a separate staging server. Submissions cannot be deleted from the admin portal (by design), so any test response made on the live system stays in the data. If you must test there, do it before the event day, use a clearly marked name such as "TEST – TAB-01", and exclude it with the date filter.

## During the event

- If a tablet shows **"This tablet has not been set up yet"**, its browser data was cleared. Re-pair it from Tablet Management.
- If it shows **"Feedback collection is currently closed"**, submissions were closed in Settings.
- The orange **offline** banner means the network dropped. Participants can keep answering, but **cannot submit** until the connection returns. The tablet clearly says the response has *not* been submitted and offers *Try again*. A retry never creates a duplicate.
- After the thank-you screen, the tablet returns to the welcome page automatically (90 seconds by default). An abandoned session is cleared after 10 minutes of inactivity, with a 60-second warning. Both times are configurable in Settings.

## Privacy on shared tablets

- The participant's answers live only in that browser tab's session storage until submission. They are removed on submit, "Return to home", "Start over" and the idle timeout.
- The thank-you page shows only the reference number, no personal details.
- IP addresses are not used to identify participants.
