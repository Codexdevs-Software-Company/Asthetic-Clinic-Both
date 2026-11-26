# Clinic Appointment Management System

The patient website and the staff dashboard are now **one integrated system**. One React app serves two pages, and both talk to one Express + MongoDB REST API.

```
clinic-app/
├── backend/            Express API · Mongoose models · JWT auth · live updates (SSE)
│   ├── src/config/     env.js (settings), clinic.js (booking rules), db.js
│   ├── src/models/     User, Patient, Department, Service, Doctor, TimeOff, SlotLock,
│   │                   Appointment (+ status history), Notification, ActivityLog, Message
│   ├── src/middleware/ auth (JWT + roles), errors, rate limits
│   ├── src/services/   appointments (workflow), availability, slotLocks, notifications,
│   │                   events (live), activity, reminders, auth
│   ├── src/controllers/ one file per area; src/routes/index.js lists every endpoint
│   ├── scripts/        seed.js (catalogue), create-admin.js
│   └── test/           API tests (23 tests, every role and the full workflow)
├── frontend/           React 18 + Vite
│   ├── index.html      patient website   → src/main.jsx, src/pages/*
│   ├── admin.html      staff dashboard   → src/admin/*
│   └── src/lib/http.js shared API client + live-update stream
├── AUDIT.md            what was wrong with the two original projects and what changed
└── docker-compose.yml  MongoDB + API
```

## The workflow

1. A patient creates an account or signs in. They can do this partway through booking, and the chosen time is kept.
2. They pick a treatment, a doctor, a date and a free time. The free times come from the doctor's weekly hours, minus existing bookings, time off and holidays.
3. The request is saved as **Awaiting confirmation**. It shows up straight away, without a refresh, in the dashboard's **Requests** page, with a badge and a toast.
4. Staff approve it, reject it with a reason, or reschedule it.
5. The patient's **My appointments** page updates live and shows a toast. They also get an in-app notification, plus WhatsApp/email if those are configured.
6. Patients can cancel, or **ask for a new time**, up to 12 hours before. The requested time is held for them until staff approve or decline the move.

Double booking is blocked in the database: every booked 5-minute unit is a `SlotLock` document with a unique index on doctor + date + minute. Two simultaneous requests for the same time can't both succeed (this is tested).

## Run it locally

Needs Node 20.12+ and MongoDB 6+ (local, Docker, or a free Atlas cluster).

```bash
npm run install:all
cp backend/.env.example backend/.env     # set MONGODB_URI and JWT_SECRET (32+ chars)
npm run seed                             # departments, treatments, Dr. Mujahid's hours, holidays
npm run create-admin                     # first admin login for the dashboard
npm run dev:api                          # http://localhost:4000/api
npm run dev:web                          # http://localhost:5173  (website)
                                         # http://localhost:5173/admin.html  (dashboard)
```

In development the Vite server proxies `/api` to port 4000, so no frontend env file is needed.
With Docker: `docker compose up -d` starts MongoDB and the API, then run `docker compose exec api node scripts/seed.js` and `docker compose exec api node scripts/create-admin.js`.

## Deploy

- **API**: any Node host (VPS, Render, Railway, Fly). Set the variables from `backend/.env.example`: at minimum `MONGODB_URI`, `JWT_SECRET`, `ALLOWED_ORIGINS`, `SITE_URL` and `TRUST_PROXY=1`. Put it behind HTTPS.
- **Frontend**: `VITE_API_URL=https://api.your-domain.com npm --prefix frontend run build`, then upload `frontend/dist/` to any static host. If you serve the API on the same domain under `/api`, leave `VITE_API_URL` empty.
- Give the dashboard an address you don't link from the site (e.g. `/admin.html`). It is `noindex`, and every request needs a staff token anyway.
- The live-update bus is in-process. Run **one** API instance, or replace `services/events.js#publish` with Redis pub/sub or MongoDB change streams before you scale out.

## Roles

| | Patient | Staff | Admin |
|---|---|---|---|
| Register, book, see own appointments, cancel, request a new time | ✓ | | |
| Requests, approve / reject / reschedule / cancel, outcomes, notes | | ✓ | ✓ |
| Patients (search, add, edit), new phone/walk-in bookings | | ✓ | ✓ |
| Doctors' weekly hours, time off, messages, reports, CSV export | | ✓ | ✓ |
| Doctor profiles, treatments, departments | | | ✓ |
| Staff accounts, activity log, erase patient data | | | ✓ |

Roles are checked on the server for every route, and the dashboard hides what a role can't use. Tokens carry a version number, so changing a password, changing a role or removing access signs that user out everywhere straight away.

## Database (MongoDB, via Mongoose)

| Collection | Holds | Key references and indexes |
|---|---|---|
| `users` | Admins, staff, patients; bcrypt hash (never returned) | unique `email`; `patient` → patients |
| `patients` | Patient record (also for phone/walk-in patients without a login) | `user` (unique, sparse), `phone`, `email`, `name` |
| `departments` | Specialties, e.g. Skin, Laser | unique `slug` |
| `services` | Bookable treatments: duration, video, consult-first, price | unique `slug`; `department` → departments |
| `doctors` | Profile, `weeklyHours` [{day, start, end}], slot length, buffer, treatments offered | unique `slug`; `department`, `services` → … |
| `timeoffs` | Doctor leave, or clinic-wide closures when `doctor` is null | `date + doctor` |
| `slotlocks` | One doc per occupied 5-minute unit → no double booking | **unique `doctor + date + minute`**; `appointment` |
| `appointments` | Booking, status, `rescheduleRequest`, embedded status `history` | unique `ref`; `doctor+date+status`, `patient+date`, `status+date` |
| `notifications` | In-app notifications for patients and the staff feed, plus delivery log | `recipient+createdAt`, `audience+createdAt` |
| `activitylogs` | Who did what and when (sign-ins, every change) | `createdAt`, `entity+entityId`, `actor` |
| `messages` | Website contact form | `status+createdAt` |

Appointment statuses: `pending → confirmed → completed | no_show`, or `rejected` / `cancelled`. Staff can restore a cancelled appointment if its time is still free.

## API

All responses are JSON. Errors look like `{ "error": { "code", "message", "details?" } }`. Dates are clinic-local `YYYY-MM-DD`; times are minutes after midnight (600 = 10:00 AM). Every body and query string is validated with Zod.

**Public:** `GET /api/health` · `GET /api/catalog` · `GET /api/doctors` · `GET /api/doctors/:slug` · `GET /api/availability/days?service&doctor` · `GET /api/availability?service&doctor&date` · `POST /api/contact`

**Auth:** `POST /api/auth/register` · `POST /api/auth/login` (`audience: staff|patient`) · `GET`/`PATCH /api/auth/me` · `POST /api/auth/password` · `GET /api/events` (live stream)

**Patient** (`/api/me`): `GET`/`POST /appointments` · `GET /appointments/:ref` · `POST /appointments/:ref/cancel` · `POST`/`DELETE /appointments/:ref/reschedule-request` · `GET /notifications` · `POST /notifications/read`

**Staff** (`/api/admin`): `GET /stats` · `GET`/`POST /appointments` · `GET /appointments/export.csv` · `GET`/`PATCH /appointments/:ref` (status, move, note) · `POST /appointments/:ref/reschedule-request` (approve/decline) · `GET /availability` · `GET /schedule` · `GET`/`POST /patients` · `GET`/`PATCH /patients/:id` · `DELETE /patients/:id/personal-data`† · `GET`/`POST`/`PATCH`/`DELETE /departments`, `/services`, `/doctors`† (writes) · `PUT /doctors/:id/hours` · `GET`/`POST`/`DELETE /time-off` · `GET`/`PATCH /messages` · `GET /notifications` · `POST /notifications/read` · `GET`/`POST`/`PATCH /users`† · `GET /activity`†   († admin only)

## Configuration

Booking rules (notice period, booking window, cut-off, `BOOKING_CONFIRMATION=pending|instant`, video consultations) and clinic contact details live in `backend/.env`. Doctors, hours, treatments and holidays are managed in the dashboard. Marketing text (treatment pages, FAQs, reviews) is still in `frontend/src/data.js`. Replace the `[bracketed]` placeholders and the sample reviews before launch.

Notifications: in-app always works. WhatsApp Cloud API (`WHATSAPP_*`) and email (`SMTP_URL`) turn on when configured. 24 h and 2 h reminders run inside the API.

## Security notes

Patient passwords: bcrypt, min 8 chars; staff: min 10. JWT HS256 with issuer check, 12 h staff / 7 d patient expiry, revocable via token version. Rate limits on sign-in, sign-up, booking and contact. Helmet, CORS allow-list, 50 KB body limit, regex-escaped search, honeypot field, CSV formula escaping. Patients only ever see their own appointments (404 otherwise) and never see staff notes.
**Before launch, consider adding:** email verification and a "forgot password" email flow. Today, staff reset passwords and patients call the clinic.

## Tests

`npm test` runs 23 API tests against an in-memory MongoDB (`mongodb-memory-server`, a dev dependency). They cover every role boundary, the full request → approve → live-update loop, simultaneous double booking, reschedule hold/approve/decline/withdraw, the 12-hour cut-off, time off, doctor/treatment management, patient-record claiming, erasure, SSE, reminders, CSV and error shapes.
