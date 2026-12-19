# SwasthQueue 🏥🎫

**Inclusive Healthcare Queue Management** — Challenge CV-P03-029.
A queue system that brings clarity, order and inclusivity to clinic/hospital waiting, **usable by people WITHOUT a smartphone**: reception prints a paper token, a public TV display calls numbers by voice, and patients with any phone (or none) always know their turn.

Three surfaces in one web app:

1. **Reception Console** (`/staff`, staff login) — register a hospital, issue tokens (Quick Token / USID-QR / new patient), print paper tokens, control the queue (call / skip / recall / serve / emergency call), manage appointments.
2. **Public Display** (`/display/:hospitalId`, no login) — full-screen TV view: Now Calling, next tokens, missed tokens, voice announcements in English / हिन्दी / मराठी.
3. **Patient Portal** (`/app`, optional account) — near-me map of hospitals, booking with slots + seats left, token PDF, Patient ID card (USID-only QR), live queue status.

Core workflow: **Register/Issue Token → Print Token → Wait & Listen → Call Token → Mark Served.**

> 🛡️ **Demo uses synthetic data only.** Nothing in this app should be connected to real patient records.

---

## 1. Quick start

```bash
npm install
cp .env.example .env    # check VITE_FIREBASE_DATABASE_URL (see below!)
npm run dev             # http://localhost:5173
```

Production build: `npm run build` (outputs `dist/`). Unit tests: `npm test`.

## 2. Firebase setup (one-time, ~5 minutes)

1. Open the [Firebase Console](https://console.firebase.google.com) → project `health-962a2` (or create your own and update `.env`).
2. **Authentication → Sign-in method → enable Email/Password.** (No SMS needed: mobile logins become the pseudo-email `<10digits>@phone.swasthqueue.local`.)
3. **Realtime Database → Create Database.** ⚠️ **Verify the database URL in Firebase Console → Realtime Database.** Regional databases use a different URL than `https://<project>-default-rtdb.firebaseio.com` — copy the exact URL shown in the console into `.env` as `VITE_FIREBASE_DATABASE_URL`.
4. **Realtime Database → Rules → paste the contents of `database.rules.json` → Publish.**
5. **Seed the staff access code + demo data** (see §3).
6. Start in test mode or locked mode — the published rules above work for the app either way.

### Environment variables (`.env`)

| Variable | Meaning |
|---|---|
| `VITE_FIREBASE_API_KEY` | Web API key (from Project settings) |
| `VITE_FIREBASE_AUTH_DOMAIN` | `<project>.firebaseapp.com` |
| `VITE_FIREBASE_PROJECT_ID` | Project ID |
| `VITE_FIREBASE_STORAGE_BUCKET` | `<project>.firebasestorage.app` |
| `VITE_FIREBASE_SENDER_ID` | Messaging sender ID |
| `VITE_FIREBASE_APP_ID` | Web app ID |
| `VITE_FIREBASE_DATABASE_URL` | ⚠️ **REQUIRED — exact Realtime Database URL from the console** |

## 3. Seed demo data

The app needs `staffCodes/DEMO-STAFF-2026: true` so staff can sign up. The seed script also creates 4 fake hospitals (Sangli, Miraj, Kolhapur, Pune) and 20 fake patients ("Demo Patient 1..20", phones 9000000001–9000000020).

Simplest hackathon-safe procedure (anonymous REST cannot write under the real rules):

1. Firebase Console → Realtime Database → Rules → temporarily set:
   ```json
   { "rules": { ".read": true, ".write": true } }
   ```
   → Publish.
2. Run the seed:
   ```bash
   npm run seed                       # uses https://health-962a2-default-rtdb.firebaseio.com
   node scripts/seed.mjs https://YOUR-DB-URL.firebaseio.com   # or pass the URL
   ```
3. **Immediately re-publish the real `database.rules.json`.**

You can also seed by hand in the console: create `staffCodes` → `DEMO-STAFF-2026` = `true`, and import `scripts/seed.json` entries into `/hospitals` and `/patients` if you prefer clicking.

## 4. How to use each role

### Reception staff
1. Landing → **I am Reception Staff** → **Create staff account** (name, email or mobile, password, **Staff Access Code**: `DEMO-STAFF-2026`).
2. **Hospital Setup**: name, type, address, phone, 📍 map picker (click/drag, "Use my current location", optional address search), working hours, slot length, seats per slot, booking days ahead → Save → the **Hospital ID** (e.g. `HSP-4F9K2`) is shown in large type. Patients use this ID to book.
3. **Issue tokens** (`New Appointment`):
   - **Tab A – Quick Token**: one tap "Issue Token" (optional name/mobile) → walk-in token, print dialog opens automatically. Works with zero patient data.
   - **Tab B – USID / QR**: type a USID or press **Scan QR** (camera via html5-qrcode); the form auto-fills from `/patients/{usid}`; pick date/slot → **Book & Print Token**.
   - **Tab C – New Patient**: full details, optional "Also save as a registered patient and print an ID card" (creates a USID with `uid:null`, `createdBy:"reception"` — the patient can use the card without any login).
4. **Queue Control**: big keyboard-shortcut buttons — **Call Next (N)** (auto-serves the current token first), **Skip & Call Next**, **Recall (R)**, **Repeat Announcement (A)**, **Skip (S)**, **Mark Served (D)**, plus **Call specific token…** for emergencies (confirm + `outOfOrder:true`). The triage banner is always visible: *medical triage and emergencies always override token order; the system never prioritises clinically or diagnoses.*
5. **Appointments**: realtime table for any date/range, status filter, search by token/name/phone/USID, View/Edit/Cancel with the state rules (edit/cancel only before called; staff may also cancel a `skipped` token), plus **Print today's queue list** (manual paper fallback).
6. **Open Public Display** — always opens in a **new browser tab**.

### Public display (TV / laptop)
Open `/display/:hospitalId` (no login) → press the big **“Start Display & Sound”** button once (browsers block audio until a click; fullscreen is requested at the same time). Corner controls: language (English / हिन्दी / मराठी), mute, test voice, repeat count (1–3, default 2), fullscreen. Shows **only token numbers** — never names, phones, or medical details. Auto-switches to the new date at midnight; shows Connected/Reconnecting via `.info/connected`. The announced phrase is also shown as text (for deaf/hard-of-hearing users).

### Patient
1. Landing → **I am a Patient** → **Create patient account** (name, age, gender, blood group, address, mobile, password, Relative 1 required + Relative 2 optional; problem field explicitly optional). Login works with **email or 10-digit mobile**.
2. On success you get your **Patient ID Card**: USID in large type, photo/initials, age/gender/blood group/address on the front; relatives + a **QR containing ONLY the USID** on the back. Download **PNG**, **PDF**, or print. Also available under Profile.
3. **Home**: live status card ("Now calling 98 · Your token 104 · About 25 min"), big 🗺️ Find Hospital Near Me and 📅 Book Appointment buttons, ID-card download.
4. **Near Me**: Leaflet map (OpenStreetMap, no API key) with your blue dot, all hospitals as markers, list sorted by distance (Haversine). If location is denied → friendly message + search box, default centre Sangli (16.8524, 74.5815). Click a hospital → details + today's waiting count + **Book Appointment**.
5. **Book**: hospital pre-selected from the map (or autocomplete by Hospital ID / name), date picker (today + `bookingDaysAhead`), slots with **seats left** ("Full" disabled, past slots for today disabled), details pre-filled with a "booking for someone else" switch → **Confirm Booking** → success screen with the token and **Token PDF** download.
6. **My Appointments**: filter chips (Upcoming / Today / Past / Cancelled), token number large, status badges with icon + text (never colour alone). Per appointment: **View** (details + live QR + PDF), **Edit** (contact/problem, only while `waiting`), **Reschedule** (warns "Your token number will change"; cancels the old token, frees the seat, issues a NEW token), **Delete** (soft cancel with confirmation; frees the seat; token numbers are never reused). Buttons are disabled with a reason once a token is called/served.
7. **Profile**: edit all registration fields; USID read-only; language + text-size + high-contrast toggles.
8. **No account? No problem.** Guests can browse the map and hospital details. The landing page says it plainly: *"No smartphone? Visit the reception counter and get a paper token."* Paper tokens carry a small QR to `/t/:hospitalId/:date/:token` — a live status page anyone can open on any phone.

## 5. Demo scenario (end-to-end, ~5 minutes)

1. Staff registers (code `DEMO-STAFF-2026`), sets up a hospital, and opens **Queue Control** + the **Display tab** (new tab, press *Start Display & Sound*).
2. Staff issues tokens **101–106** with a mix of Quick Token, USID/QR, and new patient (each prints a paper token automatically).
3. Display shows *Next: 104 105 106*. Staff presses **Call Next (N)** → display: **Now Calling 103**, and the display speaks *"Token number 103, please proceed to the counter."* in the selected language (chime first, phrase also on screen).
4. Staff presses **Skip & Call Next** (or **S** on 104) → **104 appears under "Missed"**, display calls **105**.
5. Staff picks 104 from the Skipped list → **Recall** → display + voice announce 104 again (event type `recall`).
6. Staff presses **Mark Served (D)** → the rolling average service time and estimated wait update on the display and staff home.
7. A patient opens the app → sees their live position (Now calling / people ahead / estimated wait) → downloads the **Token PDF** and the **ID Card (PNG/PDF)**.

## 6. Deploy to Vercel

```bash
npm i -g vercel
vercel            # preview
vercel --prod     # production
```
`vercel.json` already contains the SPA rewrite (`/(.*) → /index.html`). Add the `VITE_FIREBASE_*` variables (especially `VITE_FIREBASE_DATABASE_URL`) in Vercel → Project → Settings → Environment Variables. Alternatively: push to GitHub and import the repo at vercel.com/new.

## 7. Manual fallback (works without network or display)

- **"Print today's queue list"** (staff → Appointments) prints a clean paper list: token, name, phone, status, and a blank Notes column.
- **Paper tokens** keep working: the 80mm thermal/A4 print view has the token at ≥ 96 pt and "People ahead" — reception can simply call numbers by voice.
- If the display fails, staff call tokens from Queue Control / the printed list; nothing about the queue is display-dependent.

## 8. Data model (Realtime Database)

```
/users/{uid}                      role, name, loginId, hospitalId (staff), usid (patient), createdAt
/usidByUid/{uid}                  "UH-7K3Q9X"
/patients/{usid}                  usid, uid|null, name, age, gender, bloodGroup, phone, address,
                                  problem, relatives{r1,r2}, photo, createdBy, createdAt, updatedAt
/hospitals/{hospitalId}           name, type, address, description, phone, lat, lng,
                                  workingHours{start,end}, slotMinutes, slotCapacity,
                                  bookingDaysAhead, ownerUid, createdAt
/counters/{hospitalId}/{date}/lastToken        number (transaction)
/slotCounts/{hospitalId}/{date}/{slotId}       number (transaction, slotId "0930")
/appointments/{appointmentId}     hospitalId, hospitalName, hospitalAddress, date, slotStart, slotEnd,
                                  tokenNo, status(waiting|called|skipped|served|cancelled),
                                  source(online|reception|walkin), uid|null, usid|null,
                                  patientName, patientPhone, problem, createdBy,
                                  createdAt, updatedAt, calledAt, servedAt, skipCount, outOfOrder
/hospitalAppointments/{hospitalId}/{date}/{appointmentId}  true
/userAppointments/{uid}/{appointmentId}                    true
/publicQueue/{hospitalId}/{date} tokens{tokenNo:{status}}, call{tokenNo,eventId,type,at},
                                  stats{avgServiceSec,samples}, updatedAt
/staffCodes/{code}                true
```

**PRIVACY RULE:** `/publicQueue` (and therefore the display and paper-token QR) **never** contains names, phones, USIDs, appointment IDs or medical details — only token numbers and statuses. The ID-card QR encodes **only the USID**.

**Engine rules:** tokens are sequential per hospital per day starting at **101** (assumption), issued via `runTransaction` so no two tokens collide; slots reserved via a transaction on `/slotCounts` (fails with "slot just got full, choose another"); every state change is one multi-path `update()` covering `/appointments/{id}`, the index nodes and `/publicQueue`; the estimated wait = (people ahead) × rolling average of the last 10 service durations (clamped 60–1800 s, default 300 s until 3 samples), rounded **up** to the next 5 min; dates are always `YYYY-MM-DD` in **Asia/Kolkata** via one shared helper; every `onValue` listener detaches on unmount.

## 9. Security rules (`database.rules.json`) — what they enforce

- `/users/{uid}`: only the owner reads/writes; **`role` can never change after creation**; a *new* `role:"staff"` write is only allowed when `/staffCodes/{code}` exists (the client sends the code once at signup in `_staffCode`; clients can never *read* `/staffCodes`).
- `/patients/{usid}`: owner (`uid === auth.uid`) read/write; staff can read all and create/update only reception-created records. **Known prototype limitation:** any staff user can look up any patient by USID (documented in §11).
- `/hospitals`: public read (guest map); writes only by the owner staff; a staff user without a hospital yet may create exactly one.
- `/publicQueue/{hid}/{date}`: public read; a patient may only **CREATE** their own token entry once with status `"waiting"`; every later change (status, call, stats) requires the hospital's staff. Unknown child keys are rejected, so private data cannot be smuggled in.
- `/appointments`, `/userAppointments`, `/hospitalAppointments`: patients read/create/cancel their own (patients cannot modify a `skipped` token — only staff can cancel those); hospital staff read/write their hospital's. Status and source values, date format and numeric fields are validated.
- `/counters` and `/slotCounts`: authenticated read; writes must be **exactly +1** (or −1 for a cancel) — no jumps, no resets.
- Production note: real deployments should use **Custom Claims** for the staff role instead of the staff-code write check.

## 10. Accessibility & inclusion

- **3 languages** (English, हिन्दी, मराठी) through one `src/i18n` dictionary; switcher on **every** page incl. the display; remembered in `localStorage`; very simple words.
- Base font **≥ 18 px**, text-size toggle **A / A+ / A++**, high-contrast toggle, WCAG-AA contrast (AAA on the display), tap targets ≥ 48 px.
- **Never colour alone**: every status pairs an icon (⏳ 📣 ❌ ✅ 🚫) with text; navigation is icon-supported (🏥 📅 🎫 🗺️).
- Fully keyboard operable, visible focus rings, semantic HTML, `aria-live="polite"` on current-token regions, labels on all inputs; `prefers-reduced-motion` respected.
- Voice announcements shown as text for deaf/hard-of-hearing users; "Voice for this language is not installed" notice with hi-IN → en-IN fallback.
- Mobile-first patient app, desktop-first reception; designed for low-end devices (public display subscribes to a single small node).

## 11. Assumptions, known limitations & scope

**Assumptions** (unspecified details, simplest sensible option chosen):
1. Daily tokens start at **101** (friendly, non-zero). Change `FIRST_TOKEN` in `src/lib/tokens.js`.
2. Client timestamps use `Date.now()` (device clock) because transaction functions cannot hold `serverTimestamp()`; `serverTimestamp()` is used for all non-transactional writes.
3. Booking a walk-in Quick Token consumes **no slot seat** (spec says so) but does get the next token number.
4. Reschedule = cancel + fresh booking (per spec: a NEW token is issued); token numbers are never reused, even after cancel.
5. Seed hospitals have `ownerUid: null`, so only **self-registered** hospitals are staff-editable; seeded ones are demo fixtures for the map.
6. Staff-signup code checking happens as a rule-validated *write* (clients cannot read `/staffCodes`); a wrong code leaves an auth user with no profile — log in is then impossible and the account is harmless.
7. The emergency override is manual only ("Call specific token…" with confirm + `outOfOrder:true`); **no automated clinical prioritisation or diagnosis exists anywhere**.
8. Optional §15 items not shipped (busy-hour chart, Telugu, arrival check-in toggle) to keep the MVP tight.

**Known limitations:**
- Any staff user can look up any patient by USID (rules allow staff read of `/patients`) — acceptable for a demo, not for production.
- `auth.token.role` isn't used (no custom claims); role checks read `/users/{uid}` which a client cannot forge for *another* user.
- Seed script needs temporarily relaxed rules (or a service account) because anonymous REST cannot write under the published rules.
- The estimated wait is a simple rolling average; it does not model per-doctor speed or break times.
- Photo storage is a ≤ 20 KB base64 string inside the database (no Cloud Storage, per the fixed stack).

## 12. Feature checklist

- ✅ Issue token: quick / USID-QR / new patient
- ✅ Printable paper token (80 mm + A4/A5, ≥ 96 pt number, no account needed)
- ✅ Public display in a new tab, realtime, current + next 3 tokens, missed list, clock, connected indicator
- ✅ Voice announcements in English / Hindi / Marathi incl. recall & repeat (eventId-driven, 30 s replay guard)
- ✅ Call / skip / recall / serve / repeat / emergency call with keyboard shortcuts
- ✅ Estimated wait from last 10 service durations, rounded up to 5 min
- ✅ Display and `/publicQueue` show only token numbers
- ✅ Near-me map with all hospitals, distance sort, booking from the map
- ✅ Slot capacity respected via transactions; no duplicate tokens under concurrent booking
- ✅ Edit / reschedule / cancel rules enforced (with reasons on disabled buttons)
- ✅ Patient ID card with USID-only QR (PNG / PDF / print, credit-card 85.6 × 54 mm)
- ✅ Token PDF with hospital name/address, patient name/phone, token no.
- ✅ Printable queue list fallback
- ✅ Staff access code + role security in published rules
- ✅ Works at 360 px width and on a 1080p TV
- ✅ `npm run build` succeeds, `npm test` passes

---

Built for a 6-hour national hackathon. Synthetic data only. 🏥🎫
