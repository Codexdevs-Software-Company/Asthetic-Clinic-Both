# Audit of the two supplied projects

Reviewed before any change: `Aesthetics_Clinic_Website_React.zip` (patient website + an embedded
staff dashboard + an API in `backend/`) and `Staff_Dashboard_Code.zip` (a standalone staff dashboard).

## What was there

| Area | State found |
|---|---|
| Patient website (`src/`) | Polished React 18 + Vite site: home, treatments, treatment detail, about, results, pricing, reviews, FAQs, contact, legal, 3-step booking, "manage booking" page. Hash routing. |
| Staff dashboard | **Two copies of the same code.** `website/src/admin/*` and `Staff_Dashboard_Code/src/admin/*` are byte-identical except one line (the "Open website" link). `config.js`, `data.js`, `booking.js` and `Icon.jsx` were also duplicated and had to be "kept in step" by hand. |
| Backend (`website/backend/`) | Express 4 + **SQLite** (`better-sqlite3`). Public booking routes, staff routes, notifications (WhatsApp/email), reminders, CSV export, audit log. Reasonably well built, but not on the required stack. |
| Database | SQLite tables: bookings, blocks, messages, admins, notifications, audit_log. |

## Problems and gaps against the requirements

### Stack
- Database was SQLite; the requirement is **MongoDB**. No Mongoose models, references or indexes existed.
- JWT was hand-rolled (HMAC by hand); replaced with `jsonwebtoken` and role claims.

### Patient side
- **No patient accounts.** Patients could not register or log in; booking was anonymous and the only way back
  to a booking was a secret link in the confirmation message. No booking history.
- **No doctors.** One doctor was hard-coded in `config.js`; patients could not view doctors or their profiles
  or choose one.
- Reschedule was immediate self-service; the requirement is a **reschedule request** that staff review.
- No in-app status updates — a patient only learned of a change if WhatsApp/email was configured.
- Treatments/durations for booking came from a static file (`data.js`) copied into the API by a sync script
  (`sync-catalog.mjs`), so staff could not change them.

### Staff side
- **Dummy data:** without `VITE_API_URL` the dashboard ran entirely on invented data (`admin/mock.js`,
  201 lines, demo login `demo@clinic.test / demo`). The website likewise kept bookings in `localStorage`
  and invented "busy" slots (`seededBusy()` in `booking.js`) so the calendar looked realistic.
- No **reject** action and no handling of reschedule requests.
- No **patient records** screen (patients existed only as fields copied onto each booking).
- No management of **doctors, departments, treatments or weekly schedules** — all hard-coded.
- Opening hours and holidays were in a static file that both the website and dashboard read directly,
  so a change to hours in the database would never reach the UI.
- No live updates: a new online request appeared only after a manual refresh.
- Activity log existed in the API (`/admin/audit`) but had no screen.

### Integration issues found
- Two dashboards with no single source of truth; a fix to one would silently miss the other.
- The website's `api.js` fell back to preview mode silently when `VITE_API_URL` was missing, so a
  mis-built production site would "accept" bookings that never reached the clinic.
- `admin/client.js` swapped the whole API for `mock.js` on the same condition.
- Staff 401 handling cleared the token but the website had no auth handling at all.

## What was kept
- The full visual design of both interfaces (palette, typography, components, CSS), all marketing pages and
  content, the booking stepper and calendar, the dashboard layout and every existing screen.
- The availability rules (working windows, 10-min buffer, 2-hour notice, 60-day window, cut-off) and the
  notification texts, ported to the new services.
- Security practices already present: rate limits, helmet, CORS allow-list, honeypot, CSV formula escaping.

## What was removed
- `Staff_Dashboard_Code/` (duplicate) — the dashboard now lives once, at `frontend/admin.html`.
- `admin/mock.js`, the `localStorage` booking store and `seededBusy()` invented slots.
- SQLite (`better-sqlite3`), `catalog.json` and `sync-catalog.mjs` — catalogue data now lives in MongoDB.
- The token "manage link" page — replaced by the signed-in patient portal.
- `shots/` (one-off screenshot scripts with hard-coded local paths).
