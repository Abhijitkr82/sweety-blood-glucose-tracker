# Sweety - Blood Glucose Tracker

A full-stack web app where each user records blood glucose readings (mg/dL) in four daily slots and views daily, month-to-date and previous-month reports.

**Stack:** React (JavaScript, Vite) - Node.js + Express - PostgreSQL (Neon) - JWT - bcrypt - REST

## Features

- Signup and login (bcrypt password hashing, JWT authentication, protected routes)
- Each user can only see and change their own readings
- Add, view, edit and delete readings (date, slot, value)
- Slots: Morning (fasting), After breakfast, After lunch, After dinner
- Validation on the server and in PostgreSQL: integer 40-600, no future dates, one reading per slot per day, max four per day
- Reports: daily (with every reading), month-to-date, previous full month. Each shows highest, lowest, average (1 decimal) and count, with empty states

## Project structure

```
sweety/
â”œâ”€â”€ README.md
â”œâ”€â”€ .gitignore
â”œâ”€â”€ server/
â”‚   â”œâ”€â”€ package.json
â”‚   â”œâ”€â”€ .env.example
â”‚   â”œâ”€â”€ db/migrations/001_init.sql      # tables, constraints, future-date trigger
â”‚   â”œâ”€â”€ scripts/
â”‚   â”‚   â”œâ”€â”€ migrate.js                  # applies the SQL migrations (uses pg)
â”‚   â”‚   â”œâ”€â”€ seed.js                     # demo user + sample readings
â”‚   â”‚   â””â”€â”€ smoke-test.js               # automated API checks
â”‚   â””â”€â”€ src/
â”‚       â”œâ”€â”€ index.js                    # Express app, CORS, error handler
â”‚       â”œâ”€â”€ db.js                       # pg connection pool
â”‚       â”œâ”€â”€ dates.js                    # date helpers (plain YYYY-MM-DD strings)
â”‚       â”œâ”€â”€ validation.js               # input validation
â”‚       â”œâ”€â”€ asyncHandler.js
â”‚       â”œâ”€â”€ middleware/auth.js          # JWT check
â”‚       â””â”€â”€ routes/ (auth.js, readings.js, reports.js)
â””â”€â”€ client/
    â”œâ”€â”€ package.json, vite.config.js, index.html, .env.example
    â””â”€â”€ src/
        â”œâ”€â”€ main.jsx, App.jsx, api.js, utils.js, styles.css
        â”œâ”€â”€ auth/AuthContext.jsx
        â”œâ”€â”€ pages/ (Login.jsx, Signup.jsx, Dashboard.jsx)
        â””â”€â”€ components/ (ReadingForm.jsx, ReadingList.jsx, Reports.jsx)
```

## Prerequisites

- Node.js 18 or newer (developed with Node 24) and npm
- Git
- A free Neon PostgreSQL project (https://neon.tech). No local PostgreSQL install is needed.

## 1. Database setup (Neon)

1. In the Neon console, open your project and click **Connect**.
2. Copy the connection string. It looks like `postgresql://user:password@ep-xxxx.region.aws.neon.tech/dbname?sslmode=require`.
3. If the string contains `&channel_binding=require` and the server cannot connect, remove that part.

The tables are created by the migration in step 2 below (`server/db/migrations/001_init.sql`).

## 2. Server setup (PowerShell)

```powershell
cd server
npm install
Copy-Item .env.example .env
notepad .env
```

In `.env`, set `DATABASE_URL` to your Neon string and `JWT_SECRET` to a long random value. Generate one with:

```powershell
node -e "console.log(require('crypto').randomBytes(48).toString('hex'))"
```

Create the tables, add demo data, and start the API:

```powershell
npm run migrate
npm run seed
npm run dev
```

The API runs at http://localhost:5000. Check it: http://localhost:5000/api/health should show `{"status":"ok"}`.

Seed login: **demo@sweety.test** / **Demo@1234** (about 45 days of readings, so both the current and previous month have data). Running `npm run seed` again resets the demo user's readings.

## 3. Client setup (PowerShell, in a second terminal)

```powershell
cd client
npm install
Copy-Item .env.example .env
npm run dev
```

Open http://localhost:5173. The client must run on port 5173 because the API only allows that origin (change `CLIENT_ORIGIN` in `server/.env` if needed).

## 4. Testing

### Automated API checks

With the server running:

```powershell
cd server
npm run test:api
```

It creates two temporary users and prints PASS or FAIL for 32 automated checks: signup/login, protected routes, all validation rules, edit/delete, cross-user access (404), and report numbers.

### Manual UI checklist

1. Sign up with a new account (a password under 8 characters shows an error).
2. Log out and log in again. Wrong passwords show an error.
3. Add a reading for today. Try 39, 601, 120.5 and an empty value: each shows a clear error.
4. Add a second reading for the same slot and date: it is rejected.
5. Add all four slots for one day. Edit one reading, then delete one.
6. Pick another date with the date picker. An empty day shows the empty state.
7. Log in as the demo user and check all three reports, including a date in an earlier month.
8. Stop the server and reload the page: the UI shows a "Cannot reach the server" error.

### Manual API example (PowerShell)

```powershell
$base = "http://localhost:5000/api"
$login = Invoke-RestMethod -Method Post -Uri "$base/auth/login" -ContentType "application/json" `
  -Body '{"email":"demo@sweety.test","password":"Demo@1234"}'
$h = @{ Authorization = "Bearer $($login.token)" }
Invoke-RestMethod -Uri "$base/reports/daily?date=2026-12-10" -Headers $h
```

## API reference

All routes except signup and login need the header `Authorization: Bearer <token>`. Errors look like `{ "message": "..." }`.

| Method | Route | Body / query | Notes |
|---|---|---|---|
| POST | /api/auth/signup | name, email, password | returns token and user |
| POST | /api/auth/login | email, password | returns token and user |
| GET | /api/readings | ?date=YYYY-MM-DD | readings of that day |
| POST | /api/readings | reading_date, slot, value | 201 |
| PUT | /api/readings/:id | reading_date, slot, value | own readings only |
| DELETE | /api/readings/:id | | own readings only |
| GET | /api/reports/daily | ?date= | readings + summary |
| GET | /api/reports/month-to-date | ?date= | 1st of month to date |
| GET | /api/reports/previous-month | ?date= | full month before the date's month |
| GET | /api/health | | no token needed |

Slot values: `morning`, `after_breakfast`, `after_lunch`, `after_dinner`.

## Notes

### Assumptions

- "Previous month" is the full calendar month before the month of the **selected date** (selecting 10 Dec 2026 reports November 2026).
- "Today" for the future-date rule is calculated in `APP_TIMEZONE` (default `Asia/Kolkata`).
- Dates are stored as PostgreSQL `DATE` and handled as plain `YYYY-MM-DD` strings so timezones cannot move a reading to another day.
- Passwords need 8 to 72 characters. Emails are stored in lowercase and must be unique.
- The 4-readings-per-day limit is guaranteed by the four allowed slots plus `UNIQUE (user_id, reading_date, slot)`. The API also checks it explicitly for a clear message.
- The database trigger that blocks future dates allows one day of margin, because the database date is UTC. The API applies the exact rule.
- Reading someone else's reading id returns 404 (not 403), so ids of other users are not revealed.
- The JWT is stored in `localStorage` for simplicity. This is exposed to XSS; an httpOnly cookie would be safer.

### Possible improvements

- Refresh tokens or httpOnly cookies, and rate limiting on login
- Automated unit and integration tests in a test framework
- Pagination and a history or chart view
- Per-user timezone setting
- Docker setup and a deployed demo


