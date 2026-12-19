# eUdyaan testing report

Tests used local Express, PostgreSQL, Playwright Chromium on Windows, and synthetic data.

| Feature | Test scenario | Expected result | Actual result | Status |
| --- | --- | --- | --- | --- |
| Unit tests | Classifier and request validation | Eight tests pass | Eight passed | PASS |
| Browser workflows | Signup, session restore, dated journal, community, ManSathi, booking, updates, resource search and profile | Workflows save and reload real backend data | Passed with synthetic fixtures | PASS |
| ManSathi unavailable | Sign in while automated chat is disabled | Explain availability and hide the composer | Verified in Chromium | PASS |
| Booking conflict | Cancel, then send two simultaneous requests for the released slot | One booking and one conflict | HTTP 201 and 409 | PASS |
| Responsive layout | Ten routes at 360, 390, 768, 1024, 1440 and 1920 pixels in light, dark and system themes | No horizontal overflow, with heading and urgent link visible | 180 passed | PASS |
| Keyboard and breathing | Skip link, named navigation, duration, pause, resume and stop across three themes | Focus and controls respond correctly | Six checks passed | PASS |
| Dependencies | Production dependency audit | No advisories | No vulnerabilities reported by npm | PASS |
| Lighthouse and axe | Full performance and accessibility scoring | Obtain measured scores | Local disk filled during installation | BLOCKED |
| Cross-browser | Firefox, Safari and physical devices | Core workflows run outside Chromium | Chromium coverage only | NOT TESTED |
| Live integrations | Moderation queue, recovery email, institutional events and approved campus content | Use operational services and official information | Services and approved content unavailable | BLOCKED |

Final counted runs totaled 196 checks and 196 passes across the units, matrix, keyboard and breathing checks, and two synthetic browser scenarios. The concurrent booking check ran within that workflow. Advisory, blocked and untested scenarios are excluded.

The booking test exposed a uniqueness conflict caused by cancelled appointments retaining their slot reference. Cancellation now releases the reference in its transaction while retaining the appointment date. Older cancelled bookings are handled during rebooking. Community editing and deletion use server-side ownership checks with author IDs redacted from public responses.

Local warm homepage load events took 27–32 ms in Chromium without throttling. The campus image is roughly 171 KiB. These checks do not establish a Lighthouse score, WCAG conformance, or real-world performance.

Synthetic intent evaluation measured 0.900 accuracy and 0.899 macro F1. Clinical response quality and real campus referral outcomes need independent validation.

Run the public matrix with Playwright available to Node and the site running. Set `EUDYAAN_WEB_URL` or `CHROMIUM_EXECUTABLE` to override the default local URL or browser.

```sh
node scripts/browser-matrix.cjs
```

[Desktop home](screenshots/redesign-home-1440.jpg) · [Mobile home](screenshots/redesign-home-390.jpg) · [Urgent help](screenshots/redesign-urgent-390.jpg) · [Counsellors](screenshots/redesign-counsellors-1440.jpg) · [Practice](screenshots/redesign-practice-1440.jpg)
