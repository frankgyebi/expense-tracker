# 01 — Expense Tracker ("Ledger")

Personal income & expense tracker: categorised transactions, monthly/weekly reports,
per-category budgets with progress, and charts rendered without any chart library.

> Runs completely on its own. Nothing in this folder depends on the other nine projects.

![stack](https://img.shields.io/badge/stack-Node%20%7C%20Express%20%7C%20MongoDB%20%7C%20Vanilla%20JS-0b1b2b)

## Features

| Feature | How it works |
|---|---|
| Add / edit / delete transactions | `POST/PATCH/DELETE /api/transactions`, modal form with inline validation |
| Income & expense tracking | `type` field drives totals, colouring and the net balance |
| Categories | Free-text with autocomplete from the categories you have already used |
| Monthly summary | `/api/reports/monthly` — totals, per-category breakdown, per-day series |
| Weekly summary | `/api/reports/weekly` — Monday-based week, with sparkline |
| Budgets | Recurring or month-specific caps, with spent/remaining/% and over-budget state |
| Interactive charts | Hand-written SVG: donut (category split) + grouped bars (6/12-month trend), with `<title>` tooltips |
| Search & filter | Text search on note/category, type, category, date range, amount range, sorting, pagination |
| Accounts | Register/login, bcrypt hashes, JWT in an httpOnly cookie; every query is scoped to the signed-in user |

## Requirements

- Node.js 18+
- MongoDB 5+ — either local (`mongodb://127.0.0.1:27017`) or a free MongoDB Atlas cluster

## Setup

```bash
cd 01-expense-tracker
npm install
cp .env.example .env
# generate a real secret:
node -e "console.log(require('crypto').randomBytes(48).toString('hex'))"
# paste it into JWT_SECRET inside .env
npm start
```

Open <http://localhost:4001>.

### Environment variables

| Variable | Required | Default | Notes |
|---|---|---|---|
| `PORT` | no | `4001` | HTTP port |
| `MONGODB_URI` | **yes** | `mongodb://127.0.0.1:27017/expense_tracker` | Local or Atlas SRV string |
| `JWT_SECRET` | **yes** | — | ≥ 32 chars; the server refuses to boot otherwise |
| `JWT_EXPIRES_IN` | no | `7d` | Session lifetime |
| `COOKIE_SECURE` | no | `0` | Set to `1` behind HTTPS |
| `NODE_ENV` | no | `development` | `production` hides stack traces |

`.env` is git-ignored; only `.env.example` is committed.

### Demo data (optional)

```bash
npm run seed       # ~160 transactions across 6 months + 4 budgets
# sign in with demo@ledger.test / demo12345
```

The sign-in screen also has a **Continue as guest** option that uses this shared demo account.
Run the seed command on the deployed backend first; guest changes are visible to other guests.

## API

All responses are JSON. Errors use `{ "error": { "message": string, "details"?: [{field, message}] } }`.
Amounts are **integer minor units** (pesewas/cents) everywhere in the API — `12025` means `120.25`.
Requests send amounts as decimals (`120.25`) and the validator converts them.

| Method | Endpoint | Auth | Body / Query | Returns |
|---|---|---|---|---|
| `GET` | `/api/health` | — | — | `{status, db, uptime}` |
| `POST` | `/api/auth/register` | — | `{name, email, password, currency?}` | `201 {user}` + session cookie |
| `POST` | `/api/auth/login` | — | `{email, password}` | `200 {user}` + session cookie |
| `POST` | `/api/auth/logout` | — | — | `{ok:true}`, clears cookie |
| `GET` | `/api/auth/me` | ✔ | — | `{user}` |
| `GET` | `/api/transactions` | ✔ | `q, type, category, from, to, min, max, sort(-date\|date\|-amount\|amount), page, limit` | `{items, page, pages, total, totals:{income,expense,balance}}` |
| `POST` | `/api/transactions` | ✔ | `{type, amount, category, note?, date, method?}` | `201 {transaction}` |
| `PATCH` | `/api/transactions/:id` | ✔ | any subset of the above | `{transaction}` |
| `DELETE` | `/api/transactions/:id` | ✔ | — | `204` |
| `GET` | `/api/transactions/categories` | ✔ | — | `{categories:[{category,type,count}]}` |
| `GET` | `/api/budgets` | ✔ | `month=YYYY-MM` | `{budgets:[{category,limit,spent,remaining,percent,status,recurring}]}` |
| `PUT` | `/api/budgets` | ✔ | `{category, limit, month?}` (`month:null` = recurring) | `201 {budget}` (upsert) |
| `DELETE` | `/api/budgets/:id` | ✔ | — | `204` |
| `GET` | `/api/reports/monthly` | ✔ | `month=YYYY-MM` | totals, `expenseByCategory`, `incomeByCategory`, `days[]` |
| `GET` | `/api/reports/weekly` | ✔ | `date=ISO` | totals + 7-day series |
| `GET` | `/api/reports/trend` | ✔ | `months=2..24` | `{trend:[{month, income, expense}]}` |

Status codes: `400` malformed, `401` unauthenticated, `404` not found/not yours, `409` duplicate, `422` validation failed, `429` rate-limited.

## Testing

```bash
npm start                 # terminal 1
npm run test:api          # terminal 2 — 49 assertions
```

The suite registers a throwaway user and asserts: validation failures, duplicate-email conflict,
wrong-password rejection, CRUD round-trips, minor-unit storage, search/filter/range queries,
budget upsert + spend aggregation, all three reports, **cross-user isolation** (another account
gets `404`, not someone else's data), delete semantics, logout and unknown-route handling.

Manual checks worth doing in the browser: add a transaction with `n`, resize to ~375 px wide,
tab through the form (focus rings + inline errors), clear filters from the chips, flip months
with the arrows, and let a budget go over 100 % to see the red state.

## Project structure

```
01-expense-tracker/
├── backend/
│   ├── src/
│   │   ├── app.js              express app, helmet/CSP, static hosting, error wiring
│   │   ├── server.js           boot + graceful shutdown
│   │   ├── config/             env validation, mongo connection
│   │   ├── models/             User, Transaction, Budget (+ indexes)
│   │   ├── services/           all business logic & aggregations
│   │   ├── controllers/        thin HTTP layer
│   │   ├── routes/             routing + per-route validation
│   │   ├── middleware/         auth, validate, central error handler
│   │   ├── validators/         zod schemas
│   │   ├── utils/              ApiError, asyncHandler, date helpers
│   │   └── scripts/seed.js     demo data
│   └── tests/smoke-test.sh     end-to-end API test
└── frontend/
    ├── index.html
    ├── css/styles.css
    └── js/{app,api,ui,charts,format}.js
```

## Design & security notes

- **Money as integers.** Floats are never used for money; the API stores minor units.
- **Indexes.** `{user, date}`, `{user, type, date}`, `{user, category, date}`, unique `{user, category, month}`.
- **Auth.** bcrypt (cost 12); JWT in an `httpOnly; SameSite=Lax` cookie, so XSS cannot read the session and cross-site form posts cannot reuse it. Login/register are rate-limited (20 per 15 min per IP).
- **Validation.** Zod schemas coerce and strip input before it reaches a controller; failures return `422` with per-field messages the UI paints next to each input.
- **CSP.** `default-src 'self'` with no external origins — the app loads no third-party scripts, fonts or CDNs.
- **Escaping.** Every value rendered into HTML goes through `escapeHtml()`.

## Deployment

### Render

1. Create a MongoDB Atlas cluster and allow network access from Render (or use `0.0.0.0/0` if your Atlas plan does not support private networking). Create a database user and copy the `mongodb+srv://` connection string.
2. In Render, create a Blueprint from this repository and provide `MONGODB_URI` when prompted. The Blueprint generates `JWT_SECRET` and sets production cookie settings.
3. After the first deployment, run `npm run seed` once from the service shell to create the guest demo account and sample data. The seed script replaces only that demo account's data when rerun.

The Render service serves the frontend and API on the same origin. The free web service may spin down after inactivity. For other hosts, run `npm ci --omit=dev && npm start` with `NODE_ENV=production`, `MONGODB_URI`, a strong `JWT_SECRET`, and `COOKIE_SECURE=1`.
